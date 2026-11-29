// LE CODE PROMO CITE PAR LE MEMBRE (Brice, 29/11/2026, relaye par Yume, cas du
// fil 7f66eeb0). Module PUR : aucune base, aucun reseau.
// scripts/verifier-code-promo-cite.mjs le teste avec Node seul.
//
// La regle de Brice : « Si un membre demande explicitement à avoir une promo
// et qu'il cite la promo, parce que c'est pas au bot de lui donner l'existence
// d'un code promo, mais s'il cite la promo [...] le bot doit lui donner le lien
// de paiement avec le code promo déjà intégré dedans. »
// 1. Le code vient du MEMBRE : le serveur verifie qu'il est ecrit dans ses
//    propres messages (jamais un code que le modele aurait trouve ou devine).
// 2. Le serveur lit ce code chez Stripe (compte de Melanie, lecture seule) et
//    regarde s'il vaut pour l'offre demandee : actif, pas expire, pas epuise,
//    pas reserve a un client, et son coupon vaut pour le produit d'un lien de
//    paiement de l'offre qui accepte les codes (allow_promotion_codes).
// 3. Il vaut : le lien de paiement avec ?prefilled_promo_code=CODE, le code
//    deja dedans. Il ne vaut pas, ou n'existe pas : la MEME phrase (« il ne
//    s'applique pas à ... »), sans dire s'il existe.
// 4. Son abonnement en cours : un code ne change jamais un abonnement deja en
//    place. Au mois et renouvele : pas de second mensuel (l'equipe). Arret
//    prevu : le lien, a prendre a partir de la fin de sa periode. Au mois vers
//    le forfait : le lien, le passage de 8 h arrete le mensuel et reporte les
//    jours (mel_forfait_arrete_mensuel.py, meme email).
// Aucun nom de coupon, aucun identifiant Stripe, aucun autre code ne sort d'ici.

import { FIN_LIEN_DIRECT_FORFAIT_MS, LIEN_DIRECT_FORFAIT, PAGE_LIVE_CLUB } from './changement-formule-pur'

export const NOM_OUTIL_CODE_CITE = 'lien_avec_code_cite'

export type OffreCode = 'mensuel' | 'forfait_3_mois'

export type LienOffre = {
  url: string
  /** Le produit Stripe du prix du lien (compte de Melanie). */
  produit: string
  /** allow_promotion_codes du lien : sans lui, Stripe ignore prefilled_promo_code. */
  codes: boolean
  /** Le lien ne se donne plus a partir de cette date (ms), s'il y en a une. */
  jusquaMs?: number
}

/**
 * Les liens de paiement que le bot peut donner avec un code, par offre, dans
 * l'ordre de preference. Lus le 29/11 sur le compte de Melanie (GET
 * /v1/payment_links et line_items) :
 * - le mensuel de la page live-club (139 EUR, prod_UynMpOvBtGTsIw, codes acceptes) ;
 * - le mensuel a 99 EUR (prod_UcOraPncQlbrW4, codes acceptes), le lien le plus
 *   utilise (derniere vente le 25/11), celui ou vaut BARBU17 ;
 * - le forfait de 3 mois a 239 EUR (prod_VfbswkhJcjWbpS) : codes REFUSES par
 *   le lien, donc aucun code ne s'y applique tant que Melanie ne l'ouvre pas.
 * Changer un lien ici, c'est le relire chez Stripe d'abord.
 */
export const LIENS_AVEC_CODE: Readonly<Record<OffreCode, readonly LienOffre[]>> = {
  mensuel: [
    { url: 'https://buy.stripe.com/00w6oG44uevMge94SKbsc06', produit: 'prod_UynMpOvBtGTsIw', codes: true },
    { url: 'https://buy.stripe.com/eVqfZg30q0EWd1X0Cubsc05', produit: 'prod_UcOraPncQlbrW4', codes: true },
  ],
  forfait_3_mois: [
    { url: LIEN_DIRECT_FORFAIT, produit: 'prod_VfbswkhJcjWbpS', codes: false, jusquaMs: FIN_LIEN_DIRECT_FORFAIT_MS },
  ],
}

const NOM_OFFRE: Readonly<Record<OffreCode, string>> = { mensuel: "à l'abonnement au mois", forfait_3_mois: 'au forfait de 3 mois' }
const NOM_OFFRE_SEUL: Readonly<Record<OffreCode, string>> = { mensuel: "sur l'abonnement au mois", forfait_3_mois: 'sur le forfait de 3 mois' }
const EQUIPE = "Si tu veux, je préviens l'équipe : elle te répond ici."

export function offreValide(x: unknown): x is OffreCode {
  return x === 'mensuel' || x === 'forfait_3_mois'
}

/** Le code tel que Stripe le range (majuscules), ou null s'il n'a pas la forme d'un code. */
export function normaliserCode(x: unknown): string | null {
  if (typeof x !== 'string') return null
  const c = x.trim().replace(/^["'«»\s]+|["'«»\s.,;:!?)]+$/g, '').toUpperCase()
  return /^[A-Z0-9][A-Z0-9_-]{2,39}$/.test(c) ? c : null
}

/** Le code est-il ecrit, tel quel (casse libre), dans un message du membre ? */
export function codeEcritParLeMembre(code: string, textesDuMembre: readonly string[]): boolean {
  const echappe = code.replace(/[-_]/g, m => `\\${m}`)
  const re = new RegExp(`(^|[^A-Za-z0-9_-])${echappe}(?![A-Za-z0-9_-])`, 'i')
  return textesDuMembre.some(t => typeof t === 'string' && re.test(t))
}

/** Un code promotionnel lu chez Stripe, reduit a ce que la regle regarde. */
export type CodeLu = {
  actif: boolean
  expireSec: number | null
  max: number | null
  utilise: number
  reserveAUnClient: boolean
  couponValide: boolean
  /** Produits du coupon (applies_to.products) ; null = tous les produits. */
  produits: string[] | null
}

/**
 * Un promotion_code de Stripe et son coupon (objets bruts) -> CodeLu. Le
 * coupon vit sous promotion_code.coupon (anciennes versions de l'API) ou se lit
 * a part (promotion.coupon, un id) : l'appelant le passe deja lu.
 */
export function lireCodePromo(promo: Record<string, unknown>, coupon: Record<string, unknown> | null): CodeLu {
  const num = (v: unknown): number | null => (typeof v === 'number' && Number.isFinite(v) ? v : null)
  const produits = (coupon?.applies_to as { products?: unknown } | null | undefined)?.products
  return {
    actif: promo.active === true,
    expireSec: num(promo.expires_at),
    max: num(promo.max_redemptions),
    utilise: num(promo.times_redeemed) ?? 0,
    reserveAUnClient: Boolean(promo.customer),
    couponValide: coupon?.valid === true,
    produits: Array.isArray(produits) ? produits.filter((p): p is string => typeof p === 'string') : null,
  }
}

/** Le code vaut-il pour ce produit, maintenant ? */
export function codeValablePour(c: CodeLu, produit: string, maintenantMs: number): boolean {
  if (!c.actif || !c.couponValide || c.reserveAUnClient) return false
  if (c.expireSec !== null && c.expireSec * 1000 <= maintenantMs) return false
  if (c.max !== null && c.utilise >= c.max) return false
  return c.produits === null || c.produits.includes(produit)
}

export function lienAvecCode(url: string, code: string): string {
  return `${url}${url.includes('?') ? '&' : '?'}prefilled_promo_code=${encodeURIComponent(code)}`
}

/** Son abonnement Live Club en cours (statut actif ou en essai), s'il en a un. */
export type AbonnementEnCours = {
  formule: 'mensuel' | 'forfait_3_mois' | 'autre'
  arretPrevu: boolean
  /** Fin de la periode payee, deja ecrite en francais (« 30 novembre 2026 »), ou null. */
  finTexte: string | null
}

export type MotifCodeCite =
  | 'code_illisible' | 'offre_invalide' | 'ne_s_applique_pas' | 'offre_finie' | 'choix_autre_offre'
  | 'plusieurs_abonnements' | 'deja_abonne' | 'deja_dans_la_formule'

export type DecisionCodeCite =
  | { ok: true; offre: OffreCode; code: string; url: string; texte: string }
  | { ok: false; motif: MotifCodeCite; texte: string; equipe?: true }

/**
 * La regle. `codes` : les codes actifs lus chez Stripe sous ce nom (vide = rien
 * trouve, et la meme phrase qu'un code qui ne vaut pas). `abonnements` : ses
 * abonnements Live Club en cours.
 */
export function decisionCodeCite(e: {
  code: unknown
  offre: unknown
  textesDuMembre: readonly string[]
  codes: readonly CodeLu[]
  abonnements: readonly AbonnementEnCours[]
  maintenantMs: number
}): DecisionCodeCite {
  const code = normaliserCode(e.code)
  if (!code || !codeEcritParLeMembre(code, e.textesDuMembre)) {
    return { ok: false, motif: 'code_illisible', texte: "Je ne lis pas de code dans ton message : écris-le-moi tel que tu l'as, et je regarde s'il s'applique." }
  }
  if (!offreValide(e.offre)) {
    return { ok: false, motif: 'offre_invalide', texte: `Tu veux utiliser le code ${code} pour quelle offre : l'abonnement au mois, ou le forfait de 3 mois ?` }
  }
  const offre = e.offre
  const liens = LIENS_AVEC_CODE[offre].filter(l => l.jusquaMs === undefined || e.maintenantMs < l.jusquaMs)
  if (!liens.length) {
    return { ok: false, motif: 'offre_finie', texte: `Le paiement direct du forfait de 3 mois n'est plus ouvert. Regarde la page du Live Club :\n${PAGE_LIVE_CLUB}\n\n${EQUIPE}` }
  }
  const lien = liens.find(l => l.codes && e.codes.some(c => codeValablePour(c, l.produit, e.maintenantMs)))
  if (!lien) {
    // (Brice, 29/11, fil 7f66eeb0) Le code vaut pour l'AUTRE offre : on explique,
    // on lui demande son choix, et aucun lien dans ce message. Le lien part
    // apres son choix, un seul (deux liens d'un coup = confusion et mauvais clic).
    const autre: OffreCode = offre === 'mensuel' ? 'forfait_3_mois' : 'mensuel'
    const liensAutre = LIENS_AVEC_CODE[autre].filter(l => l.jusquaMs === undefined || e.maintenantMs < l.jusquaMs)
    if (liensAutre.some(l => l.codes && e.codes.some(c => codeValablePour(c, l.produit, e.maintenantMs)))) {
      const forfait = offre === 'forfait_3_mois'
        ? "Le forfait de 3 mois, sans le code (son lien de paiement est valable jusqu'au lundi 30 novembre à 23 h 59)."
        : 'Le forfait de 3 mois avec ton code ' + code + '.'
      const mois = offre === 'mensuel' ? "L'abonnement au mois, sans le code." : `L'abonnement au mois avec ton code ${code}.`
      return {
        ok: false, motif: 'choix_autre_offre',
        texte: `Ton code ${code} fonctionne uniquement ${NOM_OFFRE_SEUL[autre]}. Tu as donc deux possibilités :\n1. ${forfait}\n2. ${mois}\nDis-moi lequel tu choisis et je t'envoie le lien de paiement.`,
      }
    }
    const sans = offre === 'forfait_3_mois'
      ? `\n\nLe forfait de 3 mois se prend sans code, avec ce lien :\n${liens[0].url}`
      : ''
    return { ok: false, motif: 'ne_s_applique_pas', texte: `Le code ${code} ne s'applique pas ${NOM_OFFRE[offre]}, donc je ne peux pas te faire de lien avec.${sans}` }
  }

  const enCours = e.abonnements
  if (enCours.length > 1) {
    return { ok: false, motif: 'plusieurs_abonnements', equipe: true, texte: "Tu as plusieurs abonnements Live Club en cours. Pour ne pas se tromper, c'est l'équipe qui s'en occupe : elle te répond ici." }
  }
  const a = enCours[0]
  let apres = ''
  if (a && !a.arretPrevu) {
    if (offre === 'forfait_3_mois' && a.formule === 'forfait_3_mois') {
      return { ok: false, motif: 'deja_dans_la_formule', texte: `Tu es déjà au forfait de 3 mois : un code ne change pas un abonnement déjà en place. ${EQUIPE}` }
    }
    if (offre === 'mensuel') {
      const quoi = a.formule === 'forfait_3_mois' ? 'au forfait de 3 mois' : 'au mois'
      return { ok: false, motif: 'deja_abonne', texte: `Tu as déjà un abonnement ${quoi} en cours : un code ne change pas un abonnement déjà en place. ${EQUIPE}` }
    }
  }
  if (offre === 'forfait_3_mois' && a && a.formule !== 'forfait_3_mois') {
    apres = "\n\nTu ne paies pas deux fois : ton mensuel s'arrête tout seul à la fin du mois déjà payé, et les jours restants s'ajoutent à ton forfait, si tu paies avec le même email que ton abonnement. Avec une autre adresse, dis-le-moi, je passe la main à l'équipe."
  } else if (a && a.arretPrevu && a.finTexte) {
    apres = `\n\nTon abonnement actuel court jusqu'au ${a.finTexte} : prends ce lien à partir de cette date, pour ne pas payer deux fois.`
  }
  const url = lienAvecCode(lien.url, code)
  const valable = offre === 'forfait_3_mois' ? ", valable jusqu'au lundi 30 novembre à 23 h 59" : ''
  return {
    ok: true, offre, code, url,
    texte: `Le code ${code} s'applique ${NOM_OFFRE[offre]}. Voici ton lien de paiement${valable}, le code est déjà dedans :\n${url}${apres}`,
  }
}
