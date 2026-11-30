// APERCU EN LECTURE SEULE du resume du matin (28/11/2026) : compose le texte
// avec les vraies donnees, SANS rien envoyer ni ecrire.
//
// - resumeDuMatin({ apercu: true }) rend le texte avant toute ecriture : ni
//   ligne dans cockpit_liveclub_resumes, ni envoi Telegram, ni historique de
//   l'agent, ni releve garde dans cockpit_releves_audience (Kit et TikTok sont
//   LUS, jamais enregistres) ;
// - par prudence, les cles d'ecriture (Stripe agent, Resend, bots Telegram,
//   Anthropic) sont retirees de l'environnement avant tout import, et tout
//   fetch autre que GET, ou vers api.telegram.org, est refuse ;
// - Stripe : la cle de LECTURE (STRIPE_READ_KEY_MELANIE, sinon le coffre
//   local) ; Kit : CONVERTKIT_API_KEY, sinon le coffre (kit-api.local.json).
//
// Par defaut, la fenetre du resume envoye ce matin (la ligne du jour de
// cockpit_liveclub_resumes : depuis, jusqua). Le texte va dans le fichier
// donne en argument (sinon la sortie standard). Aucune cle n'est affichee.
//
// Lancement (Node 22, depuis apps/journal-d-etude) :
//   set -a && . ./.env && set +a && node scripts/apercu-resume-matin.mjs /chemin/apercu.txt

import { register } from 'node:module'
import { readFileSync, existsSync, writeFileSync } from 'node:fs'
import { fileURLToPath, pathToFileURL } from 'node:url'
import path from 'node:path'

const COFFRE = process.env.COFFRE_CLES || '/mnt/d/6_Societe/Pilotage/Data-Performance/credentials.local'
function lireCoffre(fichier) {
  const p = path.join(COFFRE, fichier)
  if (!existsSync(p)) return null
  try { return JSON.parse(readFileSync(p, 'utf8')) } catch { return null }
}

for (const v of Object.keys(process.env)) {
  if (/^(STRIPE_AGENT_KEY|RESEND_API_KEY|TELEGRAM_.*TOKEN|ANTHROPIC|OPENAI)/.test(v)) delete process.env[v]
}
if (!process.env.STRIPE_READ_KEY_MELANIE) {
  const compte = lireCoffre('stripe-api.local.json')?.comptes?.find(c => c.libelle === 'melanie')
  if (compte?.secret_key) process.env.STRIPE_READ_KEY_MELANIE = compte.secret_key
}
if (!process.env.CONVERTKIT_API_KEY && !process.env.KIT_API_KEY) {
  const kit = lireCoffre('kit-api.local.json')
  const champ = kit && Object.keys(kit).find(k => /v4|api_key|cle|key/i.test(k) && typeof kit[k] === 'string' && !/secret/i.test(k))
  if (champ) process.env.CONVERTKIT_API_KEY = kit[champ]
  console.error(`coffre Kit : ${kit ? `champs ${Object.keys(kit).join(', ')} ; utilise : ${champ ?? 'aucun'}` : 'absent'}`)
}
if (!process.env.DATABASE_URL) {
  console.error('DATABASE_URL absente (charger le .env du journal).')
  process.exit(1)
}

const fetchVrai = globalThis.fetch
globalThis.fetch = (url, init = {}) => {
  const u = String(url?.url ?? url)
  const methode = String(init?.method ?? url?.method ?? 'GET').toUpperCase()
  if (/api\.telegram\.org/i.test(u) || (methode !== 'GET' && methode !== 'HEAD')) {
    return Promise.reject(new Error(`apercu : appel refuse (${methode} ${new URL(u).host})`))
  }
  return fetchVrai(url, init)
}

const RACINE = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const SRC = pathToFileURL(path.join(RACINE, 'src') + path.sep).href
register('data:text/javascript,' + encodeURIComponent(`
const SRC = ${JSON.stringify(SRC)};
export async function resolve(spec, ctx, next) {
  try { return await next(spec, ctx) } catch (err) {
    let base = null
    if (spec.startsWith('@/')) base = new URL(spec.slice(2), SRC).href
    else if ((spec.startsWith('./') || spec.startsWith('../')) && ctx.parentURL) base = new URL(spec, ctx.parentURL).href
    if (!base) throw err
    for (const c of [base + '.ts', base + '/index.ts']) { try { return await next(c, ctx) } catch {} }
    throw err
  }
}`))

const avertissements = []
console.warn = (...a) => { avertissements.push(a.join(' ').replace(/\b\d{6,}\b/g, '#').slice(0, 200)) }
console.log = () => {}

const { prisma } = await import('../src/lib/db.ts')
const { resumeDuMatin } = await import('../src/lib/liveclub/resume.ts')

const ligne = (await prisma.$queryRaw`
  select depuis, jusqua from public.cockpit_liveclub_resumes
  where jour = (now() at time zone 'Europe/Paris')::date limit 1`)[0]
const depuis = ligne?.depuis ?? new Date(Date.now() - 86_400_000)
const maintenant = ligne?.jusqua ?? new Date()
const avant = (await prisma.$queryRaw`
  select (select count(*)::int from public.cockpit_liveclub_resumes) as resumes,
         (select count(*)::int from public.cockpit_releves_audience) as releves`)[0]

const b = await resumeDuMatin({ apercu: true, maintenant, depuis })

const apres = (await prisma.$queryRaw`
  select (select count(*)::int from public.cockpit_liveclub_resumes) as resumes,
         (select count(*)::int from public.cockpit_releves_audience) as releves`)[0]
await prisma.$disconnect()

const sortie = [
  `Fenetre : ${depuis.toISOString()} -> ${maintenant.toISOString()} ; etat ${b.etat}, ${b.lignes} lignes, ${b.messages} message(s)`,
  `Tables avant/apres : cockpit_liveclub_resumes ${avant.resumes}/${apres.resumes}, cockpit_releves_audience ${avant.releves}/${apres.releves}`,
  `Avertissements (${avertissements.length}) : ${avertissements.join(' | ') || 'aucun'}`,
  '',
  b.texte ?? '(rien a dire : aucun resume)',
].join('\n')
const fichier = process.argv[2]
if (fichier) writeFileSync(fichier, sortie + '\n', 'utf8')
else process.stdout.write(sortie + '\n')
process.stderr.write(`apercu ecrit (${b.etat})\n`)
