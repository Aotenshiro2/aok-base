// Les abonnements de Pilotage cote serveur (brief E1, 30/10/2026) : la session
// Stripe Embedded Checkout, le droit pose ou retire par email, le portail
// client. Les regles pures sont dans pilotage-paliers.ts.
//
// Meme compte Stripe (Ao Knowledge, Brice) et memes cles que la vente des
// modules de l'academie (academie/achat.ts) :
//   STRIPE_CHECKOUT_KEY_AOKNOWLEDGE      cle restreinte : Checkout Sessions en
//                                        ecriture, Subscriptions, Customers,
//                                        Invoices et Prices en lecture, Customer
//                                        portal en ecriture, Charges en
//                                        ecriture (libelle du paiement pour le
//                                        cockpit, facultatif) ;
//   STRIPE_PUBLISHABLE_KEY_AOKNOWLEDGE   cle publique rendue a la page ;
//   STRIPE_WEBHOOK_SECRET_PILOTAGE       secret du webhook /api/pilotage/achat/webhook ;
//   PILOTAGE_ACHAT_PUBLIC=1              ouvre la vente a tous (sinon : essai d'un compte admin seulement) ;
//   PILOTAGE_PORTAIL_LIEN                (facultatif) lien de connexion du portail client Stripe,
//                                        rendu quand la session du portail ne se cree pas.
//
// Le droit : une ligne academie_acces par abonnement (reference = sub_...,
// fin = fin de la periode payee + 3 jours, cote brice), mise a jour a chaque
// evenement en relisant l'abonnement chez Stripe (jamais l'evenement seul).

import { prisma } from '@/lib/db'
import { appeler, appelerAvecRemise, cleAchat, ErreurStripe } from '@/lib/academie/achat'
import type { RemiseCheckout } from '@/lib/code-promo-pur'
import { messageErreur, relationAbsente } from '@/lib/liveclub/pur'
import { oublierDroitsDuCompte } from '@/lib/trouver-cours'
import {
  CATALOGUE_ABONNEMENTS, SITE_PILOTAGE, SLUGS_ABONNEMENTS, chargeDesPaiements, corpsSessionAbonnement, estSlugAbonnement, estSlugMax, lireAbonnement, produitAbonnementDe,
  type ProduitAbonnement, type SlugAbonnement, type SlugOffrePilotage,
} from '@/lib/pilotage-paliers'
import {
  SQL_ABONNEMENTS_DU_MEMBRE, SQL_FERMER_ABONNEMENT, SQL_POSER_ABONNEMENT, SQL_POSER_CADEAUX, SQL_PRIX, SQL_RETIRER_ABONNEMENT,
} from '@/lib/pilotage-requetes'
import { estMarqueSoutien } from '@/lib/soutien-pur'
import { montantPayeEur } from '@/lib/max-pur'

export const ventePubliquePilotage = () => process.env.PILOTAGE_ACHAT_PUBLIC?.trim() === '1'
export const secretWebhookPilotage = () => process.env.STRIPE_WEBHOOK_SECRET_PILOTAGE?.trim() || null
/**
 * La cle restreinte de Pilotage (Brice, 29/10 : « un produit, une cle »), creee
 * pour les abonnements : Checkout Sessions, Subscriptions, Customers, Invoices,
 * Customer portal, Charges. Sans elle, repli sur la cle de l'academie.
 */
export const clePilotage = (): string | null => process.env.STRIPE_PILOTAGE_KEY_AOKNOWLEDGE?.trim() || cleAchat()

// ---------------------------------------------------------------------------
// Les offres et la session
// ---------------------------------------------------------------------------

/** Les prix Stripe connus en base, par slug. */
export async function prixDesOffres(): Promise<Map<SlugAbonnement, string>> {
  const lignes = await prisma.$queryRawUnsafe<{ slug: string; stripe_price_id: string | null }[]>(SQL_PRIX, [...SLUGS_ABONNEMENTS])
  const m = new Map<SlugAbonnement, string>()
  for (const l of lignes) if (estSlugAbonnement(l.slug) && l.stripe_price_id) m.set(l.slug, l.stripe_price_id)
  return m
}

export async function creerSessionAbonnement(cle: string, p: {
  slug: SlugOffrePilotage; prix: string; retourUrl: string; userId: string | null; email: string | null; essai: boolean; soutien?: boolean
  remise?: RemiseCheckout
}): Promise<{ id: string; clientSecret: string; remise: RemiseCheckout }> {
  // (27/11/2026, BF26) Stripe refuse le code applique : une seconde session avec le champ seul (appelerAvecRemise).
  const s = await appelerAvecRemise(cle, p.remise ?? null, r => corpsSessionAbonnement({ ...p, remise: r }), 'pilotage/achat')
  if (typeof s.corps.id !== 'string' || typeof s.corps.client_secret !== 'string') throw new ErreurStripe(502, 'reponse', false)
  return { id: s.corps.id, clientSecret: s.corps.client_secret, remise: s.remise }
}

export async function lireSessionCheckout(cle: string, id: string): Promise<Record<string, unknown>> {
  return appeler(cle, `/v1/checkout/sessions/${encodeURIComponent(id)}`)
}

// ---------------------------------------------------------------------------
// Le droit : relire l'abonnement chez Stripe, puis poser, fermer ou retirer
// ---------------------------------------------------------------------------

export type Synchro =
  | {
    ok: true; etat: 'ouvert'; slug: SlugAbonnement; cree: boolean; userId: string | null; email: string | null; essai: boolean; fin: Date
    /** L'abonnement relu porte soutien=1 (11/11/2026) : le mail d'achat devient le remerciement. */
    soutien: boolean
  }
  | { ok: true; etat: 'ferme' | 'retire'; slug: SlugAbonnement }
  | { ok: false; raison: 'pas_pilotage' | 'incomplet' | 'offre_inconnue' }

/** La charge de la facture (invoice_payments), ou null. Sans la permission Invoices, null. */
async function chargeDeFacture(cle: string, facture: string): Promise<string | null> {
  try {
    const l = await appeler(cle, `/v1/invoice_payments?invoice=${encodeURIComponent(facture)}&limit=5&expand[]=data.payment.payment_intent`)
    return chargeDesPaiements(l.data)
  } catch (err) {
    console.warn(`[pilotage/achat] charge de la facture illisible : ${err instanceof ErreurStripe ? err.message : messageErreur(err)}`)
    return null
  }
}

/** Le montant paye de la facture (amount_paid), en euros ; null si illisible (le prix du catalogue sert alors). */
async function montantDeFacture(cle: string, facture: string): Promise<number | null> {
  try {
    return montantPayeEur(await appeler(cle, `/v1/invoices/${encodeURIComponent(facture)}`))
  } catch (err) {
    console.warn(`[pilotage/achat] montant de la facture illisible, prix du catalogue : ${err instanceof ErreurStripe ? err.message : messageErreur(err)}`)
    return null
  }
}

/**
 * Le libelle du paiement : une charge d'abonnement arrive chez Stripe avec
 * « Subscription creation », que la collecte du cockpit ne sait pas classer.
 * On y ecrit « Pilotage Premium : ... » (MOTIFS_OFFRES de
 * push_membres_supabase.py). Sans la permission Charges en ecriture : un
 * avertissement, le droit est pose quand meme.
 */
async function nommerPaiement(cle: string, charge: string, slug: SlugAbonnement): Promise<void> {
  if (!charge.startsWith('ch_')) return
  try {
    await appeler(cle, `/v1/charges/${encodeURIComponent(charge)}`, new URLSearchParams({ description: CATALOGUE_ABONNEMENTS[slug].libellePaiement }))
  } catch (err) {
    console.warn(`[pilotage/achat] libelle du paiement non pose : ${err instanceof ErreurStripe ? err.message : messageErreur(err)}`)
  }
}

/**
 * (03/12/2026, Noel) Les offres offertes avec cet abonnement (academie_offres_cadeaux :
 * le Duo annuel achete du 20/12 au 24/12/2026 ouvre la Rediffusion des Lives) : la
 * fenetre est comparee au DEBUT de l'abonnement chez Stripe. Idempotent (une ligne
 * par abonnement et par offre offerte). Table absente (migration pas appliquee) :
 * rien, un avertissement. Autre erreur : elle remonte (le webhook rend 500, Stripe rejoue).
 */
export async function poserCadeaux(p: {
  userId: string | null; email: string | null; slug: SlugAbonnement; abonnementId: string; debutLe: Date | null
}): Promise<number> {
  if (!p.debutLe) return 0
  let crees = 0
  try {
    const l = (await prisma.$queryRawUnsafe<{ cadeaux: number; crees: number }[]>(
      SQL_POSER_CADEAUX, p.userId, p.email, p.slug, p.abonnementId, p.debutLe,
    ))[0]
    crees = l?.crees ?? 0
  } catch (err) {
    if (!relationAbsente(err)) throw err
    console.warn('[pilotage/achat] academie_offres_cadeaux absente : aucune offre offerte posee')
    return 0
  }
  if (crees > 0) {
    if (p.userId) oublierDroitsDuCompte(p.userId)
    console.info(`[pilotage/achat] ${crees} offre(s) offerte(s) avec ${p.slug}`)
  }
  return crees
}

/**
 * Relit l'abonnement chez Stripe et ecrit le droit. `extra` : ce que la
 * session Checkout sait (compte, email du paiement, case de retractation).
 * Idempotent : la confirmation de la page et le webhook ecrivent la meme ligne.
 */
export async function synchroniserAbonnement(cle: string, abonnementId: string, extra: {
  userId?: string | null; email?: string | null; essai?: boolean; renonciationLe?: Date | null
} = {}): Promise<Synchro> {
  const [brut, prix] = await Promise.all([
    appeler(cle, `/v1/subscriptions/${encodeURIComponent(abonnementId)}?expand[]=customer`),
    prixDesOffres(),
  ])
  const parPrix = new Map([...prix].map(([slug, p]) => [p, slug]))
  const ab = lireAbonnement(brut, p => parPrix.get(p) ?? null)
  if (!ab || !ab.offre) return { ok: false, raison: 'pas_pilotage' }

  if (ab.statut === 'canceled' || ab.statut === 'incomplete_expired') {
    await prisma.$queryRawUnsafe(SQL_RETIRER_ABONNEMENT, ab.id)
    return { ok: true, etat: 'retire', slug: ab.offre }
  }
  if (!ab.actif || !ab.fin) {
    await prisma.$executeRawUnsafe(SQL_FERMER_ABONNEMENT, ab.id)
    return { ok: true, etat: 'ferme', slug: ab.offre }
  }

  const userId = extra.userId ?? ab.userId
  const email = extra.email ?? ab.clientEmail
  if (!userId && !email) return { ok: false, raison: 'incomplet' }
  const essai = extra.essai ?? ab.essai
  const charge = ab.facture ? await chargeDeFacture(cle, ab.facture) : null
  // (27/11/2026) Le Max porte le montant REELLEMENT paye (facture la plus recente : -50 % ou -25 % la
  // premiere periode, puis le prix plein). Pilotage et Duo gardent le prix du catalogue (BF26, Academie).
  const montant = estSlugMax(ab.offre) && ab.facture
    ? (await montantDeFacture(cle, ab.facture)) ?? CATALOGUE_ABONNEMENTS[ab.offre].centimes / 100
    : CATALOGUE_ABONNEMENTS[ab.offre].centimes / 100
  const l = (await prisma.$queryRawUnsafe<{ offre_connue: number; cree: number; ecrit: number }[]>(
    SQL_POSER_ABONNEMENT,
    userId, email, ab.offre, ab.id, montant, ab.fin, extra.renonciationLe ?? null,
    essai ? 'Abonnement test (?achat=essai), avant ouverture publique' : null,
    charge ? `stripe:${charge}` : null,
  ))[0]
  if (!l || l.offre_connue === 0) return { ok: false, raison: 'offre_inconnue' }
  await poserCadeaux({ userId, email, slug: ab.offre, abonnementId: ab.id, debutLe: ab.debutLe })
  if (charge) await nommerPaiement(cle, charge, ab.offre)
  return { ok: true, etat: 'ouvert', slug: ab.offre, cree: l.cree > 0, userId, email, essai, fin: ab.fin, soutien: estMarqueSoutien(brut.metadata) }
}

// ---------------------------------------------------------------------------
// Le membre : ses abonnements, le portail
// ---------------------------------------------------------------------------

export type AbonnementActif = { slug: SlugAbonnement; produit: ProduitAbonnement; reference: string | null }

/** Les abonnements Pilotage actifs du compte (par uuid ou email verifie). */
export async function abonnementsDuMembre(userId: string, emails: string[]): Promise<AbonnementActif[]> {
  const lignes = await prisma.$queryRawUnsafe<{ slug: string; reference: string | null }[]>(
    SQL_ABONNEMENTS_DU_MEMBRE, userId, emails, [...SLUGS_ABONNEMENTS],
  )
  return lignes.flatMap(l => (estSlugAbonnement(l.slug) ? [{ slug: l.slug, produit: produitAbonnementDe(l.slug), reference: l.reference }] : []))
}

/**
 * L'URL du portail client Stripe pour l'abonnement (gerer, changer, arreter),
 * de retour sur /offres. Session creee a la demande (URL de courte duree) ;
 * si elle ne se cree pas, PILOTAGE_PORTAIL_LIEN (lien de connexion du portail
 * configure chez Stripe), sinon null.
 */
export async function portailDe(cle: string | null, reference: string | null): Promise<string | null> {
  return (await abonnementVu(cle, reference)).portail
}

/** Le lien de connexion du portail (PILOTAGE_PORTAIL_LIEN), quand la session ne se cree pas. */
export function portailSecours(): string | null {
  const lien = process.env.PILOTAGE_PORTAIL_LIEN?.trim()
  return lien && /^https:\/\/billing\.stripe\.com\//.test(lien) ? lien : null
}

/** Une session du portail client Stripe pour ce client (Customer portal en ecriture), sinon le secours. */
export async function portailDuClient(cle: string | null, client: string | null, retour: string): Promise<string | null> {
  const secours = portailSecours()
  if (!cle || !client?.startsWith('cus_')) return secours
  try {
    const s = await appeler(cle, '/v1/billing_portal/sessions', new URLSearchParams({ customer: client, return_url: retour, locale: 'fr' }))
    return typeof s.url === 'string' ? s.url : secours
  } catch (err) {
    console.warn(`[soutien] portail indisponible : ${err instanceof ErreurStripe ? err.message : messageErreur(err)}`)
    return secours
  }
}

/**
 * L'abonnement relu chez Stripe (une lecture, deja faite pour le portail) :
 * le portail, et la marque soutien (11/11/2026, soutien-pur.ts). Stripe
 * illisible : le secours du portail, soutien inconnu (false).
 */
export async function abonnementVu(cle: string | null, reference: string | null): Promise<{ portail: string | null; soutien: boolean }> {
  const secours = portailSecours()
  if (!cle || !reference?.startsWith('sub_')) return { portail: secours, soutien: false }
  let soutien = false
  try {
    const ab = await appeler(cle, `/v1/subscriptions/${encodeURIComponent(reference)}`)
    soutien = estMarqueSoutien(ab.metadata)
    const client = typeof ab.customer === 'string' ? ab.customer : null
    if (!client) return { portail: secours, soutien }
    const s = await appeler(cle, '/v1/billing_portal/sessions', new URLSearchParams({ customer: client, return_url: `${SITE_PILOTAGE}/offres`, locale: 'fr' }))
    return { portail: typeof s.url === 'string' ? s.url : secours, soutien }
  } catch (err) {
    console.warn(`[pilotage/niveau] portail indisponible : ${err instanceof ErreurStripe ? err.message : messageErreur(err)}`)
    return { portail: secours, soutien }
  }
}

/**
 * Pilotage soutenu (badge « Soutien », /moi) : un abonnement Pilotage actif du
 * compte marque soutien=1 chez Stripe. Sans abonnement en base : false, sans
 * appel a Stripe. Stripe illisible : null (inconnu).
 */
export async function soutientPilotage(userId: string, emails: string[]): Promise<boolean | null> {
  const abonnements = (await abonnementsDuMembre(userId, emails)).filter(a => a.reference?.startsWith('sub_'))
  if (!abonnements.length) return false
  const cle = clePilotage()
  if (!cle) return null
  let illisible = false
  for (const a of abonnements.slice(0, 3)) {
    try {
      const ab = await appeler(cle, `/v1/subscriptions/${encodeURIComponent(a.reference as string)}`)
      if (estMarqueSoutien(ab.metadata)) return true
    } catch (err) {
      illisible = true
      console.warn(`[soutien] abonnement Pilotage illisible : ${err instanceof ErreurStripe ? err.message : messageErreur(err)}`)
    }
  }
  return illisible ? null : false
}
