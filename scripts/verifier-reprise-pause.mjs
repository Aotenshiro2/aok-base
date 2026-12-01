// Tests de la REPRISE EN LIBRE-SERVICE d'une pause du Live Club (01/12, Brice) :
// src/lib/liveclub/reprise-pause-pur.ts et son cablage.
// - le bouton « Reprendre » visible seulement pendant une pause ;
// - le refus en cas d'impaye (past_due, unpaid, facture ouverte), avant tout le reste ;
// - les autres refus (pause posee a la main, arret programme, montant illisible) ;
// - le texte de la carte : date et montant du prochain prelevement ;
// - les textes apres le clic, la carte refusee, le refus de paiement Stripe ;
// - le journal (fil Support) et le resume du matin ;
// - le cablage : menu, outil de l'agent, prompt, fiche live-club, appel Stripe.
// Aucune base, aucun reseau, aucun appel Stripe ni au modele.
//   node scripts/verifier-reprise-pause.mjs
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import './resoudre-ts.mjs'

const R = await import('../src/lib/liveclub/reprise-pause-pur.ts')
const P = await import('../src/lib/liveclub/pur.ts')
const S = await import('../src/lib/liveclub/resume-pur.ts')

let n = 0
const bloc = async (nom, f) => { await f(); n++; console.log(`ok  ${nom}`) }
const lire = chemin => readFileSync(new URL(chemin, import.meta.url), 'utf8')

const MAINTENANT = Date.parse('2026-12-01T10:00:00Z')
const EUR99 = { centimes: 9900, devise: 'eur' }

/** Un AbonnementResume fictif (champs lus par la regle). */
function abo(o = {}) {
  return {
    id: 'sub_TEST12345678', statut: 'active', finPeriode: '2027-01-13T10:00:00.000Z', arretPrevu: false,
    pauseJusquau: '2027-03-13T10:00:00.000Z', pauseActive: true, pauseEffective: true, pausePayeJusquau: '2026-11-13T10:00:00.000Z',
    pauseADater: false, metaPauseRestante: false, produit: 'prod_x', clientStripe: 'cus_TEST12345678', termineLe: null,
    payeJusquau: null, derniereFacture: null, montantPeriode: EUR99, aRemise: false, periodicite: 'mois', prelevementAuto: true,
    debutLe: null, ...o,
  }
}
const decider = (a, o = {}) => R.decisionReprise(a, { facturesOuvertes: 0, montant: EUR99, maintenantMs: MAINTENANT, ...o })

await bloc('bouton visible seulement pendant une pause', () => {
  assert.equal(R.repriseVisible([abo()]), true)
  assert.equal(R.repriseVisible([abo({ pauseEffective: false })]), true, 'pause prevue, pas encore commencee')
  assert.equal(R.repriseVisible([abo({ pauseActive: false, pauseEffective: false, pauseJusquau: null })]), false)
  assert.equal(R.repriseVisible([]), false)
  assert.equal(R.repriseVisible([abo(), abo({ id: 'sub_AUTRE1234567' })]), false, 'plusieurs abonnements vivants : l equipe')
  assert.equal(R.repriseVisible([abo({ statut: 'canceled' })]), false, 'abonnement termine')
  assert.equal(R.BOUTON_REPRENDRE.data, 'm:reprise')
  assert.equal(P.libelleBouton('m:reprise'), R.BOUTON_REPRENDRE.texte)
})

await bloc('impaye pendant la pause : refus, l equipe, avant tout le reste', () => {
  for (const [nom, a, factures] of [
    ['past_due', abo({ statut: 'past_due' }), 0],
    ['unpaid', abo({ statut: 'unpaid' }), 0],
    ['facture ouverte', abo(), 1],
    ['facture ouverte et pause a dater', abo({ pauseADater: true }), 2],
  ]) {
    const d = decider(a, { facturesOuvertes: factures })
    assert.equal(d.ok, false, nom)
    assert.equal(d.motif, 'impaye', nom)
    assert.equal(d.equipe, true, nom)
    assert.equal(d.raison, R.RAISON_IMPAYE)
  }
  assert.equal(R.impayePendantPause({ statut: 'active' }, 0), false)
})

await bloc('autres refus', () => {
  const sans = decider(abo({ pauseActive: false, pauseEffective: false }))
  assert.equal(sans.ok, false); assert.equal(sans.motif, 'pas_de_pause'); assert.equal(sans.equipe, undefined)
  const main = decider(abo({ pauseADater: true }))
  assert.equal(main.motif, 'pause_a_dater'); assert.equal(main.equipe, true)
  const arret = decider(abo({ arretPrevu: true }))
  assert.equal(arret.motif, 'arret_prevu'); assert.equal(arret.equipe, undefined)
  assert.match(arret.raison, /Annuler un arrêt prévu/)
  const montant = decider(abo(), { montant: null })
  assert.equal(montant.motif, 'montant_inconnu'); assert.equal(montant.equipe, true)
  const fin = decider(abo({ pauseEffective: false, finPeriode: null }))
  assert.equal(fin.motif, 'fin_inconnue'); assert.equal(fin.panne, true)
})

await bloc('carte de la reprise immediate : date du jour et montant', () => {
  const d = decider(abo())
  assert.equal(d.ok, true)
  assert.equal(d.mode, 'immediat')
  assert.equal(d.prelevementLe.slice(0, 10), '2026-12-01')
  assert.match(d.resume, /^Tu confirmes la reprise de ton abonnement \?/)
  assert.match(d.resume, /99 €/)
  assert.match(d.resume, /aujourd'hui 1er décembre 2026/)
  assert.match(d.resume, /tout de suite/)
  const remise = decider(abo(), { montant: { centimes: 7425, devise: 'eur' } })
  assert.match(remise.resume, /74,25 €/, 'le montant lu, remise comprise')
})

await bloc('carte d une pause pas encore commencee : annulation, prelevement a la fin de la periode payee', () => {
  const d = decider(abo({ pauseEffective: false, finPeriode: '2026-12-13T10:00:00.000Z' }))
  assert.equal(d.ok, true)
  assert.equal(d.mode, 'pause_prevue')
  assert.equal(d.prelevementLe, '2026-12-13T10:00:00.000Z')
  assert.match(d.resume, /^Tu confirmes l'annulation de ta pause \?/)
  assert.match(d.resume, /99 €/)
  assert.match(d.resume, /13 décembre 2026/)
})

await bloc('textes apres le clic et refus de paiement', () => {
  const fait = R.texteRepriseFaite({ mode: 'immediat', date: '2027-01-01T10:00:00Z', paye: EUR99 })
  assert.match(fait, /99 € ont été prélevés aujourd'hui/)
  assert.match(fait, /1er janvier 2027/)
  assert.match(R.texteRepriseFaite({ mode: 'pause_prevue', date: '2026-12-13T10:00:00Z', paye: null }), /pause est annulée.*13 décembre 2026/)
  const carte = R.texteRepriseCarteRefusee('https://billing.stripe.com/p/login/x')
  assert.match(carte, /ta pause continue/)
  assert.match(carte, /https:\/\/billing\.stripe\.com\/p\/login\/x /, 'adresse entiere, suivie d une espace')
  assert.equal(R.estRefusDePaiement({ statut: 402, typeErreur: 'card_error' }), true)
  assert.equal(R.estRefusDePaiement({ statut: 400, typeErreur: 'card_error' }), true)
  assert.equal(R.estRefusDePaiement({ statut: 400, typeErreur: 'invalid_request_error' }), false)
  assert.equal(R.estRefusDePaiement(null), false)
  for (const t of [fait, carte, decider(abo()).resume]) assert.ok(!/[–—]/.test(t), 'aucun tiret long')
})

await bloc('journal du bot et resume du matin', () => {
  const g = { geste: 'reprise', resultat: 'fait', regle: 'demande_membre', details: { etape: 'immediat', prochaine_echeance: '2027-01-01' } }
  const e = S.evenementDeGeste(g)
  assert.equal(e.rubrique, 'pauses')
  assert.match(e.detail, /pause reprise à sa demande/)
  const prevue = S.evenementDeGeste({ ...g, details: { etape: 'pause_prevue', prochaine_echeance: '2026-12-13' } })
  assert.match(prevue.detail, /pause annulée avant son début/)
  // L'ancienne fin de pause du passage quotidien garde sa phrase.
  assert.match(S.evenementDeGeste({ ...g, regle: null, details: {} }).detail, /lien de retour envoyé/)
  assert.match(P.phraseGeste(g), /Pause reprise à sa demande/)
  assert.match(P.phraseGeste({ ...g, resultat: 'refuse', regle: 'paiement_refuse' }), /paiement refusé/)
})

await bloc('cablage : menu, action, agent, prompt, fiche, appel Stripe', async () => {
  const actions = lire('../src/lib/liveclub/actions-membre.ts')
  assert.match(actions, /o\.reprise\s*\n?\s*\? \[\{ texte: BOUTON_REPRENDRE\.texte, data: BOUTON_REPRENDRE\.data \}/)
  assert.match(actions, /reprise: 'reprise',/)
  assert.match(actions, /if \(type === 'reprise'\)/)
  const bot = lire('../src/lib/liveclub/bot-membre.ts')
  assert.match(bot, /data === 'm:reprise'/)
  assert.match(bot, /clavierMenu\(\{ reprise: await repriseVisibleDuMembre\(r\) \}\)/)
  assert.match(bot, /if \(fin\.retourAuGroupe\) await proposerRetourAuGroupe/)
  const conv = lire('../src/lib/liveclub/conversations.ts')
  assert.match(conv, /'annuler_changement', 'reprise'\]\.includes/)
  const agent = lire('../src/lib/liveclub/agent-membre.ts')
  assert.match(agent, /proposer_reprise: 'reprise'/)
  const M = await import('../src/lib/liveclub/prompt-membre.ts')
  assert.ok(M.OUTILS_MEMBRE.some(o => o.name === 'proposer_reprise'))
  assert.ok(M.SYSTEM_PROMPT_MEMBRE.includes('- proposer_reprise : '))
  assert.ok(M.SYSTEM_PROMPT_MEMBRE.includes('bouton « Reprendre »'))
  assert.ok(!M.SYSTEM_PROMPT_MEMBRE.includes("il ne peut pas le faire lui-même, c'est l'équipe qui lève la pause"))
  const fiche = lire('../docs/connaissances/live-club.md')
  assert.ok(fiche.includes('bouton « Reprendre »'))
  const genere = lire('../src/lib/connaissances.generated.ts')
  assert.equal(genere.split('bouton « Reprendre »').length - 1, 2, 'les deux occurrences du fichier genere')
  const stripe = lire('../src/lib/liveclub/stripe.ts')
  const corps = stripe.slice(stripe.indexOf('export async function reprendreApresPause'))
  for (const attendu of [
    "pause_collection: ''", '...effacementMetadonneesPause()', "billing_cycle_anchor: 'now'",
    "proration_behavior: 'none'", "payment_behavior: 'error_if_incomplete'", "mode === 'flexible'",
  ]) assert.ok(corps.includes(attendu), attendu)
})

console.log(`\n${n} blocs ok`)
