// Tests de TOUS LES FORFAITS DU LIVE CLUB, situes (07/12, Brice) :
// src/lib/liveclub/forfaits-pur.ts (la table de correspondance unique et ses
// libelles pour le Cockpit), et la regle « aucun membre bloque pour son prix » :
// un forfait de 3 mois a 239, 249, 267 EUR ou a un autre montant, achete a
// n'importe quelle date, est reconnu, donne l'acces et permet les memes gestes.
// Aucune base, aucun reseau, aucun appel Stripe ni au modele.
//   node --experimental-strip-types scripts/verifier-forfaits.mjs
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import './resoudre-ts.mjs'

const F = await import('../src/lib/liveclub/forfaits-pur.ts')
const P = await import('../src/lib/liveclub/pur.ts')
const C = await import('../src/lib/liveclub/changement-formule-pur.ts')
const G = await import('../src/lib/cockpit-gestes-membre-pur.ts')
const D = await import('../src/lib/liveclub/doublons-abonnements-pur.ts')

let n = 0
const bloc = async (nom, f) => { await f(); n++; console.log(`ok  ${nom}`) }
const lire = chemin => readFileSync(new URL(`../${chemin}`, import.meta.url), 'utf8')

const LC = 'prod_UcOraPncQlbrW4'
const TRIMESTRE = { interval: 'month', interval_count: 3 }

await bloc('libelles : chaque forfait situe par sa formule et son prix', () => {
  const s = (centimes, periode = TRIMESTRE, prixId) => F.situerForfait({ periode, centimes, prixId }).libelle
  assert.equal(s(23900), '3 mois · 239 € (Black Friday)')
  assert.equal(s(24900), '3 mois · 249 € (ancien prix Black Friday)')
  assert.equal(s(26700), '3 mois · 267 €')
  assert.equal(s(25500), '3 mois · 255 € (prix non répertorié)')
  assert.equal(s(9900, { interval: 'month', interval_count: 1 }), 'mois · 99 €')
  assert.equal(s(4500, { interval: 'month', interval_count: 1 }), 'mois · 45 € (prix non répertorié)')
  assert.equal(s(45000, { interval: 'month', interval_count: 6 }), '6 mois · 450 €')
  assert.equal(s(null), '3 mois · montant non lu')
  assert.equal(s(null, null, 'price_1UeGf4CbHiN0O0Xi0vQFXXQy'), '3 mois · 239 € (Black Friday)', 'l id gagne')
  assert.equal(s(26700, null, 'price_1UdsPkCbHiN0O0XiPgpXJIIt'), '3 mois · 267 €')
  assert.equal(s(26750), '3 mois · 267,50 € (prix non répertorié)')
  assert.equal(F.situerForfait({ periode: TRIMESTRE, centimes: 24900 }).formule, 'forfait_3_mois')
  assert.equal(F.situerForfait({ periode: '6 mois', centimes: 1 }).formule, 'forfait_6_mois')
  assert.equal(F.situerForfait({ periode: 'mois', centimes: 9900 }).formule, 'mensuel')
  assert.equal(F.situerForfait({ periode: 'year', centimes: 9900 }).formule, 'autre')
  // Les lignes du Cockpit (cockpit_abonnements : montant en euros, periodicite month / quarter / year).
  assert.equal(F.libelleLigneCockpit({ montant: 249, periodicite: 'quarter' }), '3 mois · 249 € (ancien prix Black Friday)')
  assert.equal(F.libelleLigneCockpit({ montant: '267.00', periodicite: 'quarter' }), '3 mois · 267 €')
  assert.equal(F.libelleLigneCockpit({ montant: 239, periodicite: 'quarter' }), '3 mois · 239 € (Black Friday)')
  assert.equal(F.libelleLigneCockpit({ montant: 99, periodicite: 'month' }), 'mois · 99 €')
  assert.equal(F.libelleLigneCockpit({ montant: 210, periodicite: 'quarter' }), '3 mois · 210 € (prix non répertorié)')
  assert.equal(F.libelleLigneCockpit({ montant: null, periodicite: 'quarter' }), '3 mois · montant non lu')
  // Les lectures du bot (AbonnementResume : « mois », « 3 mois »).
  assert.equal(F.situerAbonnement({ periodicite: '3 mois', montantPeriode: { centimes: 24900, devise: 'eur' } }).libelle, '3 mois · 249 € (ancien prix Black Friday)')
  assert.equal(F.situerAbonnement({ periodicite: 'mois', montantPeriode: null }).libelle, 'mois · montant non lu')
  for (const [x, m] of [['3 mois', 3], ['quarter', 3], ['month', 1], ['mois', 1], ['year', 12], ['6 mois', 6], [{ interval: 'year' }, 12], ['bidule', null], [null, null]]) {
    assert.equal(F.moisDePeriode(x), m, JSON.stringify(x))
  }
  // Une seule table : le prix propose par le bot y est, sans note.
  assert.equal(F.PRIX_FORFAIT_3_MOIS_267, G.PRIX_REFERENCE_PAR_DEFAUT)
  assert.ok(!/[—–]/.test(lire('src/lib/liveclub/forfaits-pur.ts')))
})

/** Un abonnement Stripe brut fictif de 3 mois, achete a une date donnee. */
function sub3Mois(id, centimes, achat) {
  const debut = Date.parse(achat) / 1000
  const fin = debut + 90 * 86400
  return {
    id, object: 'subscription', status: 'active', customer: 'cus_MEMBRE00001', created: debut, start_date: debut,
    cancel_at_period_end: false, cancel_at: null, pause_collection: null, schedule: null, trial_end: null, metadata: {},
    collection_method: 'charge_automatically', discount: null, discounts: [],
    current_period_end: fin,
    items: { data: [{ id: `si_${id}`, quantity: 1, current_period_end: fin, discounts: [],
      price: { id: `price_${id}`, product: LC, unit_amount: centimes, currency: 'eur', type: 'recurring', billing_scheme: 'per_unit', recurring: TRIMESTRE } }] },
  }
}

await bloc('aucun membre bloque pour son prix : 239, 249, 267 EUR ou autre, achete a n importe quelle date', () => {
  const maintenant = Date.parse('2026-12-07T12:00:00Z')
  for (const [centimes, achat, libelle] of [
    [24900, '2026-12-05T10:00:00Z', '3 mois · 249 € (ancien prix Black Friday)'],
    [23900, '2026-12-06T10:00:00Z', '3 mois · 239 € (Black Friday)'],
    [23900, '2026-11-28T10:00:00Z', '3 mois · 239 € (Black Friday)'],
    [26700, '2026-12-02T10:00:00Z', '3 mois · 267 €'],
    [21000, '2026-12-03T10:00:00Z', '3 mois · 210 € (prix non répertorié)'],
  ]) {
    const brut = sub3Mois(`sub_F${centimes}${achat.slice(8, 10)}xx`, centimes, achat)
    const r = P.resumerAbonnement(brut, [LC])
    assert.ok(r, libelle)
    // Reconnu comme un forfait de 3 mois, et l'acces : la formule se lit sur la periode, jamais sur le montant.
    assert.equal(r.formule.formule, 'forfait_3_mois', libelle)
    assert.equal(P.lireEtatFormule(brut, maintenant).formule, 'forfait_3_mois', libelle)
    assert.ok(P.statutDonneDroit(r.statut), libelle)
    assert.equal(r.periodicite, '3 mois', libelle)
    // Renouvele a son prix d'achat : le montant de la periode est celui de SON prix.
    assert.deepEqual(r.montantPeriode, { centimes, devise: 'eur' }, libelle)
    assert.equal(D.libelleFormule(r), 'forfait de 3 mois', libelle)
    assert.equal(F.situerAbonnement(r).libelle, libelle)
    // Les memes gestes qu'un autre : repasser au mois, pause, arret.
    const e = P.lireEtatFormule(brut, maintenant)
    assert.equal(C.decisionChangement(e, 'mensuel', { maintenantMs: maintenant }).ok, true, libelle)
    assert.equal(C.decisionChangement(e, 'forfait_3_mois', { maintenantMs: maintenant, prixForfait: 'price_1UdsPkCbHiN0O0XiPgpXJIIt' }).motif, 'deja_dans_la_formule', libelle)
    for (const geste of ['pause', 'arret', 'changement_formule']) {
      assert.equal(G.voieDeLaDemande(geste, [r], new Set()).voie, 'bot', `${libelle} ${geste}`)
    }
    // L'agent du cockpit agit aussi (identite reliee par exemple) : aucun refus lie au prix.
    const dec = G.decisionExecution(
      { telegramId: 7770004437, auteurTelegramId: 7770004437, source: 'clic_membre', action: { type: 'pause', abonnementId: r.id, nbMois: 1 } },
      { rattache: true, clients: ['cus_MEMBRE00001'], abonnements: [r], prixReference: null },
    )
    assert.equal(dec.agir, true, libelle)
  }
  // code-promo-cite.ts lit la formule sur la periodicite (« 3 mois »), jamais sur le montant.
  const cp = lire('src/lib/liveclub/code-promo-cite.ts')
  assert.match(cp, /if \(a\.periodicite === '3 mois'\) return 'forfait_3_mois'/)
  // Ni pur.ts ni l'acces ne comparent un montant a un prix connu.
  for (const f of ['src/lib/liveclub/pur.ts', 'src/lib/liveclub/acces.ts', 'src/lib/liveclub/droits.ts', 'src/lib/liveclub/doublons-abonnements-pur.ts']) {
    assert.ok(!/23900|24900|26700/.test(lire(f)), f)
  }
})

console.log(`\n${n} blocs ok`)
process.exit(0)
