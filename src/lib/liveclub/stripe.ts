// Stripe pour le Live Club (compte melanie, 29/09). Lecture EN DIRECT : le
// droit d'entrer dans le groupe se decide sur ce que Stripe dit maintenant,
// pas sur la derniere collecte du cockpit.
//
// Toutes les fonctions JETTENT sur une panne (cle absente, reseau, Stripe qui
// refuse) : c'est a l'appelant d'en faire un 'inconnu', jamais un 'non'.
// latest_invoice est toujours expand (derniereFacture). La pause, elle, se date par
// les metadonnees posees avec elle (voir metadonneesPause dans pur.ts).
//
// Les produits Live Club sont lus en base depuis le 13/10 (produitsLiveClub,
// produits.ts : les deux produits de base plus ceux inscrits par l'agent).

import { stripeDelete, stripeGet, stripePost } from '@/lib/stripe-actions'
import { cleStripeLecture, cleStripeEcriture, estProduitLiveClub } from './config'
import { lireProduitsLiveClub, produitsLiveClub } from './produits'
import {
  type AbonnementResume, resumerAbonnement, preparerPoseDePause, metadonneesAdoption,
  effacementMetadonneesPause, nbMoisPauseValide, statutDonneDroit, normaliserEmail, requeteRechercheEmail,
  enRetardDePaiement, etatImpaye, lireImpaye, premierEchecFacture, lireEtatFormule, type VersFormule,
  forfaitAbonnement, type ForfaitJeton,
} from './pur'
import {
  corpsCalendrierChangement, decisionAnnulationChangement, decisionChangement, effacementMetadonneesChangement,
  metadonneesChangement, phaseCouranteConforme, refusPendantChangement,
} from './changement-formule-pur'
import { lireCodePromo, type CodeLu } from './code-promo-cite-pur'
import { impayePendantPause, type IssueReprise } from './reprise-pause-pur'

export type { AbonnementResume }

const ID_FACTURE = /^in_[A-Za-z0-9]+$/

/**
 * Impayes (Brice, 30/09) : un abonnement past_due ou unpaid recoit ses
 * factures ouvertes (impaye, lireImpaye dans pur.ts), qui datent le premier
 * echec et donnent ce qui reste a regler. Les autres passent tels quels.
 * Jette si les factures ne se lisent pas : sans elles, on ne sait pas si le
 * droit tient encore (l'appelant en fait un 'inconnu').
 */
async function completerImpaye(cle: string, a: AbonnementResume): Promise<AbonnementResume> {
  if (!enRetardDePaiement(a.statut) || !a.id) return a
  const q = new URLSearchParams({ subscription: a.id, status: 'open', limit: '20' })
  const liste = await stripeGet(cle, `/v1/invoices?${q}`)
  return { ...a, impaye: lireImpaye((liste.data as unknown[] | undefined) ?? []) }
}

function cleLecture(): string {
  const cle = cleStripeLecture()
  if (!cle) throw new Error('STRIPE_READ_KEY_MELANIE et STRIPE_AGENT_KEY_MELANIE absentes du projet journal.')
  return cle
}

function cleEcriture(): string {
  const cle = cleStripeEcriture()
  if (!cle) throw new Error('STRIPE_AGENT_KEY_MELANIE absente du projet journal : pause et arret impossibles.')
  return cle
}

function introuvable(err: unknown): boolean {
  return /No such (subscription|checkout\.session|customer)/i.test(err instanceof Error ? err.message : String(err))
}

const ID_ABONNEMENT = /^sub_[A-Za-z0-9]{8,}$/
const ID_CLIENT = /^cus_[A-Za-z0-9]{8,}$/

/**
 * Les abonnements Live Club d'un client Stripe (tous statuts), ceux en
 * retard de paiement avec leurs factures ouvertes (completerImpaye). Jette si
 * une de ces lectures echoue.
 */
export async function abonnementsLiveClubDuClient(clientStripe: string): Promise<AbonnementResume[]> {
  if (!ID_CLIENT.test(clientStripe)) throw new Error('client Stripe invalide (cus_...).')
  const cle = cleLecture()
  const q = new URLSearchParams({ customer: clientStripe, status: 'all', limit: '100' })
  q.append('expand[]', 'data.latest_invoice')
  const liste = await stripeGet(cle, `/v1/subscriptions?${q}`)
  const data = (liste.data as Record<string, unknown>[] | undefined) ?? []
  const produits = await produitsLiveClub()
  const resumes = data
    .map(s => resumerAbonnement(s, produits))
    .filter((a): a is AbonnementResume => a !== null)
  const complets: AbonnementResume[] = []
  for (const a of resumes) complets.push(await completerImpaye(cle, a))
  return complets
}

type ClientBrut = { id?: string; email?: string | null }

/**
 * Les clients Stripe (cus_...) qui portent cet email, SANS tenir compte de la
 * casse. Le filtre ?email= de GET /v1/customers est sensible a la casse (doc
 * Stripe) : Prenom.Nom@gmail.com saisi sur Checkout y serait invisible. On
 * passe donc par la recherche (/v1/customers/search, « : » insensible a la
 * casse), filtree ensuite sur l'egalite exacte en minuscules. La recherche
 * a jusqu'a une minute de retard sur un client tout neuf : la liste ?email=
 * en minuscules est ajoutee pour ce cas. Jette si l'un des deux appels echoue
 * (une liste vide doit vouloir dire « personne », pas « pas pu lire »).
 */
export async function clientsStripeParEmail(email: string): Promise<string[]> {
  const propre = normaliserEmail(email)
  if (!propre) return []
  const cle = cleLecture()
  const trouves = new Set<string>()
  const garder = (clients: ClientBrut[] | undefined) => {
    for (const c of clients ?? []) {
      const id = String(c.id ?? '')
      if (ID_CLIENT.test(id) && String(c.email ?? '').trim().toLowerCase() === propre) trouves.add(id)
    }
  }

  let page: string | null = null
  for (let n = 0; n < 5; n++) {
    const q = new URLSearchParams({ query: requeteRechercheEmail(propre), limit: '100' })
    if (page) q.set('page', page)
    const res = await stripeGet(cle, `/v1/customers/search?${q}`)
    garder(res.data as ClientBrut[] | undefined)
    page = res.has_more === true && typeof res.next_page === 'string' ? res.next_page : null
    if (!page) break
  }
  if (page) throw new Error('Trop de clients Stripe pour cet email : recherche incomplete.')

  const liste = await stripeGet(cle, `/v1/customers?${new URLSearchParams({ email: propre, limit: '100' })}`)
  garder(liste.data as ClientBrut[] | undefined)
  return [...trouves]
}

/** Les abonnements Live Club de tous les clients Stripe qui portent cet email. */
export async function abonnementsLiveClubParEmail(email: string): Promise<AbonnementResume[]> {
  const clients = await clientsStripeParEmail(email)
  const tous: AbonnementResume[] = []
  for (const c of clients) tous.push(...await abonnementsLiveClubDuClient(c))
  return tous
}

/**
 * (03/11) Ce qu'un nouvel abonnement fait REELLEMENT payer, pour le resume du
 * matin : l'abonnement brut, sa derniere facture et ses remises depliees
 * (expand latest_invoice et discounts), et les coupons restes en identifiant
 * (GET /v1/coupons, 3 au plus). Lecture seule. Jette sur une panne :
 * l'appelant garde l'ancien libelle.
 */
export async function lireAbonnementPourMontant(abonnementId: string): Promise<{ sub: Record<string, unknown>; coupons: Map<string, Record<string, unknown>> }> {
  if (!ID_ABONNEMENT.test(abonnementId)) throw new Error('abonnement invalide (sub_...).')
  const cle = cleLecture()
  const q = new URLSearchParams()
  q.append('expand[]', 'latest_invoice')
  q.append('expand[]', 'discounts')
  const sub = await stripeGet(cle, `/v1/subscriptions/${abonnementId}?${q}`)
  const coupons = new Map<string, Record<string, unknown>>()
  const ids = new Set<string>()
  for (const d of Array.isArray(sub.discounts) ? sub.discounts : []) {
    const r = d as { coupon?: unknown; source?: { coupon?: unknown } | null } | null
    const c = r && typeof r === 'object' ? r.coupon ?? r.source?.coupon : null
    if (typeof c === 'string' && /^[A-Za-z0-9_-]{1,64}$/.test(c)) ids.add(c)
  }
  for (const id of [...ids].slice(0, 3)) coupons.set(id, await stripeGet(cle, `/v1/coupons/${encodeURIComponent(id)}`))
  return { sub, coupons }
}

/** Un abonnement Live Club par son id. null s'il n'existe pas ou n'est pas Live Club. */
export async function lireAbonnement(abonnementId: string): Promise<AbonnementResume | null> {
  if (!ID_ABONNEMENT.test(abonnementId)) return null
  try {
    const sub = await stripeGet(cleLecture(), `/v1/subscriptions/${abonnementId}?expand[]=latest_invoice`)
    return resumerAbonnement(sub, await produitsLiveClub())
  } catch (err) {
    if (introuvable(err)) return null
    throw err
  }
}

/**
 * Apercu de la prochaine facture d'un abonnement (POST
 * /v1/invoices/create_preview : un calcul, RIEN n'est cree chez Stripe), pour
 * le montant reel apres remise, taxe et solde du client. Meme appel pour le
 * rappel J-3 (passage.ts) et pour l'outil mes_montants du bot. Cle de
 * lecture. Jette sur une panne, une cle sans ce droit, ou un abonnement sans
 * prochaine facture (arret programme) : l'appelant en fait un null.
 */
export async function apercuProchaineFacture(abonnementId: string): Promise<Record<string, unknown>> {
  if (!ID_ABONNEMENT.test(abonnementId)) throw new Error('abonnement invalide (sub_...).')
  return stripePost(cleLecture(), '/v1/invoices/create_preview', { subscription: abonnementId })
}

/**
 * Les factures OUVERTES d'un abonnement (GET /v1/invoices, status=open), les
 * plus recentes d'abord, 20 au plus : ce qui reste a regler (facturesARegler,
 * pur.ts, fait la selection). Lecture seule. Jette sur une panne.
 */
export async function facturesOuvertesAbonnement(abonnementId: string): Promise<Record<string, unknown>[]> {
  if (!ID_ABONNEMENT.test(abonnementId)) throw new Error('abonnement invalide (sub_...).')
  const q = new URLSearchParams({ subscription: abonnementId, status: 'open', limit: '20' })
  const liste = await stripeGet(cleLecture(), `/v1/invoices?${q}`)
  return (liste.data as Record<string, unknown>[] | undefined) ?? []
}

export type FiltreAbonnements = {
  /** Statut Stripe a lister ('all' par defaut, qui inclut les termines). */
  statut?: 'all' | 'active' | 'trialing' | 'past_due' | 'canceled' | 'unpaid' | 'incomplete_expired' | 'paused'
  /** Garde-fou de pagination (100 par page). 50 par defaut. */
  maxPages?: number
}

/**
 * Tous les abonnements Live Club du compte, pagine (starting_after). Pour le
 * passage quotidien. Jette si une page echoue : une liste a moitie lue ne doit
 * pas faire croire qu'un abonnement n'existe plus. Les abonnements en retard
 * de paiement recoivent leurs factures ouvertes (completerImpaye) ; une
 * lecture ratee les marque 'illisible' au lieu de jeter : les autres taches
 * du passage continuent, et la regle des impayes ne decide rien sur eux.
 */
export async function listerAbonnementsLiveClub(filtre: FiltreAbonnements = {}): Promise<AbonnementResume[]> {
  const cle = cleLecture()
  const produits = await produitsLiveClub()
  const maxPages = Math.max(1, Math.min(filtre.maxPages ?? 50, 200))
  const resultat: AbonnementResume[] = []
  let apres: string | null = null
  for (let page = 0; page < maxPages; page++) {
    const q = new URLSearchParams({ status: filtre.statut ?? 'all', limit: '100' })
    q.append('expand[]', 'data.latest_invoice')
    if (apres) q.set('starting_after', apres)
    const liste = await stripeGet(cle, `/v1/subscriptions?${q}`)
    const data = (liste.data as Record<string, unknown>[] | undefined) ?? []
    for (const s of data) {
      const r = resumerAbonnement(s, produits)
      if (r) resultat.push(r)
    }
    if (liste.has_more !== true || data.length === 0) {
      const complets: AbonnementResume[] = []
      for (const a of resultat) {
        try {
          complets.push(await completerImpaye(cle, a))
        } catch {
          complets.push({ ...a, impaye: 'illisible' })
        }
      }
      return complets
    }
    apres = String(data[data.length - 1].id)
  }
  throw new Error(`Plus de ${maxPages} pages d'abonnements : liste incomplete, rien n'est decide dessus.`)
}

// ---------------------------------------------------------------------------
// Impayes (Brice, 30/09) : factures payees, fenetre de 30 jours
// ---------------------------------------------------------------------------

export type FacturePayee = {
  /** Paiement (status_transitions.paid_at), ISO. */
  payeeLe: string | null
  /** Premier echec de la facture (premierEchecFacture), ISO : elle etait due a partir de la. */
  dueLe: string | null
}

/**
 * Les dernieres factures PAYEES d'un abonnement (10 au plus), pour dire si
 * la facture qui etait impayee au moment d'une sortie du groupe a ete reglee
 * depuis (reouverture automatique). Lecture seule. Jette sur une panne.
 */
export async function facturesPayeesAbonnement(abonnementId: string): Promise<FacturePayee[]> {
  if (!ID_ABONNEMENT.test(abonnementId)) throw new Error('abonnement invalide (sub_...).')
  const q = new URLSearchParams({ subscription: abonnementId, status: 'paid', limit: '10' })
  const liste = await stripeGet(cleLecture(), `/v1/invoices?${q}`)
  return ((liste.data as { status_transitions?: { paid_at?: unknown } | null }[] | undefined) ?? []).map(f => {
    const paye = f.status_transitions?.paid_at
    const due = premierEchecFacture(f)
    return {
      payeeLe: typeof paye === 'number' && paye > 0 ? new Date(paye * 1000).toISOString() : null,
      dueLe: due === null ? null : new Date(due * 1000).toISOString(),
    }
  })
}

export type IssueAnnulationFactures = { annulees: number; enEchec: number; erreur?: string }

/**
 * Annule (void) toutes les factures OUVERTES d'un abonnement, une par une
 * (POST /v1/invoices/{id}/void, cle d'ecriture : permission « Invoices :
 * ecriture », groupe Billing). Une facture annulee ne se paie plus. Les
 * brouillons (drafts) ne sont pas touches : un abonnement resilie n'en
 * finalise plus. Ne jette pas : les echecs sont comptes, le premier message
 * d'erreur garde (sans donnee personnelle).
 */
export async function annulerFacturesOuvertes(abonnementId: string): Promise<IssueAnnulationFactures> {
  if (!ID_ABONNEMENT.test(abonnementId)) return { annulees: 0, enEchec: 1, erreur: 'abonnement invalide (sub_...).' }
  let ids: string[]
  try {
    const q = new URLSearchParams({ subscription: abonnementId, status: 'open', limit: '20' })
    const liste = await stripeGet(cleLecture(), `/v1/invoices?${q}`)
    ids = ((liste.data as { id?: unknown }[] | undefined) ?? [])
      .map(f => String(f.id ?? ''))
      .filter(id => ID_FACTURE.test(id))
  } catch (err) {
    return { annulees: 0, enEchec: 1, erreur: `factures illisibles : ${err instanceof Error ? err.message : String(err)}`.slice(0, 200) }
  }
  let annulees = 0
  let enEchec = 0
  let erreur: string | undefined
  for (const id of ids) {
    try {
      await stripePost(cleEcriture(), `/v1/invoices/${id}/void`, {})
      annulees++
    } catch (err) {
      enEchec++
      erreur ??= (err instanceof Error ? err.message : String(err)).slice(0, 200)
    }
  }
  return { annulees, enEchec, ...(erreur ? { erreur } : {}) }
}

export type IssueFenetre =
  | { resilie: true; facturesAnnulees: number; facturesEnEchec: number; erreurFacture?: string }
  /** Plus rien a resilier a la relecture : paye entre-temps, deja termine, ou fenetre pas depassee. */
  | { resilie: false; motif: string }

/**
 * La fenetre de retour de 30 jours est depassee (Brice, 30/09) : l'abonnement
 * est RESILIE, puis ses factures ouvertes ANNULEES. Dans cet ordre : annuler
 * d'abord la derniere facture d'un abonnement en retard le ferait repasser a
 * 'active' chez Stripe (doc « Subscription statuses »), et un echec de la
 * resiliation laisserait alors un abonnement actif qui repreleve.
 *
 * - Relecture EN DIRECT avant tout (cle d'ecriture) : toujours Live Club,
 *   toujours past_due ou unpaid, factures ouvertes relues, et plus de 30 jours
 *   depuis le premier echec. Sinon rien, et le motif.
 * - Resiliation : DELETE /v1/subscriptions/{id} (permission « Subscriptions :
 *   ecriture », groupe Billing), invoice_now=false et prorate=false : ni
 *   facture finale, ni prorata, ni remboursement.
 * - Puis annulerFacturesOuvertes.
 * Jette si la relecture ou la resiliation echoue (cle absente, cle sans le
 * droit, panne) : l'appelant journalise l'echec, rien n'a change.
 */
export async function fermerFenetreImpaye(abonnementId: string, maintenantMs: number = Date.now()): Promise<IssueFenetre> {
  if (!ID_ABONNEMENT.test(abonnementId)) throw new Error('abonnement invalide (sub_...).')
  const cle = cleEcriture()
  const sub = await stripeGet(cle, `/v1/subscriptions/${abonnementId}?expand[]=latest_invoice`)
  const r = resumerAbonnement(sub, await produitsLiveClub())
  if (!r) throw new Error("Cet abonnement n'est pas un abonnement Live Club.")
  if (!enRetardDePaiement(r.statut)) return { resilie: false, motif: `statut_${r.statut || 'inconnu'}` }
  const lu = await completerImpaye(cle, r)
  const etat = etatImpaye(lu, maintenantMs)
  if (etat !== 'fenetre_depassee') return { resilie: false, motif: `impaye_${etat}` }

  await stripeDelete(cle, `/v1/subscriptions/${abonnementId}`, {
    invoice_now: 'false',
    prorate: 'false',
    'cancellation_details[comment]': 'Live Club : paiement en retard depuis plus de 30 jours (passage quotidien).',
  })
  const factures = await annulerFacturesOuvertes(abonnementId)
  return {
    resilie: true,
    facturesAnnulees: factures.annulees,
    facturesEnEchec: factures.enEchec,
    ...(factures.erreur ? { erreurFacture: factures.erreur } : {}),
  }
}

async function abonnementVivant(abonnementId: string): Promise<Record<string, unknown>> {
  if (!ID_ABONNEMENT.test(abonnementId)) throw new Error('abonnement invalide (sub_...).')
  const sub = await stripeGet(cleEcriture(), `/v1/subscriptions/${abonnementId}?expand[]=latest_invoice`)
  if (!resumerAbonnement(sub, await produitsLiveClub())) throw new Error("Cet abonnement n'est pas un abonnement Live Club.")
  const statut = String(sub.status ?? '')
  if (!statutDonneDroit(statut)) {
    throw new Error(`L'abonnement est « ${statut} » : on ne touche qu'a un abonnement vivant.`)
  }
  return sub
}

async function resumeOuErreur(sub: Record<string, unknown>): Promise<AbonnementResume> {
  const r = resumerAbonnement(sub, await produitsLiveClub())
  if (!r) throw new Error("Stripe a renvoye un abonnement qui n'est pas Live Club.")
  return r
}

// ---------------------------------------------------------------------------
// (27/11, Brice) Le CHANGEMENT DE FORMULE (changement-formule-pur.ts) : un
// calendrier Stripe (subscription schedule) cree depuis l'abonnement, la
// phase en cours jusqu'a la date d'effet, puis le prix cible. Cle d'ecriture :
// permission « Subscription schedules : ecriture » (groupe Billing) en plus.
// ---------------------------------------------------------------------------

/**
 * Notre calendrier dont la date d'effet est passee (l'abonnement est deja
 * dans sa nouvelle formule) : on le relache, rien ne change pour le membre, et
 * l'abonnement redevient modifiable directement (arret, pause). Notre
 * changement encore A VENIR : on jette (regle 6, annuler d'abord le
 * changement). Rend l'abonnement relu. Un calendrier qui n'est pas le notre
 * n'est pas touche.
 */
async function libererChangementPasse(abonnementId: string, sub: Record<string, unknown>, geste: 'pause' | 'arret'): Promise<Record<string, unknown>> {
  const e = lireEtatFormule(sub)
  const refus = refusPendantChangement(e, geste, Date.now())
  if (refus) throw new Error(`Changement de formule prevu : ${geste} refuse(e) tant qu'il n'est pas annule.`)
  if (!e.changement) return sub
  await stripePost(cleEcriture(), `/v1/subscription_schedules/${e.changement.schedule}/release`, {})
  return stripeGet(cleEcriture(), `/v1/subscriptions/${abonnementId}?expand[]=latest_invoice`)
}

export type IssueChangement = { vers: VersFormule; effetSec: number; schedule: string; abonnement: AbonnementResume }

/** Relache un calendrier sans jeter (retour arriere apres un echec). */
async function relacherSansJeter(schedule: string): Promise<void> {
  try {
    await stripePost(cleEcriture(), `/v1/subscription_schedules/${schedule}/release`, {})
  } catch (err) {
    console.warn(`[liveclub/stripe] calendrier ${schedule} non relache : ${err instanceof Error ? err.message : String(err)}`)
  }
}

/**
 * Programme le changement de formule, APRES le clic du membre. Relit
 * l'abonnement EN DIRECT et rejoue la regle (decisionChangement), puis :
 * 1. POST /v1/subscription_schedules { from_subscription } ;
 * 2. verifie que la phase en cours finit bien a la date d'effet annoncee ;
 * 3. POST /v1/subscription_schedules/{id} : phase en cours recopiee jusqu'a la
 *    date d'effet, puis le prix cible, release, sans prorata ;
 * 4. metadonnees sur l'abonnement (changement_formule_par = bot-live-club,
 *    sens, date de la demande, date d'effet, calendrier).
 * Un echec apres l'etape 1 relache le calendrier : l'abonnement reste comme
 * avant. Jette sur un refus ou une panne : l'appelant journalise.
 */
export async function programmerChangementFormule(
  abonnementId: string,
  vers: VersFormule,
  maintenantMs: number = Date.now(),
  /**
   * (05/12) Le prix de reference du forfait de 3 mois, lu chez Stripe par
   * l'agent du cockpit (cockpit-gestes-membre.ts). Absent : la constante
   * PRIX_FORFAIT_3_MOIS_CIBLE (null, le sens montant reste coupe).
   */
  prixForfait?: string | null,
): Promise<IssueChangement> {
  let sub = await abonnementVivant(abonnementId)
  // Notre calendrier d'un changement deja passe (sens inverse plus tard) : relache d'abord.
  const avant = lireEtatFormule(sub, maintenantMs)
  if (avant.changement && avant.changement.effetSec * 1000 <= maintenantMs) {
    await stripePost(cleEcriture(), `/v1/subscription_schedules/${avant.changement.schedule}/release`, {})
    sub = await stripeGet(cleEcriture(), `/v1/subscriptions/${abonnementId}?expand[]=latest_invoice`)
  }
  const d = decisionChangement(lireEtatFormule(sub, maintenantMs), vers, { maintenantMs, prixForfait })
  if (!d.ok) throw new Error(`Changement de formule refuse a la relecture (${d.motif}).`)

  const cle = cleEcriture()
  const sch = await stripePost(cle, '/v1/subscription_schedules', { from_subscription: abonnementId })
  const scheduleId = String(sch.id ?? '')
  if (!/^sub_sched_[A-Za-z0-9]+$/.test(scheduleId)) throw new Error('Stripe a rendu un calendrier sans identifiant.')
  try {
    const phase = (Array.isArray(sch.phases) ? sch.phases[0] : undefined) as Record<string, unknown> | undefined
    if (!phaseCouranteConforme(phase, d.effetSec)) throw new Error("La phase en cours du calendrier ne finit pas a la date d'effet calculee.")
    const meta = metadonneesChangement(d, scheduleId, new Date(maintenantMs))
    await stripePost(cle, `/v1/subscription_schedules/${scheduleId}`, corpsCalendrierChangement(phase as Record<string, unknown>, d, meta))
    const metaSub: Record<string, string> = { 'expand[]': 'latest_invoice' }
    for (const [k, v] of Object.entries(meta)) metaSub[`metadata[${k}]`] = v
    const apres = await stripePost(cle, `/v1/subscriptions/${abonnementId}`, metaSub)
    return { vers: d.vers, effetSec: d.effetSec, schedule: scheduleId, abonnement: await resumeOuErreur(apres) }
  } catch (err) {
    await relacherSansJeter(scheduleId)
    throw err
  }
}

/**
 * Annule notre changement prevu (regle 3), APRES le clic : relit
 * l'abonnement, relache le calendrier (la formule actuelle continue), puis
 * efface nos metadonnees. Jette sur un refus ou une panne.
 */
export async function annulerChangementFormule(abonnementId: string, maintenantMs: number = Date.now()): Promise<IssueChangement> {
  const sub = await abonnementVivant(abonnementId)
  const d = decisionAnnulationChangement(lireEtatFormule(sub, maintenantMs), maintenantMs)
  if (!d.ok) throw new Error(`Annulation du changement refusee a la relecture (${d.motif}).`)
  const cle = cleEcriture()
  await stripePost(cle, `/v1/subscription_schedules/${d.schedule}/release`, {})
  const apres = await stripePost(cle, `/v1/subscriptions/${abonnementId}`, { ...effacementMetadonneesChangement(), 'expand[]': 'latest_invoice' })
  return { vers: d.vers, effetSec: d.effetSec, schedule: d.schedule, abonnement: await resumeOuErreur(apres) }
}

/** Arret a la fin de la periode payee (cancel_at_period_end=true). Le statut reste 'active' jusque-la. */
export async function programmerArret(abonnementId: string): Promise<AbonnementResume> {
  // (27/11) Un changement de formule prevu bloque l'arret ; un changement passe est relache d'abord.
  await libererChangementPasse(abonnementId, await abonnementVivant(abonnementId), 'arret')
  const sub = await stripePost(cleEcriture(), `/v1/subscriptions/${abonnementId}`, {
    cancel_at_period_end: 'true', 'expand[]': 'latest_invoice',
  })
  return await resumeOuErreur(sub)
}

/**
 * Annule un arret programme tant que la periode court. Un arret peut etre
 * pose de deux facons : cancel_at_period_end (bot, agent) ou une date
 * cancel_at (Dashboard, « annuler a une date »). On leve celui qui est pose
 * (cancel_at_period_end=false, puis cancel_at vide si une date reste), et on
 * JETTE si Stripe rend encore un arret : jamais « c'est annule » a tort.
 */
export async function annulerArret(abonnementId: string): Promise<AbonnementResume> {
  const brut = await abonnementVivant(abonnementId)
  const avant = await resumeOuErreur(brut)
  if (!avant.arretPrevu) throw new Error("Aucun arret n'est programme sur cet abonnement.")
  const cle = cleEcriture()
  const chemin = `/v1/subscriptions/${abonnementId}`
  let sub = brut
  if (sub.cancel_at_period_end === true) {
    sub = await stripePost(cle, chemin, { cancel_at_period_end: 'false', 'expand[]': 'latest_invoice' })
  }
  if (typeof sub.cancel_at === 'number') {
    // Une valeur vide efface le champ chez Stripe.
    sub = await stripePost(cle, chemin, { cancel_at: '', 'expand[]': 'latest_invoice' })
  }
  const apres = await resumeOuErreur(sub)
  if (apres.arretPrevu) throw new Error("Stripe garde un arret programme sur cet abonnement : rien n'est annule.")
  return apres
}

export type IssuePause = {
  /** Fin de la periode deja payee (ISO) : l'acces court jusque-la. */
  payeJusquau: string
  /** Reprise automatique des prelevements (ISO). */
  repriseLe: string
  abonnement: AbonnementResume
}

/**
 * Pause de 1 a 6 mois, MEME REGLE que l'agent du cockpit (stripe-actions) :
 * la periode payee va a son terme, puis behavior=void annule chaque facture
 * jusqu'a resumes_at = fin de periode + nbMois. Refuse une pause deja posee
 * (la fin de periode ne serait plus celle payee) et un arret programme.
 */
export async function pauser(abonnementId: string, nbMois: number): Promise<IssuePause> {
  if (!nbMoisPauseValide(nbMois)) throw new Error('Duree de pause : un nombre entier de mois, de 1 a 6.')
  // (27/11) Un changement de formule prevu bloque la pause ; un changement passe est relache d'abord.
  const sub = await libererChangementPasse(abonnementId, await abonnementVivant(abonnementId), 'pause')
  const avant = await resumeOuErreur(sub)
  if (avant.pauseActive) throw new Error('Une pause est deja posee sur cet abonnement.')
  if (avant.arretPrevu) throw new Error("Un arret est programme : il faut l'annuler avant de poser une pause.")
  // Meme pose que l'agent du cockpit (preparerPoseDePause, pur.ts) : les
  // metadonnees datent le debut de la pause, sans elles pauseEffective ne
  // passe jamais a vrai.
  const pose = preparerPoseDePause(sub, nbMois)
  const apres = await stripePost(cleEcriture(), `/v1/subscriptions/${abonnementId}`, {
    ...pose.corps,
    'expand[]': 'latest_invoice',
  })
  return {
    payeJusquau: new Date(pose.finPeriodeSec * 1000).toISOString(),
    repriseLe: pose.reprise.toISOString(),
    abonnement: await resumeOuErreur(apres),
  }
}

export type IssueAdoption = {
  /** Fin de periode retenue comme fin payee (ISO). */
  payeJusquau: string
  /** Reprise posee (ISO), null pour une pause sans reprise. */
  repriseLe: string | null
  /** La fin payee deja notee a ete gardee (pause modifiee au Dashboard, seul le sceau change). */
  finGardee: boolean
  abonnement: AbonnementResume
}

/**
 * Adopte une pause posee ou modifiee hors de nos poses (Dashboard Stripe) :
 * relit l'abonnement EN DIRECT, et si la pause est toujours la et toujours
 * sans metadonnees valables (ou avec un sceau qui ne correspond plus), pose
 * les metadonnees seules (metadonneesAdoption, pur.ts : fin payee deja notee
 * gardee, sinon fin de periode vue maintenant ; reprise = resumes_at). La
 * pause elle-meme n'est pas touchee. null = plus rien a adopter (pause levee,
 * ou datee entre-temps). Jette sur une panne ou une cle d'ecriture absente.
 */
export async function adopterPause(abonnementId: string): Promise<IssueAdoption | null> {
  const sub = await abonnementVivant(abonnementId)
  const adoption = metadonneesAdoption(sub)
  if (!adoption) return null
  const apres = await stripePost(cleEcriture(), `/v1/subscriptions/${abonnementId}`, {
    ...adoption.corps,
    'expand[]': 'latest_invoice',
  })
  return {
    payeJusquau: new Date(adoption.finPeriodeSec * 1000).toISOString(),
    repriseLe: adoption.repriseSec === null ? null : new Date(adoption.repriseSec * 1000).toISOString(),
    finGardee: adoption.finGardee,
    abonnement: await resumeOuErreur(apres),
  }
}

/**
 * Efface nos metadonnees de pause restees apres une levee faite HORS de
 * l'agent (Dashboard Stripe) : relit l'abonnement EN DIRECT et n'efface que
 * s'il n'a plus de pause active (une pose arrivee entre-temps garde les
 * siennes). Sans ce menage, une pause posee plus tard au Dashboard pourrait
 * reprendre une fin payee perimee. false = rien a effacer. Jette sur une
 * panne ou une cle d'ecriture absente.
 */
export async function effacerMetadonneesPause(abonnementId: string): Promise<boolean> {
  const sub = await abonnementVivant(abonnementId)
  if (!(await resumeOuErreur(sub)).metaPauseRestante) return false
  await stripePost(cleEcriture(), `/v1/subscriptions/${abonnementId}`, effacementMetadonneesPause())
  return true
}

/**
 * (01/12) Un refus de la reprise que l'equipe doit regler (relecture qui ne
 * confirme plus la carte du membre) : rien n'a ete envoye a Stripe.
 */
export class RepriseImpossible extends Error {
  constructor(message: string) {
    super(message)
    this.name = 'RepriseImpossible'
  }
}

/**
 * (01/12, Brice) La reprise d'une pause DEMANDEE PAR LE MEMBRE (bot, clic
 * Confirmer). Relit l'abonnement EN DIRECT et rejoue la regle : la pause doit
 * etre la, datee par nos metadonnees, sans arret, sans impaye. Puis UN appel
 * POST /v1/subscriptions/{id} qui vide pause_collection et efface nos
 * metadonnees de pause dans le meme appel (comme proposer_reprise_abonnement
 * de l'equipe) :
 * - pause commencee : billing_cycle_anchor=now, proration_behavior=none et
 *   payment_behavior=error_if_incomplete. Stripe facture la periode entiere
 *   tout de suite et la preleve ; si le paiement echoue (carte refusee, 3D
 *   Secure demande), Stripe repond 402 et NE MODIFIE PAS l'abonnement : la
 *   pause reste (ErreurStripe, l'appelant le dit au membre). Abonnement en
 *   billing_mode flexible : refus (RepriseImpossible), car la doc Stripe dit
 *   qu'un billing_cycle_anchor=now n'y cree pas de facture sans
 *   proration_behavior=always_invoice, dont l'effet sur une periode annulee
 *   par la pause n'est pas verifie ;
 * - pause pas encore commencee : seulement pause_collection vide et les
 *   metadonnees effacees ; le prelevement se fait a la fin de la periode payee.
 * Jette sur une panne, un refus de Stripe ou une relecture qui ne colle plus.
 */
export async function reprendreApresPause(abonnementId: string): Promise<IssueReprise & { abonnement: AbonnementResume }> {
  // (27/11) Un changement de formule prevu bloque ; un changement passe est relache d'abord (meme regle que la pause).
  const sub = await libererChangementPasse(abonnementId, await abonnementVivant(abonnementId), 'pause')
  const avant = await resumeOuErreur(sub)
  if (!avant.pauseActive) throw new RepriseImpossible("Aucune pause n'est posee sur cet abonnement.")
  if (avant.pauseADater) throw new RepriseImpossible('Pause posee hors du bot, sans fin payee datee : reprise par l equipe.')
  if (avant.arretPrevu) throw new RepriseImpossible('Un arret est programme : reprise refusee.')
  if (impayePendantPause(avant, (await facturesOuvertesAbonnement(abonnementId)).length)) {
    throw new RepriseImpossible('Impaye pendant la pause : reprise par l equipe.')
  }
  const chemin = `/v1/subscriptions/${abonnementId}`
  const base = { pause_collection: '', ...effacementMetadonneesPause(), 'expand[]': 'latest_invoice' }

  if (!avant.pauseEffective) {
    const apres = await resumeOuErreur(await stripePost(cleEcriture(), chemin, base))
    if (apres.pauseActive) throw new Error('Stripe garde la pause sur cet abonnement.')
    return { mode: 'pause_prevue', date: apres.finPeriode, paye: null, abonnement: apres }
  }

  const mode = (sub.billing_mode as { type?: unknown } | null | undefined)?.type
  if (mode === 'flexible') throw new RepriseImpossible('Abonnement en billing_mode flexible : reprise immediate non verifiee, par l equipe.')
  const brut = await stripePost(cleEcriture(), chemin, {
    ...base,
    billing_cycle_anchor: 'now',
    proration_behavior: 'none',
    payment_behavior: 'error_if_incomplete',
  })
  const apres = await resumeOuErreur(brut)
  if (apres.pauseActive) throw new Error('Stripe garde la pause sur cet abonnement.')
  const facture = brut.latest_invoice as { status?: unknown; amount_paid?: unknown; currency?: unknown } | null | undefined
  const paye = facture && typeof facture === 'object' && facture.status === 'paid'
    && typeof facture.amount_paid === 'number' && typeof facture.currency === 'string'
    ? { centimes: facture.amount_paid, devise: facture.currency }
    : null
  return { mode: 'immediat', date: apres.finPeriode, paye, abonnement: apres }
}

export type SessionCheckoutResume = {
  id: string
  /** status de la session : 'open' | 'complete' | 'expired'. */
  statut: string
  /** payment_status : 'paid' | 'unpaid' | 'no_payment_required'. */
  paiement: string
  /** complete ET (paid OU abonnement active/trialing). */
  payee: boolean
  /** Un des produits Live Club (liste dynamique, produits.ts) est dans les line_items (ou l'abonnement). */
  estLiveClub: boolean
  abonnementId: string | null
  abonnementStatut: string | null
  clientStripe: string | null
  email: string | null
  prenom: string | null
  /** created de la session, en ISO (null s'il manque). */
  creeLe: string | null
  /** Les tarifs payes (price_..., line_items et items de l'abonnement) : rapprochement d'un tarif reserve (13/10). */
  prix: string[]
  /** amount_total de la session en unites (centimes / 100), null s'il manque (18/10 : Conversions API Meta). */
  montantTotal: number | null
  /** currency de la session en majuscules (EUR, USD), null s'il manque. */
  devise: string | null
  /** (11/12) Le forfait de l'abonnement (items.data[0].price) : jeton d'entree. Champs null si illisible. */
  forfait: ForfaitJeton
}

function premierMot(s: unknown): string | null {
  const mot = String(s ?? '').trim().split(/\s+/)[0]
  return mot ? mot.slice(0, 40) : null
}

/**
 * Une session Checkout du compte melanie (line_items et subscription expand).
 * null si elle n'existe pas sur ce compte. Le prenom vient d'un champ
 * personnalise dont la cle evoque le prenom, sinon du premier mot du nom.
 */
export async function lireSessionCheckout(sessionId: string): Promise<SessionCheckoutResume | null> {
  if (!/^cs_(live|test)_[A-Za-z0-9]+$/.test(sessionId)) return null
  const q = new URLSearchParams()
  q.append('expand[]', 'line_items')
  q.append('expand[]', 'subscription')
  let s: Record<string, unknown>
  try {
    s = await stripeGet(cleLecture(), `/v1/checkout/sessions/${sessionId}?${q}`)
  } catch (err) {
    if (introuvable(err)) return null
    throw err
  }

  const lignes = ((s.line_items as { data?: { price?: { id?: unknown; product?: unknown } }[] } | undefined)?.data ?? [])
  const produitsLignes = lignes.map(l => {
    const p = l.price?.product
    return typeof p === 'string' ? p : (p as { id?: string } | undefined)?.id
  })
  const sub = s.subscription && typeof s.subscription === 'object'
    ? s.subscription as Record<string, unknown>
    : null
  const itemsAbonnement = (sub?.items as { data?: { price?: { id?: unknown } | null }[] } | undefined)?.data ?? []
  const prix = [...new Set([...lignes.map(l => l.price?.id), ...itemsAbonnement.map(i => i.price?.id)]
    .filter((p): p is string => typeof p === 'string' && /^price_[A-Za-z0-9]+$/.test(p)))]
  const abonnementId = sub ? String(sub.id ?? '') || null
    : typeof s.subscription === 'string' ? s.subscription : null
  const abonnementStatut = sub ? String(sub.status ?? '') || null : null
  // Liste dynamique (13/10) : un paiement par le lien d'un produit Live Club
  // inscrit par l'agent (tarif particulier) entre aussi. Liste incomplete
  // (base illisible, aucune liste lue) et produit inconnu : on ne sait pas,
  // donc on jette (la page dit « reessaie dans une minute ») plutot que
  // « ce paiement ne concerne pas le Live Club ».
  const liste = await lireProduitsLiveClub()
  const estLiveClub = produitsLignes.some(p => estProduitLiveClub(p, liste.produits))
    || Boolean(sub && resumerAbonnement(sub, liste.produits))
  if (!estLiveClub && !liste.complete) {
    throw new Error('liste des produits Live Club illisible : session non tranchee.')
  }

  const statut = String(s.status ?? '')
  const paiement = String(s.payment_status ?? '')
  const payee = statut === 'complete'
    && (paiement === 'paid' || abonnementStatut === 'active' || abonnementStatut === 'trialing')

  const details = s.customer_details as { email?: string | null; name?: string | null } | null | undefined
  const champs = (s.custom_fields as { key?: string; text?: { value?: string | null } | null }[] | undefined) ?? []
  const champPrenom = champs.find(c => /pr[eé]nom|first/i.test(String(c.key ?? '')))?.text?.value
  const client = typeof s.customer === 'string' ? s.customer
    : (s.customer as { id?: string } | null | undefined)?.id ?? null

  return {
    id: String(s.id ?? sessionId),
    statut,
    paiement,
    payee,
    estLiveClub,
    abonnementId,
    abonnementStatut,
    clientStripe: client,
    email: normaliserEmail(details?.email ?? s.customer_email),
    prenom: premierMot(champPrenom) ?? premierMot(details?.name),
    creeLe: typeof s.created === 'number' ? new Date(s.created * 1000).toISOString() : null,
    prix,
    montantTotal: typeof s.amount_total === 'number' ? s.amount_total / 100 : null,
    devise: typeof s.currency === 'string' && s.currency ? s.currency.toUpperCase() : null,
    forfait: forfaitAbonnement(sub),
  }
}

/**
 * (29/11, regle de Brice) Les codes promotionnels ACTIFS du compte melanie
 * qui portent exactement ce nom, chacun avec son coupon (applies_to lu), pour
 * code-promo-cite-pur.ts. Lecture seule. Le nom vient d'un message du membre,
 * deja normalise et verifie par l'appelant ; rien de ce qui est lu ne part
 * tel quel au membre. Jette sur une panne Stripe (cle sans ce droit comprise).
 */
export async function codesPromoActifs(code: string): Promise<CodeLu[]> {
  if (!/^[A-Z0-9][A-Z0-9_-]{2,39}$/.test(code)) return []
  const cle = cleLecture()
  const q = new URLSearchParams({ code, active: 'true', limit: '10' })
  const liste = await stripeGet(cle, `/v1/promotion_codes?${q}`)
  const lus: CodeLu[] = []
  for (const p of (liste.data as Record<string, unknown>[] | undefined) ?? []) {
    const brut = p.coupon ?? (p.promotion as { coupon?: unknown } | null | undefined)?.coupon
    const id = typeof brut === 'string' ? brut : (brut as { id?: unknown } | null | undefined)?.id
    const coupon = typeof id === 'string' && /^[A-Za-z0-9_-]+$/.test(id)
      ? await stripeGet(cle, `/v1/coupons/${id}?${new URLSearchParams({ 'expand[]': 'applies_to' })}`)
      : null
    lus.push(lireCodePromo(p, coupon))
  }
  return lus
}
