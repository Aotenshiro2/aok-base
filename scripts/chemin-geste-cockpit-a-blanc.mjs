// ESSAI A BLANC du CHEMIN DEDIE du bot Live Club vers l'AGENT DU COCKPIT
// (05/12, Brice) : ce que l'executeur ferait, et pourquoi, sur des membres
// reels, SANS rien ecrire ni envoyer.
//
// RIEN n'est ecrit, envoye ni modifie :
// - Stripe : la cle de LECTURE seule (STRIPE_READ_KEY_MELANIE, sinon le coffre
//   local stripe-api.local.json, compte « melanie ») ; les cles d'ecriture
//   sont retirees de l'environnement avant tout import ;
// - base : des SELECT (rattachements, identites reliees) ;
// - aucun message Telegram, aucun email, aucune alerte (cles retirees ; seule
//   planifierGesteCockpit est appelee, jamais executerDemandeGesteCockpit).
//
// Sortie : les prix de 3 mois du Live Club et leur verdict (prix de
// reference ou non), puis pour chaque membre essaye : la voie que le bot
// prendrait, et la decision de l'executeur. Identifiants masques (4 derniers
// caracteres), aucun nom ni email.
//
// Options :
//   --client SUFFIXE   le membre dont un client Stripe finit par ce suffixe (defaut 4437)
//   --max N            rattachements parcourus pour trouver un mensuel ordinaire et une pause (defaut 60)
//
// Lancement (Node 22, depuis apps/journal-d-etude) :
//   node --env-file=.env --experimental-strip-types scripts/chemin-geste-cockpit-a-blanc.mjs

import { readFileSync, existsSync } from 'node:fs'
import path from 'node:path'

const COFFRE = process.env.COFFRE_CLES || '/mnt/d/6_Societe/Pilotage/Data-Performance/credentials.local'
function lireCoffre(fichier) {
  const p = path.join(COFFRE, fichier)
  if (!existsSync(p)) return null
  try { return JSON.parse(readFileSync(p, 'utf8')) } catch { return null }
}
for (const v of ['STRIPE_AGENT_KEY_MELANIE', 'STRIPE_AGENT_KEY_AOKNOWLEDGE', 'RESEND_API_KEY', 'RESEND_API_KEY_LIVECLUB', 'RESEND_API_KEY_SUPPORT',
  'TELEGRAM_COCKPIT_BOT_TOKEN', 'TELEGRAM_LIVECLUB_BOT_TOKEN', 'ANTHROPIC_API_KEY']) delete process.env[v]
if (!process.env.STRIPE_READ_KEY_MELANIE) {
  const compte = lireCoffre('stripe-api.local.json')?.comptes?.find(c => c.libelle === 'melanie')
  if (compte?.secret_key) process.env.STRIPE_READ_KEY_MELANIE = compte.secret_key
}
if (!process.env.STRIPE_READ_KEY_MELANIE || !process.env.DATABASE_URL) {
  console.error('Cle Stripe de lecture ou DATABASE_URL absente (charger le .env du journal).')
  process.exit(1)
}
function option(nom, defaut) {
  const i = process.argv.indexOf(nom)
  return i >= 0 ? process.argv[i + 1] ?? defaut : defaut
}
const SUFFIXE = option('--client', '4437')
const MAX = Number(option('--max', '60'))

await import('./resoudre-ts.mjs')
const { prisma } = await import('../src/lib/db.ts')
const { stripeGet } = await import('../src/lib/stripe-actions.ts')
const { cleStripeLecture } = await import('../src/lib/liveclub/config.ts')
const { produitsLiveClub } = await import('../src/lib/liveclub/produits.ts')
const { statutDonneDroit, formaterMontant } = await import('../src/lib/liveclub/pur.ts')
const { decisionChangement } = await import('../src/lib/liveclub/changement-formule-pur.ts')
const G = await import('../src/lib/cockpit-gestes-membre-pur.ts')
const { prixReferenceForfait3Mois, planifierGesteCockpit } = await import('../src/lib/cockpit-gestes-membre.ts')
const { rattachementOuNull, abonnementsDuPayeurDetailles } = await import('../src/lib/liveclub/actions-membre.ts')

const m4 = x => (x ? `…${String(x).slice(-4)}` : '-')

// ---------------------------------------------------------------------------
console.log('== Prix de 3 mois du Live Club (compte melanie) et regle du prix de reference')
const produits = await produitsLiveClub()
const tous = []
let suite = null
for (let page = 0; page < 5; page++) {
  const q = new URLSearchParams({ limit: '100', type: 'recurring' })
  if (suite) q.set('starting_after', suite)
  const l = await stripeGet(cleStripeLecture(), `/v1/prices?${q}`)
  tous.push(...(l.data ?? []))
  if (!l.has_more) break
  suite = l.data[l.data.length - 1].id
}
// Tous les prix de 3 mois du compte, Live Club ou non (les prix Black Friday peuvent vivre sur un autre produit).
const troisMois = tous.filter(p => p.recurring?.interval === 'month' && p.recurring?.interval_count === 3)
for (const p of troisMois) {
  const v = G.verdictPrixReference(p, produits)
  const produit = typeof p.product === 'string' ? p.product : p.product?.id
  console.log(`  prix ${m4(p.id)} ${p.unit_amount ? formaterMontant(p.unit_amount, p.currency) : '?'} ${p.active ? 'actif' : 'inactif'}, produit ${produits.includes(produit) ? 'Live Club' : `autre (${m4(produit)})`}, cle ${p.lookup_key ? `« ${p.lookup_key} »` : 'aucune'} : ${v.ok ? 'PRIX DE REFERENCE' : `refuse (${v.motif})`}`)
}
const ref = await prixReferenceForfait3Mois()
console.log(`  => prix de reference lu par l'executeur : ${ref ? `${m4(ref.id)}, ${ref.texte}` : 'AUCUN (le sens montant reste transmis a l equipe)'}`)

// ---------------------------------------------------------------------------
function ligneAbo(a, relies) {
  return `${m4(a.id)} ${a.statut}${a.formule?.formule ? ` ${a.formule.formule}` : ''} ${a.montantPeriode ? formaterMontant(a.montantPeriode.centimes, a.montantPeriode.devise) : ''}`
    + `${a.arretPrevu ? ', arret programme' : ''}${a.pauseActive ? ', pause posee' : ''}, fin ${a.finPeriode?.slice(0, 10) ?? '?'}`
    + `, client ${m4(a.clientStripe)}${relies.has(a.clientStripe) ? ' (identite reliee)' : ''}`
}

async function essayer(titre, telegramId, gestes) {
  console.log(`\n== ${titre} : Telegram ${m4(telegramId)}`)
  const r = await rattachementOuNull(telegramId)
  if (!r || r === 'illisible') { console.log(`  rattachement : ${r ?? 'aucun'}`); return }
  const lu = await abonnementsDuPayeurDetailles(r)
  console.log(`  rattachement : fiche ${m4(r.membre_id)}, client ${m4(r.client_stripe)} ; ${lu.clients.length} client(s) Stripe dont ${lu.relies.size} par identite reliee`)
  for (const a of lu.abonnements) console.log(`  - ${ligneAbo(a, lu.relies)}`)
  for (const g of gestes) {
    const voie = G.voieDeLaDemande(g.type, lu.abonnements, lu.relies)
    const cible = voie.voie === 'refus' ? null : (voie.cible ?? lu.abonnements.find(a => statutDonneDroit(a.statut)) ?? null)
    let texteVoie = voie.voie === 'refus' ? `refus a la preparation (${voie.motif}) : rien fait, journal + alerte + fil Support` : voie.voie === 'cockpit' ? `agent du cockpit (${voie.motif})` : 'le bot lui-meme'
    let action = { type: g.type, abonnementId: cible?.id ?? '', expire: new Date(Date.now() + 30 * 60_000).toISOString(), ...(g.vers ? { vers: g.vers } : {}), ...(g.nbMois ? { nbMois: g.nbMois } : {}) }
    if (g.type === 'changement_formule' && cible?.formule) {
      const d = decisionChangement(cible.formule, g.vers, { maintenantMs: Date.now(), prixForfait: ref?.id ?? null })
      if (!d.ok) texteVoie += ` ; regle du changement : refus (${d.motif})${d.motif === 'sens_coupe' ? ' => remonte a l agent du cockpit (prix_reference_absent), transmis' : ''}`
      else {
        texteVoie += ` ; regle du changement : ok, effet le ${new Date(d.effetSec * 1000).toISOString().slice(0, 10)}`
        if (d.vers === 'forfait_3_mois') { texteVoie += ', carte posee pour l agent du cockpit (sens_montant)'; action = { ...action, prixCible: ref.id } }
      }
    }
    console.log(`  * ${G.nomGeste(action)} : voie = ${texteVoie}`)
    if (!cible) continue
    const sensMontant = g.type === 'changement_formule' && g.vers === 'forfait_3_mois'
    if (voie.voie === 'bot' && !sensMontant) {
      console.log(`    geste du bot, regles d'avant (preparerAction) : l'executeur n'est pas sollicite`)
      continue
    }
    const plan = await planifierGesteCockpit({ telegramId, auteurTelegramId: telegramId, source: 'clic_membre', action })
    const dec = plan.decision
    console.log(`    executeur (s il recevait ce clic) : ${dec.agir ? `FERAIT le geste sur ${m4(dec.cible.id)}${dec.prixForfait ? ` au prix ${m4(dec.prixForfait)}` : ''} (puis stripe.ts rejoue ses propres regles)` : `ne ferait rien (${dec.motif} : ${G.LIBELLES_MOTIF[dec.motif]}), alerte + transmis`}`)
    // Le jour ou l'equipe pose la cle sur un prix : meme demande, prix de reference SIMULE (rien n'est lu ni cree chez Stripe).
    if (sensMontant && !ref && cible.formule) {
      const simule = { id: 'price_SIMULE_REF', centimes: 29700, texte: '297 € les 3 mois (simule)' }
      const d = decisionChangement(cible.formule, 'forfait_3_mois', { maintenantMs: Date.now(), prixForfait: simule.id })
      const dec2 = G.decisionExecution({ telegramId, auteurTelegramId: telegramId, source: 'clic_membre', action: { ...action, prixCible: simule.id } }, { ...plan.etat, prixReference: simule })
      console.log(`    avec un prix de reference pose (simule) : regle du changement ${d.ok ? `ok, effet le ${new Date(d.effetSec * 1000).toISOString().slice(0, 10)}, carte « ${simule.texte} »` : `refus (${d.motif})`} ; executeur ${dec2.agir ? 'FERAIT la bascule a cette date' : `ne ferait rien (${dec2.motif})`}`)
    }
    const tiers = G.decisionExecution({ telegramId, auteurTelegramId: telegramId + 1, source: 'clic_membre', action }, plan.etat)
    console.log(`    meme demande venue d un autre compte : ${tiers.agir ? 'FERAIT (ANOMALIE)' : `refusee (${tiers.motif})`}`)
  }
}

// 1. Le membre a deux abonnements du 30/11 (client ...SUFFIXE).
// Le client peut n'etre que sur une fiche du cockpit (cockpit_abonnements) ou un rattachement retire.
const motif = '%' + SUFFIXE
const cibles = await prisma.$queryRaw`
  select distinct r.telegram_id from public.cockpit_liveclub_rattachements r
  where r.retire_le is null and (
    r.client_stripe like ${motif}
    or r.membre_id in (select membre_id from public.cockpit_abonnements where client_stripe like ${motif} and membre_id is not null)
    or r.membre_id in (select membre_id from public.cockpit_liveclub_rattachements where client_stripe like ${motif} and membre_id is not null)
    or r.telegram_id in (select telegram_id from public.cockpit_liveclub_rattachements where client_stripe like ${motif})
  )
  limit 3`
if (cibles.length === 0) {
  // Repli : le client chez Stripe, son email, la fiche qui porte cet email, ses rattachements actifs.
  const { listerAbonnementsLiveClub } = await import('../src/lib/liveclub/stripe.ts')
  const { normaliserEmail } = await import('../src/lib/liveclub/pur.ts')
  const subs = await listerAbonnementsLiveClub({ statut: 'all', maxPages: 20 })
  const clients = [...new Set(subs.map(a => a.clientStripe).filter(c => c && c.endsWith(SUFFIXE)))]
  console.log(`\n  (repli Stripe : ${clients.length} client(s) …${SUFFIXE} parmi ${subs.length} abonnements Live Club)`)
  for (const c of clients) {
    const cus = await stripeGet(cleStripeLecture(), `/v1/customers/${c}`)
    const email = normaliserEmail(cus.email)
    if (!email) continue
    const r = await prisma.$queryRaw`
      select distinct r.telegram_id from public.cockpit_liveclub_rattachements r
      where r.retire_le is null and (lower(r.email) = ${email}
        or r.membre_id in (select membre_id from public.cockpit_membre_emails where lower(email) = ${email}))
      limit 3`
    cibles.push(...r)
  }
}
if (cibles.length === 0) console.log(`\n== Aucun rattachement actif relie au client …${SUFFIXE}`)
for (const c of cibles) {
  await essayer(`Membre du client …${SUFFIXE} (deux abonnements le 30/11)`, Number(c.telegram_id), [
    { type: 'pause', nbMois: 1 }, { type: 'changement_formule', vers: 'mensuel' }, { type: 'changement_formule', vers: 'forfait_3_mois' }, { type: 'annuler_arret' },
  ])
}

// 2 et 3. Un mensuel actif ordinaire, un membre en pause, et (si croise) une identite reliee.
const lignes = await prisma.$queryRaw`
  select telegram_id from public.cockpit_liveclub_rattachements
  where retire_le is null and (compte is null or compte = 'melanie')
  order by lie_le desc limit ${MAX}`
let mensuel = null, pause = null, relie = null
for (const l of lignes) {
  if (mensuel && pause && relie) break
  const tg = Number(l.telegram_id)
  const r = await rattachementOuNull(tg)
  if (!r || r === 'illisible') continue
  let lu
  try { lu = await abonnementsDuPayeurDetailles(r) } catch { continue }
  const vivants = lu.abonnements.filter(a => statutDonneDroit(a.statut))
  if (vivants.length !== 1) continue
  const a = vivants[0]
  if (!relie && a.clientStripe && lu.relies.has(a.clientStripe)) relie = tg
  else if (!pause && a.pauseActive) pause = tg
  else if (!mensuel && a.statut === 'active' && a.formule?.formule === 'mensuel' && !a.arretPrevu && !a.pauseActive && !lu.relies.has(a.clientStripe)) mensuel = tg
}
if (mensuel) await essayer('Mensuel actif ordinaire qui demande le 3 mois', mensuel, [{ type: 'changement_formule', vers: 'forfait_3_mois' }, { type: 'pause', nbMois: 2 }])
else console.log(`\n== Aucun mensuel ordinaire dans les ${MAX} derniers rattachements`)
if (pause) await essayer('Membre en pause', pause, [{ type: 'changement_formule', vers: 'forfait_3_mois' }, { type: 'pause', nbMois: 1 }, { type: 'arret' }])
else console.log(`\n== Aucun membre en pause dans les ${MAX} derniers rattachements`)
if (relie) await essayer('Abonnement porte par une identite reliee', relie, [{ type: 'pause', nbMois: 1 }, { type: 'arret' }])
else console.log(`\n== Aucun abonnement porte par une identite reliee dans les ${MAX} derniers rattachements`)

await prisma.$disconnect()
console.log('\nFIN (rien ecrit, rien envoye)')
