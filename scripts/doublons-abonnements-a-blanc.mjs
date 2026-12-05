// ESSAI A BLANC de l'alerte du matin des ABONNEMENTS EN DOUBLE (05/12, Brice) :
// la meme lecture que la tache (y) du passage (passage.ts, tacheDoublons),
// sur les vraies donnees, SANS rien envoyer ni ecrire.
//
// RIEN n'est ecrit, envoye ni modifie :
// - Stripe : la cle de LECTURE seule (STRIPE_READ_KEY_MELANIE, sinon le coffre
//   local stripe-api.local.json, compte « melanie ») ; les cles d'ecriture sont
//   retirees de l'environnement avant tout import ;
// - base : des SELECT (rattachements, emails des fiches, abonnements du
//   cockpit, journal des alertes deja parties) ;
// - aucun message Telegram, aucun email (cles Resend retirees).
//
// Sortie : pour chaque membre a 2 abonnements vivants ou plus, les 4 derniers
// caracteres de son id de fiche, le nombre d'abonnements, pour chacun la
// formule, le prix, l'echeance (et la date d'annulation avec --depuis), si
// c'est un mensuel plus un forfait sur deux adresses, et si l'alerte est deja
// partie. Aucun nom, email, identifiant Telegram ni Stripe.
//
// Options :
//   --depuis AAAA-MM-JJ  compte AUSSI comme vivants les abonnements annules a
//                        cette date ou apres (fin reelle, ended_at). Pour
//                        rejouer un doublon deja corrige. Le passage du matin
//                        n'a pas cette option.
//   --cible PREFIXE      marque « (cible) » le groupe dont une fiche commence
//                        par ce prefixe (rien d'autre n'est affiche de l'id).
//
// Lancement (Node 22, depuis apps/journal-d-etude) :
//   set -a && . ./.env && set +a && node scripts/doublons-abonnements-a-blanc.mjs [--depuis 2026-12-01] [--cible 64090004]

import { readFileSync, existsSync } from 'node:fs'
import path from 'node:path'

const COFFRE = process.env.COFFRE_CLES || '/mnt/d/6_Societe/Pilotage/Data-Performance/credentials.local'
function lireCoffre(fichier) {
  const p = path.join(COFFRE, fichier)
  if (!existsSync(p)) return null
  try { return JSON.parse(readFileSync(p, 'utf8')) } catch { return null }
}

// Lecture seule, avant tout import : aucune cle d'ecriture, aucun email.
for (const v of ['STRIPE_AGENT_KEY_MELANIE', 'STRIPE_AGENT_KEY_AOKNOWLEDGE', 'RESEND_API_KEY', 'RESEND_API_KEY_LIVECLUB', 'RESEND_API_KEY_SUPPORT', 'TELEGRAM_COCKPIT_BOT_TOKEN']) delete process.env[v]
if (!process.env.STRIPE_READ_KEY_MELANIE) {
  const compte = lireCoffre('stripe-api.local.json')?.comptes?.find(c => c.libelle === 'melanie')
  if (compte?.secret_key) process.env.STRIPE_READ_KEY_MELANIE = compte.secret_key
}
if (!process.env.STRIPE_READ_KEY_MELANIE || !process.env.DATABASE_URL) {
  console.error('Cle Stripe de lecture ou DATABASE_URL absente (charger le .env du journal).')
  process.exit(1)
}

function option(nom) {
  const i = process.argv.indexOf(nom)
  return i >= 0 ? process.argv[i + 1] ?? null : null
}
const depuisTexte = option('--depuis')
let depuisMs = null
if (depuisTexte) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(depuisTexte) || !Number.isFinite(Date.parse(depuisTexte))) {
    console.error('--depuis attend une date AAAA-MM-JJ.')
    process.exit(1)
  }
  depuisMs = Date.parse(`${depuisTexte}T00:00:00Z`)
}
const cible = (option('--cible') ?? '').toLowerCase() || null

await import('./resoudre-ts.mjs')
const { listerAbonnementsLiveClub } = await import('../src/lib/liveclub/stripe.ts')
const { stripeGet } = await import('../src/lib/stripe-actions.ts')
const { cleStripeLecture } = await import('../src/lib/liveclub/config.ts')
const { normaliserEmail, formaterDateFr } = await import('../src/lib/liveclub/pur.ts')
const D = await import('../src/lib/liveclub/doublons-abonnements-pur.ts')
const { lireLiensIdentites } = await import('../src/lib/liveclub/identites-reliees.ts')
const { prisma } = await import('../src/lib/db.ts')

// Les modules loggent parfois un identifiant : on ne garde que le compte.
let avertissements = 0
console.warn = () => { avertissements++ }

const cle = cleStripeLecture()
const emailsClients = new Map()
async function emailClient(c) {
  if (!c || emailsClients.has(c)) return emailsClients.get(c) ?? null
  let e = null
  try { e = normaliserEmail((await stripeGet(cle, `/v1/customers/${c}`)).email) } catch { avertissements++ }
  emailsClients.set(c, e)
  return e
}

const abonnements = await listerAbonnementsLiveClub({ statut: 'all' })
const vivants = abonnements.filter(a => D.vivantPourAlerte(a, { depuisMs }))
const liens = await lireLiensIdentites()
const connus = D.clientsLiesEnBase(liens)
let lus = 0
for (const a of vivants) {
  if (!a.clientStripe || connus.has(a.clientStripe) || emailsClients.has(a.clientStripe)) continue
  lus++
  await emailClient(a.clientStripe)
}
const groupes = D.doublonsAAlerter(D.regrouperParIdentites(vivants, { ...liens, emailsClients }), { depuisMs })

let dejaAlertes = new Set()
try {
  const lignes = await prisma.$queryRaw`
    select details->>'ensemble' as ensemble from public.cockpit_liveclub_gestes
    where geste = 'rappel' and regle = ${D.REGLE_ALERTE_DOUBLON} and resultat = 'fait'`
  dejaAlertes = new Set(lignes.map(l => l.ensemble))
} catch { avertissements++ }

console.log(`Abonnements Live Club lus : ${abonnements.length} ; vivants pour l'alerte : ${vivants.length}${depuisTexte ? ` (annules depuis le ${depuisTexte} compris)` : ''}`)
console.log(`Liens en base : ${liens.rattachements.length} rattachements, ${liens.emailsMembres.length} emails de fiches, ${liens.abonnementsMembres.length} abonnements du cockpit ; emails de clients lus chez Stripe : ${lus}`)
console.log(`Membres a 2 abonnements vivants ou plus : ${groupes.length}\n`)

for (const g of groupes) {
  for (const a of g.abonnements) await emailClient(a.clientStripe)
  const deuxAdresses = D.mensuelEtForfaitSurDeuxAdresses(g.abonnements, c => (c ? emailsClients.get(c) ?? null : null))
  const fiche = g.membres[0] ? `...${g.membres[0].slice(-4)}` : 'sans fiche'
  const estCible = cible && g.membres.some(m => m.toLowerCase().startsWith(cible))
  const ensemble = D.cleEnsembleDoublon(g.abonnements)
  console.log(`- membre ${fiche}${estCible ? ' (cible)' : ''} : ${g.abonnements.length} abonnements, ${g.telegramIds.length} compte(s) Telegram, ${new Set(g.abonnements.map(a => a.clientStripe)).size} client(s) Stripe`)
  for (const a of g.abonnements) {
    const annule = a.statut === 'canceled' && a.termineLe ? `, annule le ${formaterDateFr(a.termineLe)}` : ''
    console.log(`    ${D.ligneAbonnementDoublon(a).slice(2)} [${a.statut}${annule}]`)
  }
  console.log(`    mensuel + forfait sur deux adresses : ${deuxAdresses ? 'oui' : 'non'} ; alerte deja partie : ${dejaAlertes.has(ensemble) ? 'oui' : 'non'}`)
}
console.log(`\n(${avertissements} avertissement(s) masque(s). Rien n'a ete envoye ni ecrit.)`)
await prisma.$disconnect()
process.exit(0)
