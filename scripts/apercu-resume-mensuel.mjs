// APERCU EN LECTURE SEULE du resume du mois (30/11/2026) : compose le texte
// avec les vraies donnees, SANS rien envoyer ni ecrire.
//
// - resumeMensuel({ apercu: true }) rend le texte avant toute ecriture : ni
//   ligne dans cockpit_resumes_mensuels, ni envoi Telegram, ni historique ;
// - par prudence, les cles d'ecriture (Stripe, Resend, bots Telegram,
//   Anthropic) sont retirees de l'environnement avant tout import, et tout
//   fetch autre que GET, ou vers api.telegram.org, est refuse.
//
// Argument 1 : l'instant du cron simule (defaut : 2026-12-01T07:00:00Z, le
// premier envoi). Argument 2 : fichier de sortie (sinon la sortie standard).
//
// Lancement (Node 22, depuis apps/journal-d-etude) :
//   set -a && . ./.env && set +a && node scripts/apercu-resume-mensuel.mjs 2026-12-01T07:00:00Z /chemin/apercu.txt

import { register } from 'node:module'
import { writeFileSync } from 'node:fs'
import { fileURLToPath, pathToFileURL } from 'node:url'
import path from 'node:path'

for (const v of Object.keys(process.env)) {
  if (/^(STRIPE|RESEND_API_KEY|TELEGRAM_.*TOKEN|ANTHROPIC|OPENAI)/.test(v)) delete process.env[v]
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

const maintenant = new Date(process.argv[2] || '2026-12-01T07:00:00Z')
const { prisma } = await import('../src/lib/db.ts')
const { resumeMensuel } = await import('../src/lib/liveclub/resume-mensuel.ts')

const b = await resumeMensuel({ apercu: true, maintenant })
await prisma.$disconnect()

const sortie = [
  `Cron simule : ${maintenant.toISOString()} ; mois ${b.mois} ; etat ${b.etat}, ${b.messages} message(s)`,
  `Lectures manquantes : ${b.erreurs.join(', ') || 'aucune'}`,
  `Avertissements (${avertissements.length}) : ${avertissements.join(' | ') || 'aucun'}`,
  '',
  b.texte ?? '(aucun texte)',
].join('\n')
const fichier = process.argv[3]
if (fichier) writeFileSync(fichier, sortie + '\n', 'utf8')
else process.stdout.write(sortie + '\n')
process.stderr.write(`apercu ecrit (${b.etat})\n`)
