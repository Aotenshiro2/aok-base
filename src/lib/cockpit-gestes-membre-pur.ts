// LE CHEMIN DEDIE DU BOT LIVE CLUB VERS L'AGENT DU COCKPIT pour les gestes
// d'abonnement (Brice, 05/12 au soir : « une personne qui veut changer
// d'abonnement, c'est gere par le bot [...] et si c'est pas le bot lui-meme,
// il a un moyen de remonter vers notre agent qui, lui, a l'acces API, celui
// du cockpit. Je ne veux pas rajouter d'etapes ou de friction, ni le faire a
// la main. »). Module PUR : aucune base, aucun reseau, aucun modele.
// scripts/verifier-chemin-geste-cockpit.mjs le teste avec Node seul.
//
// Le chemin est DETERMINISTE : aucun LLM dans la decision. Le bot depose une
// demande structuree (le compte Telegram qui a clique, son action posee par
// le serveur), l'executeur (cockpit-gestes-membre.ts) relit Stripe, applique
// les garde-fous ci-dessous, et fait le geste qui existe deja
// (actions-membre.ts, executerGesteMembre, puis stripe.ts). Dans la MEME
// requete que le clic : le bot ne dit « c'est fait » qu'apres la reponse de
// l'executeur.
//
// Les cas que le bot ne faisait pas lui-meme avant le 05/12 et que ce chemin
// prend :
// 1. mensuel vers forfait de 3 mois : des qu'un prix de REFERENCE existe
//    chez Stripe (regle du prix ci-dessous), sans nouveau code ; sans lui,
//    refus, alerte, demande transmise ;
// 2. un geste sur un abonnement porte par une IDENTITE RELIEE (un autre
//    client Stripe que celui du rattachement et de son email) ;
// 3. plusieurs abonnements vivants dont UN SEUL sans arret programme (ex. un
//    mensuel arrete en fin de periode plus un forfait) : pause, arret ou
//    changement visent ce seul abonnement ; tout autre geste = l'equipe.
// Deux abonnements vivants sans arret (vrai doublon) : rien, alerte, transmis.
//
// Garde-fous : aucun remboursement, aucun prix cree (GESTES_PERMIS ferme, et
// le verificateur controle le source de l'executeur), aucun geste a partir
// de la parole d'un tiers (validerDemande), doute ou doublon = rien + alerte
// + transmis, chaque geste journalise (ACTEUR_AGENT_COCKPIT, ligne
// « [système] » au fil Support par phraseGeste), et une demande rejouee ne
// fait le geste qu'une fois (idDemande, traiterDemande).

import { createHash } from 'crypto'
import { formaterDateFr, formaterMontant, statutDonneDroit, type AbonnementResume } from './liveclub/pur'
import { vivantSansArret, texteGesteDoublon, ligneAbonnementDoublon } from './liveclub/doublons-abonnements-pur'
import { PRODUIT_ETM, texteSensMontantCoupe } from './liveclub/changement-formule-pur'
import { PRIX_FORFAIT_3_MOIS_267, situerAbonnement } from './liveclub/forfaits-pur'

/** Signature de l'agent du cockpit dans cockpit_liveclub_gestes.acteur. */
export const ACTEUR_AGENT_COCKPIT = 'agent-cockpit:geste-membre'
/** details.voie des lignes du journal, et ActionMembre.voie. */
export const VOIE_AGENT_COCKPIT = 'agent_cockpit' as const

// ---------------------------------------------------------------------------
// 1. Le prix de REFERENCE du forfait de 3 mois
// ---------------------------------------------------------------------------

/**
 * La cle de recherche (lookup key) Stripe que l'equipe pose sur LE prix du
 * forfait de 3 mois a proposer aux membres. Stripe garantit qu'une seule cle
 * vit sur un seul prix du compte : le jour ou un nouveau prix la prend
 * (« transfer lookup key »), l'ancien la perd. Aucun code a changer.
 */
export const LOOKUP_KEY_FORFAIT_3_MOIS = 'liveclub_forfait_3_mois'

/**
 * Jamais un prix de reference, meme si la cle y etait posee par erreur :
 * le prix negocie par Adil (239 EUR, lien encore actif). Les prix Black
 * Friday (249 EUR) n'ont pas la cle : refuses par la premiere regle.
 * (07/12, Brice) Le 267 EUR hors promo n'est plus exclu : c'est LE prix du
 * forfait de 3 mois, il devient la reference des qu'il est actif et porte la
 * cle (geste fait dans Stripe par Melanie ou Adil, jamais par le code).
 */
export const PRIX_JAMAIS_REFERENCE: readonly string[] = [
  'price_1UeGf4CbHiN0O0Xi0vQFXXQy',
]

/**
 * (07/12, Brice) Jamais proposes par le bot, quel que soit leur id : un forfait
 * de 3 mois a 239 EUR (Adil, Black Friday) ou a 249 EUR (Black Friday). Les
 * membres qui les ont achetes les gardent (forfaits-pur.ts les situe) ; le bot
 * ne les propose jamais a un autre.
 */
export const MONTANTS_JAMAIS_REFERENCE: readonly number[] = [23900, 24900]

/**
 * (07/12, Brice : « Notre bot peut deja etre a jour : 267. ») LE prix du
 * forfait de 3 mois propose par le bot quand aucun prix valable ne porte la
 * cle : le 267 EUR hors promo, lu en direct chez Stripe (GET /v1/prices/<id>)
 * et passe par les memes controles que verdictPrixReference, sauf la cle.
 * Archive ou illisible : rien, alerte avec le motif, demande transmise.
 */
export const PRIX_REFERENCE_PAR_DEFAUT = PRIX_FORFAIT_3_MOIS_267

export type MotifPrixRefuse =
  | 'sans_cle_de_reference' | 'prix_exclu' | 'inactif' | 'pas_recurrent' | 'pas_3_mois'
  | 'pas_en_euros' | 'montant_illisible' | 'produit_hors_live_club'

export type VerdictPrix = { ok: true } | { ok: false; motif: MotifPrixRefuse }

function idDe(x: unknown): string | null {
  if (typeof x === 'string' && x) return x
  const id = (x as { id?: unknown } | null | undefined)?.id
  return typeof id === 'string' && id ? id : null
}

/**
 * Un prix Stripe brut (GET /v1/prices) est-il LE prix de reference du forfait
 * de 3 mois ? `exigerCle: false` : le prix par defaut (PRIX_REFERENCE_PAR_DEFAUT),
 * memes controles sans la cle.
 */
export function verdictPrixReference(prix: Record<string, unknown>, produitsLiveClub: readonly string[], o: { exigerCle?: boolean } = {}): VerdictPrix {
  const non = (motif: MotifPrixRefuse): VerdictPrix => ({ ok: false, motif })
  if (o.exigerCle !== false && prix.lookup_key !== LOOKUP_KEY_FORFAIT_3_MOIS) return non('sans_cle_de_reference')
  if (PRIX_JAMAIS_REFERENCE.includes(String(prix.id ?? ''))) return non('prix_exclu')
  if (prix.active !== true) return non('inactif')
  const rec = prix.recurring as { interval?: unknown; interval_count?: unknown; usage_type?: unknown } | null | undefined
  if (prix.type !== 'recurring' || !rec) return non('pas_recurrent')
  if (rec.interval !== 'month' || rec.interval_count !== 3) return non('pas_3_mois')
  if (rec.usage_type !== undefined && rec.usage_type !== null && rec.usage_type !== 'licensed') return non('pas_recurrent')
  if (String(prix.currency ?? '').toLowerCase() !== 'eur') return non('pas_en_euros')
  if ((prix.billing_scheme ?? 'per_unit') !== 'per_unit' || typeof prix.unit_amount !== 'number'
    || !Number.isInteger(prix.unit_amount) || prix.unit_amount <= 0) return non('montant_illisible')
  if (MONTANTS_JAMAIS_REFERENCE.includes(prix.unit_amount as number)) return non('prix_exclu')
  const produit = idDe(prix.product)
  if (!produit || produit === PRODUIT_ETM || !produitsLiveClub.includes(produit)) return non('produit_hors_live_club')
  return { ok: true }
}

export type PrixReference = { id: string; centimes: number; texte: string }

/**
 * Le prix de reference parmi les prix lus, ou null avec la raison. Plus d'un
 * prix valable (impossible avec une cle Stripe, garde par prudence) = null :
 * dans le doute, rien.
 */
export function choisirPrixReference(
  prix: readonly Record<string, unknown>[],
  produitsLiveClub: readonly string[],
): { prix: PrixReference } | { prix: null; raison: 'aucun' | 'plusieurs' } {
  const bons = prix.filter(p => verdictPrixReference(p, produitsLiveClub).ok)
  if (bons.length === 0) return { prix: null, raison: 'aucun' }
  if (bons.length > 1) return { prix: null, raison: 'plusieurs' }
  return { prix: versReference(bons[0]) }
}

function versReference(p: Record<string, unknown>): PrixReference {
  const centimes = p.unit_amount as number
  return { id: String(p.id), centimes, texte: `${formaterMontant(centimes, 'eur')} les 3 mois` }
}

/** Pourquoi un prix par defaut est refuse, pour l'alerte a l'equipe. */
const LIBELLES_PRIX_REFUSE: Readonly<Record<MotifPrixRefuse, string>> = {
  sans_cle_de_reference: 'sans clé de référence',
  prix_exclu: 'prix exclu',
  inactif: 'archivé',
  pas_recurrent: 'pas récurrent',
  pas_3_mois: 'pas sur 3 mois',
  pas_en_euros: 'pas en euros',
  montant_illisible: 'montant illisible',
  produit_hors_live_club: 'produit hors Live Club',
}

export type LecturePrixReference =
  | { prix: PrixReference; source: 'cle' | 'defaut'; absence: null }
  | { prix: null; source: null; absence: string }

/**
 * (07/12, Brice) Le prix de reference sans dependre de la cle : le prix qui
 * porte la cle s'il est valable (prioritaire, rien ne change), sinon le prix
 * par defaut (PRIX_REFERENCE_PAR_DEFAUT, 267 EUR) lu en direct, sinon rien,
 * avec le motif dit a l'equipe (« prix 267 € archivé »). `defaut` : le prix
 * par defaut lu chez Stripe, null s'il est illisible.
 */
export function choisirPrixReferenceAvecDefaut(
  parCle: readonly Record<string, unknown>[],
  defaut: Record<string, unknown> | null,
  produitsLiveClub: readonly string[],
): LecturePrixReference {
  const c = choisirPrixReference(parCle, produitsLiveClub)
  if (c.prix) return { prix: c.prix, source: 'cle', absence: null }
  if (!defaut || String(defaut.id ?? '') !== PRIX_REFERENCE_PAR_DEFAUT) {
    return { prix: null, source: null, absence: 'prix 267 € illisible chez Stripe' }
  }
  const v = verdictPrixReference(defaut, produitsLiveClub, { exigerCle: false })
  if (!v.ok) return { prix: null, source: null, absence: `prix 267 € ${LIBELLES_PRIX_REFUSE[v.motif]}` }
  return { prix: versReference(defaut), source: 'defaut', absence: null }
}

// ---------------------------------------------------------------------------
// 2. La demande et ses garde-fous
// ---------------------------------------------------------------------------

/**
 * Les SEULS gestes que l'executeur sait faire : ceux qui existent deja dans
 * le bot. Ni remboursement, ni prix, ni code promo, ni avoir : une demande
 * d'un autre type est refusee avant toute lecture.
 */
export const GESTES_PERMIS = ['pause', 'arret', 'annuler_arret', 'changement_formule', 'annuler_changement'] as const
export type GesteCockpit = typeof GESTES_PERMIS[number]

/** Les gestes qui peuvent viser le SEUL abonnement sans arret quand le membre en a plusieurs vivants. */
const GESTES_CIBLE_UNIQUE: readonly string[] = ['pause', 'arret', 'changement_formule']

/** D'ou vient la demande : le clic du membre lui-meme, ou sa propre demande au bot (preparation). */
export const SOURCES_PERMISES = ['clic_membre', 'demande_membre'] as const

export type ActionDemandee = {
  type: string
  abonnementId: string
  nbMois?: number
  vers?: 'mensuel' | 'forfait_3_mois'
  /** Le prix de reference annonce au membre sur la carte (sens montant). */
  prixCible?: string
  /** Pourquoi le bot a pris la voie de l'agent du cockpit (MotifVoie). */
  motifVoie?: string
  /** ISO : rend la proposition unique (conversations.ts). */
  expire?: string
}

export type DemandeGeste = {
  /** Le compte Telegram dont on lit le rattachement : CELUI de l'update, jamais un texte. */
  telegramId: number
  /** Celui qui a ecrit ou clique. Doit etre le meme compte. */
  auteurTelegramId: number
  source: string
  /** Vrai si la demande vient d'un message transfere, d'un relais ou de l'equipe qui cite quelqu'un. */
  relaye?: boolean
  action: ActionDemandee
}

export type MotifRefusCockpit =
  | 'geste_interdit' | 'demande_tiers' | 'non_rattache' | 'abonnement_pas_au_membre'
  | 'doublon' | 'plusieurs_abonnements' | 'prix_reference_absent' | 'prix_reference_change' | 'panne'

/** La regle du journal pour un refus de l'agent du cockpit (pur.ts, phraseGeste, en a le libelle). */
export function regleRefus(m: MotifRefusCockpit): string {
  return `cockpit_${m}`
}

/** Le premier garde-fou : la demande vient-elle du membre lui-meme, pour un geste permis ? */
export function validerDemande(d: DemandeGeste): { ok: true } | { ok: false; motif: MotifRefusCockpit } {
  if (!(GESTES_PERMIS as readonly string[]).includes(d.action?.type)) return { ok: false, motif: 'geste_interdit' }
  if (!Number.isSafeInteger(d.telegramId) || d.telegramId <= 0) return { ok: false, motif: 'demande_tiers' }
  if (d.auteurTelegramId !== d.telegramId) return { ok: false, motif: 'demande_tiers' }
  if (!(SOURCES_PERMISES as readonly string[]).includes(d.source)) return { ok: false, motif: 'demande_tiers' }
  if (d.relaye === true) return { ok: false, motif: 'demande_tiers' }
  if (typeof d.action.abonnementId !== 'string' || !/^sub_[A-Za-z0-9]{8,}$/.test(d.action.abonnementId)) return { ok: false, motif: 'abonnement_pas_au_membre' }
  return { ok: true }
}

/**
 * L'identifiant de la demande : le meme pour une demande rejouee (webhook
 * rejoue, double traitement), different pour une nouvelle proposition
 * (expire change a chaque carte). 24 caracteres hexadecimaux.
 */
export function idDemande(d: Pick<DemandeGeste, 'telegramId' | 'action'>, jour?: string): string {
  const a = d.action
  const brut = JSON.stringify([d.telegramId, a.type, a.abonnementId, a.vers ?? null, a.nbMois ?? null, a.expire ?? null, jour ?? null])
  return createHash('sha256').update(brut).digest('hex').slice(0, 24)
}

// ---------------------------------------------------------------------------
// 3. La voie, a la preparation (bot) et a l'execution (agent du cockpit)
// ---------------------------------------------------------------------------

export type MotifVoie = 'identite_reliee' | 'plusieurs_abonnements_cible_unique' | 'sens_montant'

export type Voie =
  | { voie: 'bot'; cible: AbonnementResume | null }
  | { voie: 'cockpit'; cible: AbonnementResume; motif: MotifVoie }
  | { voie: 'refus'; motif: MotifRefusCockpit; nbDoublons?: number }

/**
 * La voie d'une demande a la PREPARATION (preparerAction), sur les
 * abonnements du membre lus (identites reliees comprises). `relies` : les
 * clients Stripe qui ne viennent QUE d'une identite reliee. Le sens montant
 * se decide ensuite sur la regle du changement (voieDuChangement).
 */
export function voieDeLaDemande(
  type: string,
  abonnements: readonly AbonnementResume[],
  relies: ReadonlySet<string>,
): Voie {
  const vivants = abonnements.filter(a => statutDonneDroit(a.statut))
  if (vivants.length === 0) return { voie: 'bot', cible: null }
  const sansArret = vivants.filter(vivantSansArret)
  if (sansArret.length > 1) return { voie: 'refus', motif: 'doublon', nbDoublons: sansArret.length }
  if (vivants.length > 1) {
    if (GESTES_CIBLE_UNIQUE.includes(type) && sansArret.length === 1) {
      return { voie: 'cockpit', cible: sansArret[0], motif: 'plusieurs_abonnements_cible_unique' }
    }
    return { voie: 'refus', motif: 'plusieurs_abonnements' }
  }
  const a = vivants[0]
  if ((GESTES_PERMIS as readonly string[]).includes(type) && a.clientStripe && relies.has(a.clientStripe)) {
    return { voie: 'cockpit', cible: a, motif: 'identite_reliee' }
  }
  return { voie: 'bot', cible: a }
}

/** Ce que l'executeur relit au moment d'agir. */
export type EtatExecution = {
  /** Rattachement actif lu pour CE compte Telegram. */
  rattache: boolean
  /** Tous les clients Stripe du membre (rattachement, email, identites reliees). */
  clients: readonly string[]
  abonnements: readonly AbonnementResume[]
  /** Le prix de reference lu en direct (sens montant seulement), ou null. */
  prixReference: PrixReference | null
  /** (07/12) Sans prix de reference : pourquoi (« prix 267 € archivé »), pour l'alerte. */
  absencePrixReference?: string | null
}

export type DecisionExecution =
  | { agir: true; cible: AbonnementResume; prixForfait: string | null }
  | { agir: false; motif: MotifRefusCockpit; nbDoublons?: number }

/**
 * La decision de l'executeur, sur l'etat relu : aucun geste au moindre doute.
 * Les regles propres a chaque geste (ETM, impaye, pause deja posee...) sont
 * rejouees ensuite par le geste existant (stripe.ts) : l'executeur ne les
 * reecrit pas.
 */
export function decisionExecution(d: DemandeGeste, e: EtatExecution): DecisionExecution {
  const v = validerDemande(d)
  if (!v.ok) return { agir: false, motif: v.motif }
  if (!e.rattache) return { agir: false, motif: 'non_rattache' }
  const cible = e.abonnements.find(a => a.id === d.action.abonnementId)
  if (!cible || !cible.clientStripe || !e.clients.includes(cible.clientStripe)) return { agir: false, motif: 'abonnement_pas_au_membre' }
  const vivants = e.abonnements.filter(a => statutDonneDroit(a.statut))
  const sansArret = vivants.filter(vivantSansArret)
  if (sansArret.length > 1) return { agir: false, motif: 'doublon', nbDoublons: sansArret.length }
  if (vivants.length > 1) {
    const unique = GESTES_CIBLE_UNIQUE.includes(d.action.type) && sansArret.length === 1 && sansArret[0].id === cible.id
    if (!unique) return { agir: false, motif: 'plusieurs_abonnements' }
  }
  let prixForfait: string | null = null
  if (d.action.type === 'changement_formule' && d.action.vers === 'forfait_3_mois') {
    if (!e.prixReference) return { agir: false, motif: 'prix_reference_absent' }
    // Le prix annonce sur la carte n'est plus la reference (l'equipe l'a change entre-temps) : rien.
    if (d.action.prixCible && d.action.prixCible !== e.prixReference.id) return { agir: false, motif: 'prix_reference_change' }
    prixForfait = e.prixReference.id
  }
  return { agir: true, cible, prixForfait }
}

// ---------------------------------------------------------------------------
// 4. Les textes
// ---------------------------------------------------------------------------

/** Les mots du geste demande, pour l'equipe. */
export function nomGeste(a: Pick<ActionDemandee, 'type' | 'nbMois' | 'vers'>): string {
  switch (a.type) {
    case 'pause': return `une pause${a.nbMois ? ` de ${a.nbMois} mois` : ''}`
    case 'arret': return "l'arrêt de son abonnement"
    case 'annuler_arret': return "l'annulation de son arrêt"
    case 'changement_formule': return a.vers === 'forfait_3_mois' ? 'le passage du mois au forfait de 3 mois' : a.vers === 'mensuel' ? 'le passage du forfait de 3 mois au mois' : 'un changement de formule'
    case 'annuler_changement': return "l'annulation d'un changement de formule"
    default: return 'un geste non permis'
  }
}

/** La raison d'un refus, pour l'equipe (et le libelle de pur.ts, phraseGeste). */
export const LIBELLES_MOTIF: Readonly<Record<MotifRefusCockpit, string>> = {
  geste_interdit: 'geste non permis à l\'agent',
  demande_tiers: 'demande qui ne vient pas du membre lui-même',
  non_rattache: 'compte Telegram sans rattachement',
  abonnement_pas_au_membre: 'abonnement qui n\'est pas au membre',
  doublon: 'abonnements en double',
  plusieurs_abonnements: 'plusieurs abonnements, geste ambigu',
  prix_reference_absent: 'aucun prix 3 mois de référence',
  prix_reference_change: 'prix 3 mois de référence changé depuis la proposition',
  panne: 'lecture Stripe ou base en panne',
}

const TRANSMIS = "Je transmets ta demande à l'équipe : elle te répond ici, dans cette conversation."

/**
 * Ce que le bot dit au membre quand l'agent du cockpit n'a PAS fait le geste.
 * Jamais « c'est fait » (le verificateur le controle).
 */
export function texteRefusAuMembre(motif: MotifRefusCockpit, o: { nbDoublons?: number; transmise: boolean }): string {
  const suite = o.transmise ? TRANSMIS : "Appuie sur « Contacter l'équipe » : elle te répond ici."
  switch (motif) {
    case 'doublon': return o.transmise ? texteGesteDoublon(o.nbDoublons ?? 2) : `Tu as plusieurs abonnements actifs, donc je n'ai rien changé. ${suite}`
    case 'prix_reference_absent': return o.transmise ? texteSensMontantCoupe() : `Je ne peux pas mettre en place le forfait de 3 mois d'ici pour le moment, et rien n'a été modifié. ${suite}`
    case 'demande_tiers': return `Je ne change un abonnement qu'à la demande de son titulaire, depuis son propre compte Telegram. Rien n'a été modifié.`
    case 'non_rattache': return `Je ne sais pas encore à quel abonnement ton compte Telegram est lié, donc je n'ai rien changé. ${suite}`
    case 'panne': return `Je n'arrive pas à lire ton abonnement en ce moment, donc je n'ai rien changé. ${suite}`
    default: return `Je préfère ne rien changer d'ici sans être sûr de viser le bon abonnement, et rien n'a été modifié. ${suite}`
  }
}

/** Le texte d'une demande deja traitee (rejouee) : le geste n'est pas refait. */
export function texteDejaTraite(): string {
  return "Ta demande a déjà été prise en compte, je ne la refais pas. Ton abonnement est à jour."
}

function masque(x: string | null | undefined): string {
  return x ? `…${x.slice(-4)}` : 'inconnu'
}

/**
 * L'alerte a l'equipe (alerterEquipeTexte, Agent AOK) : le geste, la raison,
 * les abonnements lus (formule, prix, echeance), et ou repondre. L'email du
 * membre n'y est que s'il est connu (l'equipe le cherche au Support).
 */
export function texteAlerteEquipe(o: {
  action: Pick<ActionDemandee, 'type' | 'nbMois' | 'vers'>
  motif: MotifRefusCockpit
  telegramId: number
  email?: string | null
  abonnements: readonly AbonnementResume[]
  /** (07/12) La precision du motif, ex. « prix 267 € archivé ». */
  precision?: string | null
}): string {
  const vivants = o.abonnements.filter(a => statutDonneDroit(a.statut))
  // (07/12) Chaque abonnement situe par sa formule et son prix (forfaits-pur.ts).
  const lignes = vivants.length ? vivants.map(a => `${ligneAbonnementDoublon(a)} [${situerAbonnement(a).libelle}]${a.arretPrevu ? ' (arrêt programmé)' : ''}${a.pauseActive ? ' (pause posée)' : ''}`).join('\n') : '- aucun abonnement vivant lu'
  return `Agent du Cockpit, geste d'abonnement NON fait : un membre du Live Club a demandé ${nomGeste(o.action)}.\n`
    + `Raison : ${LIBELLES_MOTIF[o.motif]}${o.precision ? ` (${o.precision})` : ''}. Rien n'a été modifié chez Stripe.\n`
    + `Membre : Telegram ${masque(String(o.telegramId))}${o.email ? `, ${o.email}` : ''}.\n`
    + `Abonnements lus :\n${lignes}\n`
    + `Son fil Support est en attente : https://cockpit.aoknowledge.com/?vue=support`
}

/** Les details du journal d'une demande de l'agent du cockpit (jamais de texte de message ni d'email). */
export function detailsJournal(o: {
  demandeId: string
  source: string
  motifVoie?: string | null
  etape?: string
  motif?: MotifRefusCockpit
  abonnements?: readonly AbonnementResume[]
}): Record<string, unknown> {
  const vivants = (o.abonnements ?? []).filter(a => statutDonneDroit(a.statut))
  return {
    voie: VOIE_AGENT_COCKPIT,
    demande_id: o.demandeId,
    source: o.source,
    ...(o.motifVoie ? { motif_voie: o.motifVoie } : {}),
    ...(o.etape ? { etape: o.etape } : {}),
    ...(o.motif ? { motif: o.motif } : {}),
    ...(o.abonnements ? {
      etat_stripe: vivants.map(a => ({
        abonnement: a.id, statut: a.statut, formule: a.formule?.formule ?? null,
        arret_prevu: a.arretPrevu, pause: a.pauseActive, fin_periode: a.finPeriode?.slice(0, 10) ?? null,
      })),
    } : {}),
  }
}

// ---------------------------------------------------------------------------
// 5. Le deroule de l'executeur, avec ses dependances injectees
// ---------------------------------------------------------------------------

export type IssueGeste = { texte: string; equipe: boolean; fait: boolean; retourAuGroupe?: true }

export type DependancesExecuteur = {
  /** Une ligne 'fait' de l'agent du cockpit existe-t-elle deja pour cette demande ? */
  dejaFait: (demandeId: string) => Promise<boolean>
  /** Relit la base et Stripe (jette sur une panne). */
  lireEtat: () => Promise<EtatExecution & { email: string | null; membreId: string | null }>
  /** Le geste existant (executerGesteMembre), qui journalise lui-meme avec ces details. */
  agir: (o: { prixForfait: string | null; details: Record<string, unknown> }) => Promise<IssueGeste>
  /** Une ligne 'refuse' ou 'echec' au journal (et au fil Support pour 'refuse'). */
  journaliserRefus: (o: { regle: string; resultat: 'refuse' | 'echec'; details: Record<string, unknown>; membreId: string | null }) => Promise<void>
  /** Alerte Agent AOK ; renvoie le nombre de destinataires. */
  alerter: (texte: string) => Promise<number>
  /** Le fil Support du membre passe en attente d'un humain ; vrai si c'est ecrit. */
  transmettre: (note: string) => Promise<boolean>
}

/**
 * L'executeur, sans reseau : validation, rejeu, relecture, decision, geste
 * ou refus (journal + alerte + fil Support). Le texte rendu est celui que le
 * bot envoie au membre ; `fait` dit si le geste a eu lieu.
 */
export async function traiterDemande(d: DemandeGeste, deps: DependancesExecuteur): Promise<IssueGeste & { rejoue?: true; motif?: MotifRefusCockpit }> {
  const demandeId = idDemande(d)
  const base = { demandeId, source: d.source, motifVoie: d.action.motifVoie ?? null }
  const v = validerDemande(d)
  if (!v.ok) {
    await deps.journaliserRefus({ regle: regleRefus(v.motif), resultat: 'refuse', details: detailsJournal({ ...base, motif: v.motif }), membreId: null })
    await deps.alerter(texteAlerteEquipe({ action: d.action, motif: v.motif, telegramId: d.telegramId, abonnements: [] }))
    return { texte: texteRefusAuMembre(v.motif, { transmise: false }), equipe: v.motif !== 'demande_tiers', fait: false, motif: v.motif }
  }
  if (await deps.dejaFait(demandeId)) return { texte: texteDejaTraite(), equipe: false, fait: true, rejoue: true }

  let etat: Awaited<ReturnType<DependancesExecuteur['lireEtat']>>
  try {
    etat = await deps.lireEtat()
  } catch {
    await deps.journaliserRefus({ regle: regleRefus('panne'), resultat: 'echec', details: detailsJournal({ ...base, motif: 'panne' }), membreId: null })
    return { texte: texteRefusAuMembre('panne', { transmise: false }), equipe: true, fait: false, motif: 'panne' }
  }
  const dec = decisionExecution(d, etat)
  if (!dec.agir) {
    await deps.journaliserRefus({
      regle: regleRefus(dec.motif), resultat: 'refuse',
      details: detailsJournal({ ...base, motif: dec.motif, abonnements: etat.abonnements }), membreId: etat.membreId,
    })
    await deps.alerter(texteAlerteEquipe({
      action: d.action, motif: dec.motif, telegramId: d.telegramId, email: etat.email, abonnements: etat.abonnements,
      precision: dec.motif === 'prix_reference_absent' ? etat.absencePrixReference ?? null : null,
    }))
    const transmise = await deps.transmettre(`Agent du Cockpit : ${nomGeste(d.action)} demandé, rien n'a été fait (${LIBELLES_MOTIF[dec.motif]}). À régler par l'équipe.`)
    return { texte: texteRefusAuMembre(dec.motif, { nbDoublons: dec.nbDoublons, transmise }), equipe: !transmise, fait: false, motif: dec.motif }
  }
  const issue = await deps.agir({
    prixForfait: dec.prixForfait,
    details: detailsJournal({ ...base, abonnements: etat.abonnements }),
  })
  if (!issue.fait) {
    // Le geste existant a refuse a la relecture ou Stripe a echoue : il a journalise ; l'equipe est prevenue.
    await deps.alerter(`Agent du Cockpit : ${nomGeste(d.action)} demandé par un membre (Telegram ${masque(String(d.telegramId))}), le geste n'a pas abouti chez Stripe. Rien n'a été modifié. Voir le journal des gestes (demande ${demandeId}).`)
  }
  return issue
}

/**
 * Une demande que le bot ne peut pas preparer (doublon, geste ambigu, sens
 * montant sans prix de reference) : journal 'refuse' de l'agent du cockpit,
 * alerte, fil Support en attente. Une seule fois par jour et par demande
 * (idDemande avec le jour de Paris) : redemander ne realerte pas l'equipe.
 * Renvoie vrai si la demande est (ou etait deja) transmise.
 */
export async function signalerDemandeImpossible(
  d: DemandeGeste & { motif: MotifRefusCockpit; nbDoublons?: number; precision?: string | null },
  o: { jour: string; abonnements: readonly AbonnementResume[]; email: string | null; membreId: string | null },
  deps: Pick<DependancesExecuteur, 'journaliserRefus' | 'alerter' | 'transmettre'> & { dejaSignale: (demandeId: string) => Promise<boolean> },
): Promise<boolean> {
  const demandeId = idDemande(d, o.jour)
  if (await deps.dejaSignale(demandeId)) return true
  await deps.journaliserRefus({
    regle: regleRefus(d.motif), resultat: 'refuse', membreId: o.membreId,
    details: detailsJournal({ demandeId, source: d.source, etape: 'preparation', motif: d.motif, abonnements: o.abonnements }),
  })
  await deps.alerter(texteAlerteEquipe({ action: d.action, motif: d.motif, telegramId: d.telegramId, email: o.email, abonnements: o.abonnements, precision: d.precision ?? null }))
  return deps.transmettre(`Agent du Cockpit : ${nomGeste(d.action)} demandé, rien n'a été fait (${LIBELLES_MOTIF[d.motif]}). À régler par l'équipe.`)
}

/** La date du jour a Paris (AAAA-MM-JJ), pour la cle d'un signalement. */
export function jourParisDe(ms: number): string {
  return new Intl.DateTimeFormat('fr-CA', { timeZone: 'Europe/Paris', year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date(ms))
}

/** Pour l'essai a blanc : une echeance lisible. */
export function echeance(a: Pick<AbonnementResume, 'finPeriode'>): string {
  return a.finPeriode ? formaterDateFr(a.finPeriode) : 'non lue'
}
