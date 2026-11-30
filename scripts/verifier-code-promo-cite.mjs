// Tests du CODE PROMO CITE par le membre (Brice, 29/11) :
// src/lib/liveclub/code-promo-cite-pur.ts et son cablage.
// - le code doit etre ecrit par le membre (jamais un code devine) ;
// - BARBU17 (coupon reserve au mensuel a 99 EUR) : lien du 99 EUR avec le code
//   dedans pour le mensuel ; pour le forfait, il explique que le code ne vaut que
//   sur le mensuel, demande son choix, et aucun lien avant (Brice, 29/11) ;
// - code inconnu, expire, epuise, reserve a un client, coupon invalide : la meme
//   phrase qu'un code qui ne s'applique pas (pas d'oracle) ;
// - abonnement en cours : pas de second mensuel, deja au forfait, arret prevu,
//   plusieurs abonnements ;
// - le forfait apres le 30/11 23 h 59 ;
// - le cablage (outil, prudence, prompt, politique).
// Aucune base, aucun reseau, aucun appel Stripe ni au modele.
//   node scripts/verifier-code-promo-cite.mjs
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import './resoudre-ts.mjs'

const K = await import('../src/lib/liveclub/code-promo-cite-pur.ts')
const C = await import('../src/lib/liveclub/changement-formule-pur.ts')

let n = 0
const bloc = async (nom, f) => { await f(); n++; console.log(`ok  ${nom}`) }
const lire = chemin => readFileSync(new URL(chemin, import.meta.url), 'utf8')

const MAINTENANT = Date.parse('2026-11-29T12:00:00Z')
const LIEN_99 = 'https://buy.stripe.com/eVqfZg30q0EWd1X0Cubsc05'
const LIEN_139 = 'https://buy.stripe.com/00w6oG44uevMge94SKbsc06'

/** BARBU17 tel que lu le 29/11 : 10 %, forever, produit du mensuel a 99 EUR. */
const promoBarbu = { active: true, expires_at: null, max_redemptions: null, times_redeemed: 0, customer: null }
const couponBarbu = { valid: true, applies_to: { products: ['prod_UcOraPncQlbrW4'] } }
const BARBU = K.lireCodePromo(promoBarbu, couponBarbu)

const decider = (o = {}) => K.decisionCodeCite({
  code: 'BARBU17', offre: 'mensuel',
  textesDuMembre: ['Je viens de résilier mon ancien abonnement et je prendrai un nouveau (barbu17)'],
  codes: [BARBU], abonnements: [], maintenantMs: MAINTENANT,
  ...o,
})

await bloc('normaliserCode : casse, guillemets, ponctuation, forme', () => {
  assert.equal(K.normaliserCode(' barbu17 '), 'BARBU17')
  assert.equal(K.normaliserCode('« Barbu17 »'), 'BARBU17')
  assert.equal(K.normaliserCode('"barbu17".'), 'BARBU17')
  assert.equal(K.normaliserCode('BF-26_X'), 'BF-26_X')
  assert.equal(K.normaliserCode('ab'), null)
  assert.equal(K.normaliserCode('barbu 17'), null)
  assert.equal(K.normaliserCode('https://x.y'), null)
  assert.equal(K.normaliserCode(42), null)
})

await bloc('codeEcritParLeMembre : mot entier, casse libre', () => {
  assert.ok(K.codeEcritParLeMembre('BARBU17', ['je prendrai avec barbu17 stp']))
  assert.ok(K.codeEcritParLeMembre('BARBU17', ['(Barbu17)']))
  assert.ok(!K.codeEcritParLeMembre('BARBU17', ['BARBU170']))
  assert.ok(!K.codeEcritParLeMembre('BARBU17', ['XBARBU17']))
  assert.ok(!K.codeEcritParLeMembre('BARBU17', ['je veux une promo']))
  assert.ok(K.codeEcritParLeMembre('BF-26', ['code bf-26 !']))
  assert.ok(!K.codeEcritParLeMembre('BF-26', ['code bf-260']))
})

await bloc('BARBU17 sur le mensuel, nouveau membre : le lien a 99 EUR avec le code dedans', () => {
  const d = decider()
  assert.equal(d.ok, true)
  assert.equal(d.url, `${LIEN_99}?prefilled_promo_code=BARBU17`)
  assert.ok(d.texte.includes(d.url))
  assert.ok(d.texte.includes('Le code BARBU17 s\'applique'))
  assert.ok(!/10 ?%|coupon|prod_|promo_/i.test(d.texte.replace(d.url, '')), 'aucun detail de coupon ne sort')
})

await bloc('un code valable pour tous les produits : le premier lien (139 EUR, page live-club)', () => {
  const tous = K.lireCodePromo(promoBarbu, { valid: true })
  const d = decider({ code: 'TOUS10', textesDuMembre: ['j ai le code tous10'], codes: [tous] })
  assert.equal(d.ok, true)
  assert.equal(d.url, `${LIEN_139}?prefilled_promo_code=TOUS10`)
})

await bloc('BARBU17 sur le forfait (Brice 29/11) : il explique, demande le choix, AUCUN lien', () => {
  const d = decider({ offre: 'forfait_3_mois' })
  assert.equal(d.ok, false)
  assert.equal(d.motif, 'choix_autre_offre')
  assert.ok(d.texte.includes('fonctionne uniquement sur l\'abonnement au mois'))
  assert.ok(d.texte.includes('1. Le forfait de 3 mois, sans le code (son lien de paiement est valable jusqu\'au lundi 30 novembre à 23 h 59).'))
  assert.ok(d.texte.includes('2. L\'abonnement au mois avec ton code BARBU17.'))
  assert.ok(d.texte.includes('Dis-moi lequel tu choisis'))
  assert.ok(!/https?:\/\//.test(d.texte), 'aucun lien avant son choix')
})

await bloc('apres son choix « le mensuel » : UN lien, le code dedans', () => {
  const d = decider({ offre: 'mensuel' })
  assert.equal(d.ok, true)
  assert.equal((d.texte.match(/https?:\/\//g) ?? []).length, 1)
  assert.ok(d.texte.includes('prefilled_promo_code=BARBU17'))
})

await bloc('le forfait refuse les codes : un code valable partout = le choix, pas de lien', () => {
  const tous = K.lireCodePromo(promoBarbu, { valid: true })
  const d = decider({ offre: 'forfait_3_mois', code: 'TOUS10', textesDuMembre: ['tous10'], codes: [tous] })
  assert.equal(d.motif, 'choix_autre_offre')
  assert.ok(!/https?:\/\//.test(d.texte))
})

await bloc('sur le forfait, un code qui ne vaut nulle part : ne s\'applique pas, le lien du forfait sans code', () => {
  const nulle = K.lireCodePromo(promoBarbu, { valid: true, applies_to: { products: ['prod_autre'] } })
  const d = decider({ offre: 'forfait_3_mois', codes: [nulle] })
  assert.equal(d.motif, 'ne_s_applique_pas')
  assert.ok(d.texte.includes('ne s\'applique pas au forfait de 3 mois'))
  assert.ok(d.texte.includes(C.LIEN_DIRECT_FORFAIT))
  assert.ok(!d.texte.includes('prefilled_promo_code'))
})

await bloc('code inconnu, expire, epuise, reserve, coupon invalide : la meme phrase', () => {
  const phrase = decider({ code: 'NIMPORTE', textesDuMembre: ['nimporte'], codes: [] }).texte
  assert.ok(phrase.includes('ne s\'applique pas à l\'abonnement au mois'))
  const variantes = [
    K.lireCodePromo({ ...promoBarbu, expires_at: MAINTENANT / 1000 - 60 }, couponBarbu),
    K.lireCodePromo({ ...promoBarbu, max_redemptions: 3, times_redeemed: 3 }, couponBarbu),
    K.lireCodePromo({ ...promoBarbu, customer: 'cus_x' }, couponBarbu),
    K.lireCodePromo({ ...promoBarbu, active: false }, couponBarbu),
    K.lireCodePromo(promoBarbu, { ...couponBarbu, valid: false }),
    K.lireCodePromo(promoBarbu, null),
    K.lireCodePromo(promoBarbu, { valid: true, applies_to: { products: ['prod_autre'] } }),
  ]
  for (const c of variantes) {
    const d = decider({ code: 'NIMPORTE', textesDuMembre: ['nimporte'], codes: [c] })
    assert.equal(d.motif, 'ne_s_applique_pas')
    assert.equal(d.texte, phrase)
  }
})

await bloc('code pas ecrit par le membre : rien, meme s\'il existe', () => {
  const d = decider({ textesDuMembre: ['je veux une promo pour le live club'] })
  assert.equal(d.ok, false)
  assert.equal(d.motif, 'code_illisible')
  assert.ok(!d.texte.includes('BARBU17'))
})

await bloc('offre absente : la question', () => {
  const d = decider({ offre: undefined })
  assert.equal(d.motif, 'offre_invalide')
})

await bloc('membre au mois renouvele qui veut un mensuel : pas de second abonnement, l\'equipe', () => {
  const d = decider({ abonnements: [{ formule: 'mensuel', arretPrevu: false, finTexte: '2 décembre 2026' }] })
  assert.equal(d.motif, 'deja_abonne')
  assert.ok(d.texte.includes('au mois'))
  assert.ok(!d.texte.includes('buy.stripe.com'))
})

await bloc('arret programme (fil 7f66eeb0) : le lien, a prendre a partir de la fin de sa periode', () => {
  const d = decider({ abonnements: [{ formule: 'mensuel', arretPrevu: true, finTexte: '30 novembre 2026' }] })
  assert.equal(d.ok, true)
  assert.ok(d.texte.includes('court jusqu\'au 30 novembre 2026'))
  assert.ok(d.texte.includes('prefilled_promo_code=BARBU17'))
})

await bloc('au mois vers le forfait avec un code du mensuel : le choix, pas de lien', () => {
  const d = decider({ offre: 'forfait_3_mois', abonnements: [{ formule: 'mensuel', arretPrevu: false, finTexte: '2 décembre 2026' }] })
  assert.equal(d.motif, 'choix_autre_offre')
  assert.ok(!/https?:\/\//.test(d.texte))
})

await bloc('plusieurs abonnements en cours : l\'equipe', () => {
  const a = { formule: 'mensuel', arretPrevu: false, finTexte: null }
  const d = decider({ abonnements: [a, a] })
  assert.equal(d.motif, 'plusieurs_abonnements')
  assert.equal(d.equipe, true)
})

await bloc('le forfait apres le 30/11 23 h 59 : la page du Live Club', () => {
  const d = decider({ offre: 'forfait_3_mois', maintenantMs: C.FIN_LIEN_DIRECT_FORFAIT_MS })
  assert.equal(d.motif, 'offre_finie')
  assert.ok(d.texte.includes(C.PAGE_LIVE_CLUB))
})

await bloc('lireCodePromo : un coupon sans applies_to vaut pour tous les produits', () => {
  const c = K.lireCodePromo(promoBarbu, { valid: true, applies_to: null })
  assert.equal(c.produits, null)
  assert.ok(K.codeValablePour(c, 'prod_quelconque', MAINTENANT))
})

await bloc('lienAvecCode : encode le code', () => {
  assert.equal(K.lienAvecCode('https://a.b/c', 'A_B-1'), 'https://a.b/c?prefilled_promo_code=A_B-1')
  assert.equal(K.lienAvecCode('https://a.b/c?x=1', 'X1Y'), 'https://a.b/c?x=1&prefilled_promo_code=X1Y')
})

await bloc('cablage : outil, prudence, handler, prompt, politique', () => {
  const agent = lire('../src/lib/liveclub/agent-membre.ts')
  assert.ok(agent.includes('bloc.name === NOM_OUTIL_CODE_CITE)) {'), 'refuse sous prudence')
  assert.ok(agent.includes('await lienAvecCodeCite(telegramId, bloc.input, { textesDuMembre })'))
  const prompt = lire('../src/lib/liveclub/prompt-membre.ts')
  assert.ok(prompt.includes('name: NOM_OUTIL_CODE_CITE'))
  assert.ok(prompt.includes('« l\'offre exclusive »'))
  assert.ok(prompt.includes('même si un arrêt est déjà programmé'))
  const pol = lire('../src/lib/politique-information.ts')
  assert.ok(pol.includes('lien_avec_code_cite'))
  const lecture = lire('../src/lib/liveclub/code-promo-cite.ts')
  assert.ok(!/stripePost|stripeDelete|method: 'POST'/.test(lecture), 'lecture seule')
})

console.log(`\n${n} blocs ok`)
