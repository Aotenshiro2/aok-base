// Tests du CHEMIN DEDIE du bot Live Club vers l'AGENT DU COCKPIT pour les
// gestes d'abonnement (05/12, Brice) : src/lib/cockpit-gestes-membre-pur.ts,
// et son cablage (actions-membre.ts, cockpit-gestes-membre.ts, stripe.ts,
// pur.ts, agent-cockpit.ts).
// - la regle du prix de REFERENCE du forfait de 3 mois (239 et 249 EUR refuses) ;
// - chaque garde-fou : aucun remboursement, aucun prix cree, aucune demande
//   d'un tiers, doute ou doublon = rien + alerte + transmis, journal, rejeu ;
// - les textes du bot : jamais « c'est fait » sans le geste.
// Aucune base, aucun reseau, aucun appel Stripe ni au modele.
//   node --experimental-strip-types scripts/verifier-chemin-geste-cockpit.mjs
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import './resoudre-ts.mjs'

const G = await import('../src/lib/cockpit-gestes-membre-pur.ts')
const P = await import('../src/lib/liveclub/pur.ts')
const C = await import('../src/lib/liveclub/changement-formule-pur.ts')

let n = 0
const bloc = async (nom, f) => { await f(); n++; console.log(`ok  ${nom}`) }
const lire = chemin => readFileSync(new URL(`../${chemin}`, import.meta.url), 'utf8')

const LC = 'prod_UcOraPncQlbrW4'
const PRODUITS = ['prod_UcOraPncQlbrW4', 'prod_UynMpOvBtGTsIw']
const CLE = G.LOOKUP_KEY_FORFAIT_3_MOIS

/** Un prix Stripe brut fictif. */
function prix(o = {}) {
  return {
    id: o.id ?? 'price_REFERENCE0001', object: 'price', active: o.active ?? true, currency: o.currency ?? 'eur',
    lookup_key: o.cle === undefined ? CLE : o.cle, product: o.produit ?? LC, type: o.type ?? 'recurring',
    recurring: o.recurring ?? { interval: 'month', interval_count: o.mois ?? 3, usage_type: 'licensed' },
    billing_scheme: 'per_unit', unit_amount: o.montant ?? 29700, metadata: {},
  }
}
const ADIL = prix({ id: 'price_1UeGf4CbHiN0O0Xi0vQFXXQy', montant: 23900, cle: null })
const BF1 = prix({ id: 'price_BLACKFRIDAY01', montant: 24900, cle: null })
const BF2 = prix({ id: 'price_BLACKFRIDAY02', montant: 24900, cle: null, produit: 'prod_UynMpOvBtGTsIw' })
const ANCIEN = prix({ id: 'price_1UdsPkCbHiN0O0XiPgpXJIIt', montant: 26700, active: false, cle: null })
const BON = prix({ id: 'price_REFERENCE0001', montant: 29700 })

/** Un AbonnementResume fictif. */
function abo(o) {
  const formule = o.formule ?? 'mensuel'
  return {
    id: o.id, statut: o.statut ?? 'active', finPeriode: o.fin ?? '2027-01-05T10:00:00Z',
    arretPrevu: o.arret ?? false, pauseJusquau: null, pauseActive: o.pause ?? false, pauseEffective: false,
    pausePayeJusquau: null, pauseADater: false, metaPauseRestante: false,
    produit: LC, clientStripe: o.client ?? null, termineLe: null, payeJusquau: null, derniereFacture: null,
    montantPeriode: { centimes: formule === 'mensuel' ? 9900 : 23900, devise: 'eur' },
    aRemise: false, periodicite: formule === 'mensuel' ? 'mois' : '3 mois', prelevementAuto: true, debutLe: null, creeLe: null,
    formule: {
      statut: o.statut ?? 'active', nbLignes: 1, produits: [LC], formule,
      finPeriodeSec: Date.parse(o.fin ?? '2027-01-05T10:00:00Z') / 1000, trialEndSec: null, schedule: null, changement: null,
      arretPrevu: o.arret ?? false, pauseActive: o.pause ?? false,
    },
  }
}
const CUS_DIRECT = 'cus_DIRECTaaaa01'
const CUS_RELIE = 'cus_RELIEbbbbb02'
const MENSUEL = abo({ id: 'sub_MENSUEL00001', client: CUS_DIRECT })
const MENSUEL_RELIE = abo({ id: 'sub_MENSUELR0001', client: CUS_RELIE })
const FORFAIT = abo({ id: 'sub_FORFAIT00002', client: CUS_RELIE, formule: 'forfait_3_mois', fin: '2027-02-28T10:00:00Z' })
const MENSUEL_ARRETE = abo({ id: 'sub_MENSUELA0003', client: CUS_DIRECT, arret: true })
const TG = 7770004437

function demande(action, o = {}) {
  return { telegramId: TG, auteurTelegramId: o.auteur ?? TG, source: o.source ?? 'clic_membre', ...(o.relaye ? { relaye: true } : {}), action: { expire: '2026-12-05T20:00:00.000Z', ...action } }
}
function etat(o = {}) {
  return {
    rattache: o.rattache ?? true, clients: o.clients ?? [CUS_DIRECT, CUS_RELIE], abonnements: o.abonnements ?? [MENSUEL],
    prixReference: o.prixReference === undefined ? null : o.prixReference, email: null, membreId: null,
  }
}

// ---------------------------------------------------------------------------
await bloc('prix de reference : 239 EUR (Adil), 249 EUR (Black Friday) refuses ; 267 EUR accepte avec la cle (07/12)', () => {
  assert.equal(G.LOOKUP_KEY_FORFAIT_3_MOIS, 'liveclub_forfait_3_mois')
  for (const p of [ADIL, BF1, BF2, ANCIEN]) assert.deepEqual(G.verdictPrixReference(p, PRODUITS), { ok: false, motif: 'sans_cle_de_reference' }, p.id)
  // Meme si la cle y etait posee par erreur : le prix d'Adil reste exclu.
  assert.deepEqual(G.verdictPrixReference({ ...ADIL, lookup_key: CLE }, PRODUITS), { ok: false, motif: 'prix_exclu' })
  // (07/12) Le 267 EUR hors promo : refuse tant qu'il est archive, LA reference des qu'il est actif et porte la cle.
  assert.ok(!G.PRIX_JAMAIS_REFERENCE.includes('price_1UdsPkCbHiN0O0XiPgpXJIIt'))
  assert.deepEqual(G.verdictPrixReference({ ...ANCIEN, lookup_key: CLE }, PRODUITS), { ok: false, motif: 'inactif' })
  const REF267 = { ...ANCIEN, active: true, lookup_key: CLE }
  assert.deepEqual(G.verdictPrixReference(REF267, PRODUITS), { ok: true })
  assert.deepEqual(G.choisirPrixReference([ADIL, BF1, BF2, REF267], PRODUITS), { prix: { id: 'price_1UdsPkCbHiN0O0XiPgpXJIIt', centimes: 26700, texte: '267 € les 3 mois' } })
  assert.deepEqual(G.choisirPrixReference([ADIL, BF1, BF2, ANCIEN], PRODUITS), { prix: null, raison: 'aucun' })
  assert.deepEqual(G.choisirPrixReference([], PRODUITS), { prix: null, raison: 'aucun' })
})

await bloc('prix de reference : la cle seule ne suffit pas (actif, 3 mois, euros, produit Live Club)', () => {
  assert.deepEqual(G.verdictPrixReference(BON, PRODUITS), { ok: true })
  assert.equal(G.verdictPrixReference(prix({ active: false }), PRODUITS).motif, 'inactif')
  assert.equal(G.verdictPrixReference(prix({ mois: 1 }), PRODUITS).motif, 'pas_3_mois')
  assert.equal(G.verdictPrixReference(prix({ recurring: { interval: 'year', interval_count: 3 } }), PRODUITS).motif, 'pas_3_mois')
  assert.equal(G.verdictPrixReference(prix({ type: 'one_time', recurring: null }), PRODUITS).motif, 'pas_recurrent')
  assert.equal(G.verdictPrixReference(prix({ currency: 'usd' }), PRODUITS).motif, 'pas_en_euros')
  assert.equal(G.verdictPrixReference(prix({ montant: 0 }), PRODUITS).motif, 'montant_illisible')
  assert.equal(G.verdictPrixReference(prix({ produit: C.PRODUIT_ETM }), [...PRODUITS, C.PRODUIT_ETM]).motif, 'produit_hors_live_club')
  assert.equal(G.verdictPrixReference(prix({ produit: 'prod_AUTRECHOSE01' }), PRODUITS).motif, 'produit_hors_live_club')
  assert.equal(G.verdictPrixReference(prix({ produit: { id: LC } }), PRODUITS).ok, true, 'produit developpe')
  assert.deepEqual(G.choisirPrixReference([ADIL, BF1, BON], PRODUITS), { prix: { id: 'price_REFERENCE0001', centimes: 29700, texte: '297 € les 3 mois' } })
  assert.deepEqual(G.choisirPrixReference([BON, prix({ id: 'price_DEUXIEME0002' })], PRODUITS), { prix: null, raison: 'plusieurs' }, 'dans le doute, rien')
})

await bloc('prix par defaut (07/12) : le 267 EUR lu par son id quand aucun prix valable ne porte la cle', async () => {
  const ID267 = 'price_1UdsPkCbHiN0O0XiPgpXJIIt'
  assert.equal(G.PRIX_REFERENCE_PAR_DEFAUT, ID267)
  const DEF = { ...ANCIEN, active: true }
  const R267 = { id: ID267, centimes: 26700, texte: '267 € les 3 mois' }
  // Actif, sans cle : LA reference.
  assert.deepEqual(G.verdictPrixReference(DEF, PRODUITS, { exigerCle: false }), { ok: true })
  assert.deepEqual(G.choisirPrixReferenceAvecDefaut([], DEF, PRODUITS), { prix: R267, source: 'defaut', absence: null })
  // Archive ou illisible : rien, avec le motif pour l'alerte.
  assert.deepEqual(G.choisirPrixReferenceAvecDefaut([], ANCIEN, PRODUITS), { prix: null, source: null, absence: 'prix 267 € archivé' })
  assert.deepEqual(G.choisirPrixReferenceAvecDefaut([], null, PRODUITS), { prix: null, source: null, absence: 'prix 267 € illisible chez Stripe' })
  assert.equal(G.choisirPrixReferenceAvecDefaut([], { ...BON, lookup_key: null }, PRODUITS).prix, null, 'un autre prix lu a la place du 267 : rien')
  // Les autres controles valent pour le defaut.
  assert.equal(G.choisirPrixReferenceAvecDefaut([], { ...DEF, recurring: { interval: 'month', interval_count: 1 } }, PRODUITS).absence, 'prix 267 € pas sur 3 mois')
  assert.equal(G.choisirPrixReferenceAvecDefaut([], { ...DEF, product: 'prod_AUTRECHOSE01' }, PRODUITS).absence, 'prix 267 € produit hors Live Club')
  // La cle posee sur un autre prix valable : cet autre prix gagne.
  assert.deepEqual(G.choisirPrixReferenceAvecDefaut([BON], DEF, PRODUITS), { prix: { id: 'price_REFERENCE0001', centimes: 29700, texte: '297 € les 3 mois' }, source: 'cle', absence: null })
  // 239 et 249 EUR jamais proposes, meme avec la cle, meme sans cle exigee : le 267 prend le relais.
  assert.deepEqual([...G.MONTANTS_JAMAIS_REFERENCE], [23900, 24900])
  for (const p of [ADIL, BF1, BF2]) {
    assert.equal(G.verdictPrixReference({ ...p, lookup_key: CLE }, PRODUITS).motif, 'prix_exclu', p.id)
    assert.equal(G.verdictPrixReference(p, PRODUITS, { exigerCle: false }).motif, 'prix_exclu', p.id)
    assert.equal(G.choisirPrixReferenceAvecDefaut([{ ...p, lookup_key: CLE }], DEF, PRODUITS).prix.id, ID267, p.id)
  }
  assert.equal(G.verdictPrixReference(prix({ id: 'price_AUTRE249', montant: 24900 }), PRODUITS).motif, 'prix_exclu', 'un 249 de plus, quel que soit son id')
  // L'executeur : la carte annonce le 267, le clic le pose.
  const carte = demande({ type: 'changement_formule', abonnementId: MENSUEL.id, vers: 'forfait_3_mois', prixCible: ID267 })
  assert.deepEqual(G.decisionExecution(carte, etat({ prixReference: R267 })), { agir: true, cible: MENSUEL, prixForfait: ID267 })
  // 267 archive au moment du clic : rien, l'alerte porte le motif, la demande est transmise.
  const alertes = []
  const issue = await G.traiterDemande(carte, {
    dejaFait: async () => false,
    lireEtat: async () => ({ ...etat(), absencePrixReference: 'prix 267 € archivé' }),
    agir: async () => { throw new Error('jamais de geste') },
    journaliserRefus: async () => {},
    alerter: async t => { alertes.push(t); return 1 },
    transmettre: async () => true,
  })
  assert.equal(issue.fait, false)
  assert.equal(issue.motif, 'prix_reference_absent')
  assert.match(alertes[0], /Raison : aucun prix 3 mois de référence \(prix 267 € archivé\)\. Rien n'a été modifié chez Stripe\./)
  assert.match(alertes[0], /\[mois · 99 €\]/, 'abonnement situe dans l alerte')
  assert.equal(issue.texte, C.texteSensMontantCoupe())
  // La preparation (bot) transmet le meme motif.
  const am = lire('src/lib/liveclub/actions-membre.ts')
  assert.match(am, /'prix_reference_absent', abonnements, \{ vers, abonnementId: a\.id, precision: absencePrix \}\)/)
  const ex = lire('src/lib/cockpit-gestes-membre.ts')
  assert.match(ex, /stripeGet\(cle, `\/v1\/prices\/\$\{PRIX_REFERENCE_PAR_DEFAUT\}`\)/, 'lecture du 267 par son id')
  assert.ok(!/stripePost|method: 'POST'/.test(ex), 'aucune ecriture chez Stripe')
})

await bloc('le sens montant marche sans nouveau code des qu un prix de reference existe', () => {
  const e = abo({ id: 'sub_x1234567890', formule: 'mensuel' }).formule
  const maintenant = Date.parse('2026-12-05T12:00:00Z')
  assert.equal(C.decisionChangement(e, 'forfait_3_mois', { maintenantMs: maintenant, prixForfait: null }).motif, 'sens_coupe')
  const ok = C.decisionChangement(e, 'forfait_3_mois', { maintenantMs: maintenant, prixForfait: 'price_REFERENCE0001' })
  assert.equal(ok.ok, true)
  assert.equal(ok.prixCible, 'price_REFERENCE0001')
  assert.equal(ok.effetSec, e.finPeriodeSec, 'a la fin de la periode deja payee')
  // Le calendrier : la phase payee jusqu'a la date d'effet, puis le prix de reference, sans prorata.
  const corps = C.corpsCalendrierChangement({ start_date: 1, items: [{ price: 'price_MENSUEL', quantity: 1 }] }, ok, {})
  assert.equal(corps['phases[1][items][0][price]'], 'price_REFERENCE0001')
  assert.equal(corps['phases[0][end_date]'], String(ok.effetSec))
  assert.equal(corps.proration_behavior, 'none')
  assert.match(C.texteConfirmationChangement(ok, '297 € les 3 mois'), /au forfait de 3 mois, à 297 € les 3 mois/)
  const st = lire('src/lib/liveclub/stripe.ts')
  assert.match(st, /decisionChangement\(lireEtatFormule\(sub, maintenantMs\), vers, \{ maintenantMs, prixForfait \}\)/, 'stripe.ts rejoue la regle avec le prix relu')
  const am = lire('src/lib/liveclub/actions-membre.ts')
  assert.match(am, /lirePrixReferenceForfait3Mois\(\)/)
  assert.match(am, /decisionChangement\(a\.formule, vers, \{ maintenantMs: maintenant, prixForfait: prixRef\?\.id \?\? null \}\)/)
  assert.ok(!am.includes('price_1UeGf4CbHiN0O0Xi0vQFXXQy') && !am.includes('price_1UdsPkCbHiN0O0XiPgpXJIIt'))
})

await bloc('garde-fou : aucun remboursement, aucun prix cree, seuls les gestes existants', () => {
  assert.deepEqual([...G.GESTES_PERMIS], ['pause', 'arret', 'annuler_arret', 'changement_formule', 'annuler_changement'])
  for (const type of ['remboursement', 'rembourser', 'creer_prix', 'prix', 'code_promo', 'avoir', 'reprise', 'annuler']) {
    assert.deepEqual(G.validerDemande(demande({ type, abonnementId: MENSUEL.id })), { ok: false, motif: 'geste_interdit' }, type)
  }
  // L'executeur n'ecrit chez Stripe qu'a travers le geste existant : ni stripePost, ni prix, ni remboursement.
  for (const f of ['src/lib/cockpit-gestes-membre.ts', 'src/lib/cockpit-gestes-membre-pur.ts']) {
    const src = lire(f).replace(/^\s*\/\/.*$/gm, '').replace(/\/\*\*[\s\S]*?\*\//g, '')
    assert.ok(!/stripePost|stripeDelete|\/v1\/refunds|credit_notes|refund/i.test(src), `${f} : aucune ecriture Stripe directe`)
    assert.ok(!/['"`]\/v1\/prices['"`]\s*,/.test(src) && !/POST[^\n]*\/v1\/prices/.test(src), `${f} : aucun prix cree`)
  }
  const ex = lire('src/lib/cockpit-gestes-membre.ts')
  assert.match(ex, /stripeGet\(cle, `\/v1\/prices\?\$\{q\}`\)/, 'les prix sont LUS (cle de lecture)')
  assert.match(ex, /executerGesteMembre\(d\.telegramId/, 'le geste est celui du bot, pas reecrit')
})

await bloc('garde-fou : aucun geste a partir de la parole d un tiers', () => {
  const a = { type: 'pause', abonnementId: MENSUEL.id, nbMois: 2 }
  assert.deepEqual(G.validerDemande(demande(a)), { ok: true })
  assert.deepEqual(G.validerDemande(demande(a, { source: 'demande_membre' })), { ok: true })
  assert.equal(G.validerDemande(demande(a, { auteur: 7770009999 })).motif, 'demande_tiers', 'un autre compte Telegram')
  for (const source of ['relais', 'equipe', 'groupe', 'texte', 'agent_cockpit', '']) assert.equal(G.validerDemande(demande(a, { source })).motif, 'demande_tiers', source)
  assert.equal(G.validerDemande(demande(a, { relaye: true })).motif, 'demande_tiers', 'message transfere ou relaye')
  assert.equal(G.validerDemande({ ...demande(a), telegramId: -100123, auteurTelegramId: -100123 }).motif, 'demande_tiers', 'un groupe')
  assert.equal(G.validerDemande(demande({ ...a, abonnementId: 'sub de Jean' })).motif, 'abonnement_pas_au_membre')
  // Le bot ne pose la demande qu'avec le compte du clic ; l'executeur ne prend aucun identifiant d'un texte.
  const am = lire('src/lib/liveclub/actions-membre.ts')
  assert.match(am, /executerDemandeGesteCockpit\(\{ telegramId, auteurTelegramId: telegramId, source: 'clic_membre', action, updateId \}\)/)
  assert.match(am, /auteurTelegramId: telegramId, source: 'demande_membre'/)
  const ex = lire('src/lib/cockpit-gestes-membre.ts')
  assert.match(ex, /rattachementOuNull\(d\.telegramId\)/, 'le membre est lu par SON rattachement Telegram')
})

await bloc('voie a la preparation : identite reliee, cible unique, doublon, cas d avant', () => {
  const relies = new Set([CUS_RELIE])
  assert.deepEqual(G.voieDeLaDemande('pause', [MENSUEL], relies), { voie: 'bot', cible: MENSUEL })
  const r1 = G.voieDeLaDemande('pause', [MENSUEL_RELIE], relies)
  assert.equal(r1.voie, 'cockpit'); assert.equal(r1.motif, 'identite_reliee'); assert.equal(r1.cible.id, MENSUEL_RELIE.id)
  assert.equal(G.voieDeLaDemande('reprise', [MENSUEL_RELIE], relies).voie, 'bot', 'la reprise reste au bot')
  assert.deepEqual(G.voieDeLaDemande('pause', [MENSUEL, FORFAIT], relies), { voie: 'refus', motif: 'doublon', nbDoublons: 2 })
  // Cas du 30/11 : mensuel arrete en fin de periode + forfait.
  const r2 = G.voieDeLaDemande('changement_formule', [MENSUEL_ARRETE, FORFAIT], relies)
  assert.equal(r2.voie, 'cockpit'); assert.equal(r2.motif, 'plusieurs_abonnements_cible_unique'); assert.equal(r2.cible.id, FORFAIT.id)
  for (const t of ['annuler_arret', 'annuler_changement', 'reprise']) assert.deepEqual(G.voieDeLaDemande(t, [MENSUEL_ARRETE, FORFAIT], relies), { voie: 'refus', motif: 'plusieurs_abonnements' }, t)
  assert.deepEqual(G.voieDeLaDemande('pause', [], relies), { voie: 'bot', cible: null })
  assert.deepEqual(G.voieDeLaDemande('pause', [abo({ id: 'sub_FINI00000001', statut: 'canceled', client: CUS_DIRECT })], relies), { voie: 'bot', cible: null })
})

await bloc('executeur : doute ou doublon = rien ; cible relue ; prix relu', () => {
  const pause = demande({ type: 'pause', abonnementId: FORFAIT.id, nbMois: 1 })
  assert.equal(G.decisionExecution(pause, etat({ rattache: false })).motif, 'non_rattache')
  assert.equal(G.decisionExecution(pause, etat({ abonnements: [MENSUEL] })).motif, 'abonnement_pas_au_membre', 'abonnement absent')
  assert.equal(G.decisionExecution(pause, etat({ abonnements: [FORFAIT], clients: [CUS_DIRECT] })).motif, 'abonnement_pas_au_membre', 'client plus au membre')
  assert.deepEqual(G.decisionExecution(pause, etat({ abonnements: [MENSUEL, FORFAIT] })), { agir: false, motif: 'doublon', nbDoublons: 2 })
  assert.equal(G.decisionExecution(pause, etat({ abonnements: [MENSUEL_ARRETE, FORFAIT] })).agir, true, 'cible unique sans arret')
  assert.equal(G.decisionExecution(demande({ type: 'pause', abonnementId: MENSUEL_ARRETE.id, nbMois: 1 }), etat({ abonnements: [MENSUEL_ARRETE, FORFAIT] })).motif, 'plusieurs_abonnements', 'jamais l abonnement deja arrete')
  assert.equal(G.decisionExecution(demande({ type: 'annuler_arret', abonnementId: MENSUEL_ARRETE.id }), etat({ abonnements: [MENSUEL_ARRETE, FORFAIT] })).motif, 'plusieurs_abonnements')
  const montant = demande({ type: 'changement_formule', vers: 'forfait_3_mois', abonnementId: MENSUEL.id, prixCible: 'price_REFERENCE0001' })
  assert.equal(G.decisionExecution(montant, etat()).motif, 'prix_reference_absent')
  assert.equal(G.decisionExecution(montant, etat({ prixReference: { id: 'price_AUTRE00000001', centimes: 30000, texte: '' } })).motif, 'prix_reference_change')
  assert.deepEqual(G.decisionExecution(montant, etat({ prixReference: { id: 'price_REFERENCE0001', centimes: 29700, texte: '' } })), { agir: true, cible: MENSUEL, prixForfait: 'price_REFERENCE0001' })
  assert.equal(G.decisionExecution({ ...montant, source: 'relais' }, etat()).motif, 'demande_tiers')
})

function fakes(o = {}) {
  const journal = []
  const appels = { agir: 0, alerter: 0, transmettre: 0, lireEtat: 0 }
  const deps = {
    dejaFait: async id => journal.some(l => l.resultat === 'fait' && l.details.demande_id === id),
    dejaSignale: async id => journal.some(l => l.resultat === 'refuse' && l.details.demande_id === id),
    lireEtat: async () => { appels.lireEtat++; if (o.panne) throw new Error('panne'); return etat(o.etat ?? {}) },
    agir: async ({ details }) => {
      appels.agir++
      if (o.echec) { journal.push({ resultat: 'echec', regle: 'stripe', details }); return { texte: "Ça n'a pas marché de notre côté, et rien n'a changé sur ton abonnement.", equipe: true, fait: false } }
      journal.push({ resultat: 'fait', regle: 'demande_membre', details, acteur: G.ACTEUR_AGENT_COCKPIT })
      return { texte: "C'est fait. Ta pause de 1 mois est programmée.", equipe: false, fait: true }
    },
    journaliserRefus: async l => { journal.push({ ...l, acteur: G.ACTEUR_AGENT_COCKPIT }) },
    alerter: async () => { appels.alerter++; return 2 },
    transmettre: async () => { appels.transmettre++; return o.transmise ?? true },
  }
  return { deps, journal, appels }
}

await bloc('idempotence : la meme demande traitee deux fois ne fait le geste qu une fois', async () => {
  const f = fakes()
  const d = demande({ type: 'pause', abonnementId: MENSUEL.id, nbMois: 1 })
  const un = await G.traiterDemande(d, f.deps)
  assert.equal(un.fait, true)
  assert.match(un.texte, /^C'est fait/)
  const deux = await G.traiterDemande(d, f.deps)
  assert.equal(f.appels.agir, 1, 'un seul geste')
  assert.equal(deux.rejoue, true)
  assert.ok(!/c'est fait/i.test(deux.texte))
  assert.equal(f.journal.filter(l => l.resultat === 'fait').length, 1)
  assert.equal(f.journal[0].details.voie, 'agent_cockpit')
  assert.equal(f.journal[0].details.demande_id, G.idDemande(d))
  // Une NOUVELLE proposition (autre carte, autre expire) est une autre demande.
  assert.notEqual(G.idDemande(d), G.idDemande({ ...d, action: { ...d.action, expire: '2026-12-06T08:00:00.000Z' } }))
  assert.match(G.idDemande(d), /^[0-9a-f]{24}$/)
})

await bloc('refus : journal refuse, alerte, fil Support, jamais « c est fait »', async () => {
  const f = fakes({ etat: { abonnements: [MENSUEL, FORFAIT] } })
  const r = await G.traiterDemande(demande({ type: 'pause', abonnementId: FORFAIT.id, nbMois: 1 }), f.deps)
  assert.equal(r.fait, false); assert.equal(r.motif, 'doublon')
  assert.equal(f.appels.agir, 0); assert.equal(f.appels.alerter, 1); assert.equal(f.appels.transmettre, 1)
  assert.equal(f.journal.length, 1)
  assert.equal(f.journal[0].resultat, 'refuse'); assert.equal(f.journal[0].regle, 'cockpit_doublon')
  assert.equal(f.journal[0].acteur, 'agent-cockpit:geste-membre')
  assert.equal(f.journal[0].details.etat_stripe.length, 2, 'l etat Stripe lu au moment de la demande')
  assert.equal(r.texte, "Tu as deux abonnements actifs, je passe la main à l'équipe pour régler ça sans que tu paies deux fois.")
  // Tiers : rien n'est lu, rien n'est fait.
  const g = fakes()
  const t = await G.traiterDemande(demande({ type: 'arret', abonnementId: MENSUEL.id }, { auteur: 111 }), g.deps)
  assert.equal(g.appels.lireEtat, 0); assert.equal(g.appels.agir, 0); assert.equal(t.motif, 'demande_tiers')
  assert.equal(g.journal[0].regle, 'cockpit_demande_tiers')
  // Panne de lecture : echec au journal, rien fait.
  const h = fakes({ panne: true })
  const p = await G.traiterDemande(demande({ type: 'arret', abonnementId: MENSUEL.id }), h.deps)
  assert.equal(h.appels.agir, 0); assert.equal(h.journal[0].resultat, 'echec'); assert.equal(p.equipe, true)
  // Le geste existant echoue : alerte, aucun « c'est fait ».
  const e = fakes({ echec: true })
  const x = await G.traiterDemande(demande({ type: 'arret', abonnementId: MENSUEL.id }), e.deps)
  assert.equal(x.fait, false); assert.equal(e.appels.alerter, 1); assert.ok(!/c'est fait/i.test(x.texte))
  // Une demande en echec peut etre refaite (seul un 'fait' bloque le rejeu).
  assert.equal(await e.deps.dejaFait(G.idDemande(demande({ type: 'arret', abonnementId: MENSUEL.id }))), false)
})

await bloc('signalement a la preparation : une alerte par jour et par demande', async () => {
  const f = fakes()
  const d = { ...demande({ type: 'changement_formule', vers: 'forfait_3_mois', abonnementId: MENSUEL.id }, { source: 'demande_membre' }), motif: 'prix_reference_absent' }
  const o = { jour: '2026-12-05', abonnements: [MENSUEL], email: null, membreId: null }
  assert.equal(await G.signalerDemandeImpossible(d, o, f.deps), true)
  assert.equal(await G.signalerDemandeImpossible(d, o, f.deps), true)
  assert.equal(f.appels.alerter, 1); assert.equal(f.appels.transmettre, 1); assert.equal(f.journal.length, 1)
  assert.equal(f.journal[0].regle, 'cockpit_prix_reference_absent'); assert.equal(f.journal[0].details.etape, 'preparation')
  await G.signalerDemandeImpossible(d, { ...o, jour: '2026-12-06' }, f.deps)
  assert.equal(f.appels.alerter, 2, 'le lendemain, une nouvelle alerte')
  assert.equal(G.jourParisDe(Date.parse('2026-12-05T23:30:00Z')), '2026-12-06', 'jour de Paris')
})

await bloc('textes du bot : aucun « c est fait » sans confirmation de l executeur', () => {
  const motifs = Object.keys(G.LIBELLES_MOTIF)
  assert.equal(motifs.length, 9)
  for (const m of motifs) for (const transmise of [true, false]) {
    const t = G.texteRefusAuMembre(m, { transmise, nbDoublons: 2 })
    assert.ok(!/c'est fait|c’est fait|est programmé|est annulé/i.test(t), `${m} ${transmise}`)
    assert.ok(t.length > 20)
  }
  assert.equal(G.texteRefusAuMembre('prix_reference_absent', { transmise: true }), C.texteSensMontantCoupe())
  assert.ok(!/c'est fait/i.test(G.texteDejaTraite()))
  const alerte = G.texteAlerteEquipe({ action: { type: 'changement_formule', vers: 'forfait_3_mois' }, motif: 'prix_reference_absent', telegramId: 7770004437, abonnements: [MENSUEL] })
  assert.match(alerte, /passage du mois au forfait de 3 mois/)
  assert.match(alerte, /Telegram …4437/)
  assert.ok(!alerte.includes('7770004437') && !/cus_|sub_/.test(alerte), 'identifiants masques')
  assert.match(alerte, /Rien n'a été modifié chez Stripe/)
})

await bloc('journal et fil Support : ligne « [système] » signee Agent du Cockpit', () => {
  const d = { voie: 'agent_cockpit', demande_id: 'abc' }
  assert.equal(P.phraseGeste({ geste: 'pause', resultat: 'fait', regle: 'demande_membre', details: { ...d, paye_jusquau: '2027-01-05', reprise_le: '2027-02-05' } }),
    'Agent du Cockpit : Pause programmée, groupe gardé jusqu\'au 5 janvier 2027, reprise le 5 février 2027.')
  assert.equal(P.phraseGeste({ geste: 'changement_formule', resultat: 'refuse', regle: 'cockpit_prix_reference_absent', details: d }),
    'Agent du Cockpit : Changement de formule non programmé (aucun prix 3 mois de référence).')
  // Les libelles du fil = ceux de l'alerte, pour chaque motif.
  for (const [m, libelle] of Object.entries(G.LIBELLES_MOTIF)) {
    assert.equal(P.phraseGeste({ geste: 'arret', resultat: 'refuse', regle: G.regleRefus(m), details: d }), `Agent du Cockpit : Arrêt non programmé (${libelle}).`, m)
  }
  // Sans la voie : les lignes d'avant, a l'identique ; 'echec' ne va pas au fil.
  assert.equal(P.phraseGeste({ geste: 'arret', resultat: 'refuse', regle: 'cockpit_doublon', details: {} }), 'Arrêt non programmé.')
  assert.equal(P.phraseGeste({ geste: 'arret', resultat: 'echec', regle: 'cockpit_panne', details: d }), null)
  const ex = lire('src/lib/cockpit-gestes-membre.ts')
  assert.match(ex, /journaliserGesteLiveClub\(\s*\{ geste, resultat, regle, details \},\s*\{ telegramId: d\.telegramId, membreId, acteur: ACTEUR_AGENT_COCKPIT/)
  assert.match(ex, /alerterEquipeTexte\(texte/)
  const am = lire('src/lib/liveclub/actions-membre.ts')
  assert.match(am, /if \(e\.resultat === 'fait'\) fait = true/)
  assert.match(am, /acteur: o\.acteur, abonnementId: action\.abonnementId, updateId/)
  assert.ok(!am.includes('await journaliserGesteLiveClub(') || am.indexOf('await journaliserGesteLiveClub(') < am.indexOf('async function corpsGesteMembre'), 'le corps du geste journalise par le journal injecte')
  const agent = lire('src/lib/agent-cockpit.ts')
  assert.ok(agent.includes("acteur 'agent-cockpit:geste-membre'"), 'Agent AOK sait lire ces lignes')
})

await bloc('cablage : la voie du clic et la carte du sens montant', () => {
  const am = lire('src/lib/liveclub/actions-membre.ts')
  assert.match(am, /if \(action\.voie === VOIE_AGENT_COCKPIT\) \{/)
  assert.match(am, /const voie = voieDeLaDemande\(type, abonnements, relies\)/)
  assert.match(am, /voie: VOIE_AGENT_COCKPIT, motifVoie: voie\.voie === 'cockpit' \? voie\.motif : 'sens_montant', prixCible: prixRef\.id/)
  assert.match(am, /resume: texteConfirmationChangement\(d, prixRef\?\.texte \?\? null\)/)
  // La voie est decidee AVANT tout geste.
  for (const geste of ["type === 'reprise'", "type === 'changement_formule'", "type === 'pause'", "type === 'arret'"]) {
    assert.ok(am.indexOf('const voie = voieDeLaDemande(') < am.indexOf(`if (${geste})`), geste)
  }
  const conv = lire('src/lib/liveclub/conversations.ts')
  assert.match(conv, /voie\?: 'agent_cockpit'/)
})

console.log(`\n${n} blocs ok`)
