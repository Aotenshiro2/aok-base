// (01/12, Brice) La REPRISE EN LIBRE-SERVICE d'une pause du Live Club : le
// membre leve lui-meme sa pause depuis le bot (bouton « Reprendre » ou outil
// proposer_reprise), apres une carte qui annonce la date et le montant de son
// prochain prelevement, puis un clic sur Confirmer (meme modele que Arreter).
//
// Regles (orchestre, 01/12, reversibles) :
// - le bouton n'existe que pendant une pause posee sur son seul abonnement vivant ;
// - pause COMMENCEE (pauseEffective) : prelevement IMMEDIAT, le cycle repart le
//   jour de la reprise (billing_cycle_anchor=now, sans prorata), sinon il
//   reprendrait le groupe gratuitement jusqu'a l'echeance d'origine. Carte
//   refusee : rien ne change, la pause reste (payment_behavior=error_if_incomplete) ;
// - pause PREVUE, pas encore commencee (sa periode payee court encore) : la
//   pause est annulee, rien n'est preleve maintenant, le prelevement se fait a
//   la fin de la periode payee, comme sans pause ;
// - un impaye (statut past_due ou unpaid, ou une facture ouverte) : refus,
//   c'est l'equipe (demander_un_humain) ;
// - une pause posee hors du bot sans date de fin payee (pauseADater), un arret
//   programme ou un changement de formule prevu : refus, l'equipe ou le geste
//   a annuler d'abord.
// Le montant annonce est lu sur SON abonnement (apercu de la prochaine
// facture, sinon le prix des items s'il n'a aucune remise) : rien d'invente.
// Module pur : aucune base, aucun reseau (scripts/verifier-reprise-pause.mjs).

import { type AbonnementResume, formaterDateFr, formaterMontant, statutDonneDroit } from './pur'
import { refusPendantChangement } from './changement-formule-pur'

export type MontantReprise = { centimes: number; devise: string }

/** callback_data du bouton « Reprendre » du menu (<= 64 octets). */
export const BOUTON_REPRENDRE = { texte: 'Reprendre', data: 'm:reprise' } as const

/**
 * Le bouton « Reprendre » se montre-t-il ? Seulement pendant une pause :
 * un seul abonnement vivant (plusieurs = l'equipe), et une pause posee dessus
 * (prevue ou commencee).
 */
export function repriseVisible(abonnements: readonly AbonnementResume[]): boolean {
  const vivants = abonnements.filter(a => statutDonneDroit(a.statut))
  return vivants.length === 1 && vivants[0].pauseActive
}

/** 'immediat' : pause commencee, prelevement le jour du clic. 'pause_prevue' : pause annulee avant son debut. */
export type ModeReprise = 'immediat' | 'pause_prevue'

export type MotifRefusReprise =
  | 'pas_de_pause' | 'impaye' | 'pause_a_dater' | 'arret_prevu' | 'changement_prevu'
  | 'montant_inconnu' | 'fin_inconnue'

export type DecisionReprise =
  | {
    ok: true
    mode: ModeReprise
    /** Date du prochain prelevement (ISO) : maintenant, ou la fin de la periode payee. */
    prelevementLe: string
    montant: MontantReprise
    /** Le texte de la carte, avant le clic Confirmer. */
    resume: string
  }
  | {
    ok: false
    motif: MotifRefusReprise
    raison: string
    /** Seule l'equipe peut regler ce cas (demander_un_humain, bouton « Contacter l'equipe »). */
    equipe?: true
    /** Lecture incomplete (fin de periode absente) : traite comme une panne par l'appelant. */
    panne?: true
  }

/** Un impaye pendant la pause : statut past_due ou unpaid, ou au moins une facture ouverte a regler. */
export function impayePendantPause(a: Pick<AbonnementResume, 'statut'>, facturesOuvertes: number): boolean {
  return a.statut === 'past_due' || a.statut === 'unpaid' || facturesOuvertes > 0
}

/** Le montant en clair, « 99,00 € ». */
export function montantFr(m: MontantReprise): string {
  return formaterMontant(m.centimes, m.devise)
}

export const RAISON_PAS_DE_PAUSE = `Aucune pause n'est en cours sur ton abonnement : il continue normalement, rien à reprendre.`
export const RAISON_IMPAYE = `Un paiement est resté en attente sur ton abonnement, donc je ne peux pas reprendre ta pause d'ici : c'est l'équipe qui va regarder avec toi.`
export const RAISON_PAUSE_A_DATER = `Ta pause a été posée à la main par l'équipe : pour la lever, c'est elle qui s'en occupe.`
export const RAISON_MONTANT_INCONNU = `Je n'arrive pas à lire le montant de ton prochain prélèvement, et je ne veux pas te l'annoncer au hasard : c'est l'équipe qui va reprendre ta pause avec toi.`

/**
 * La decision, sur l'abonnement vivant du membre (deja choisi par
 * l'appelant), le nombre de factures ouvertes et le montant lu. L'impaye
 * passe avant tout le reste : meme une pause pas encore commencee ne se leve
 * pas d'ici avec une facture en attente.
 */
export function decisionReprise(
  a: AbonnementResume,
  o: { facturesOuvertes: number; montant: MontantReprise | null; maintenantMs: number },
): DecisionReprise {
  if (!a.pauseActive) return { ok: false, motif: 'pas_de_pause', raison: RAISON_PAS_DE_PAUSE }
  if (impayePendantPause(a, o.facturesOuvertes)) return { ok: false, motif: 'impaye', equipe: true, raison: RAISON_IMPAYE }
  if (a.pauseADater) return { ok: false, motif: 'pause_a_dater', equipe: true, raison: RAISON_PAUSE_A_DATER }
  if (a.arretPrevu) {
    return {
      ok: false, motif: 'arret_prevu',
      raison: `Un arrêt est programmé sur ton abonnement. Pour reprendre, annule d'abord l'arrêt (bouton « Annuler un arrêt prévu »), puis appuie sur « Reprendre ».`,
    }
  }
  if (a.formule) {
    const bloque = refusPendantChangement(a.formule, 'pause', o.maintenantMs)
    if (bloque) {
      return { ok: false, motif: 'changement_prevu', equipe: true, raison: `Un changement de formule est prévu sur ton abonnement : pour reprendre ta pause en même temps, c'est l'équipe qui s'en occupe.` }
    }
  }
  if (!o.montant) return { ok: false, motif: 'montant_inconnu', equipe: true, raison: RAISON_MONTANT_INCONNU }
  const montant = montantFr(o.montant)

  if (a.pauseEffective) {
    const prelevementLe = new Date(o.maintenantMs).toISOString()
    return {
      ok: true, mode: 'immediat', prelevementLe, montant: o.montant,
      resume: `Tu confirmes la reprise de ton abonnement ?\n\n`
        + `Ta pause s'arrête aujourd'hui. Ton prochain prélèvement, de ${montant}, se fait tout de suite, aujourd'hui ${formaterDateFr(prelevementLe)}, `
        + `et ton abonnement repart à partir de cette date. Dès que le paiement est passé, je te redonne ton lien du groupe.`,
    }
  }
  if (!a.finPeriode) return { ok: false, motif: 'fin_inconnue', panne: true, raison: '' }
  return {
    ok: true, mode: 'pause_prevue', prelevementLe: a.finPeriode, montant: o.montant,
    resume: `Tu confirmes l'annulation de ta pause ?\n\n`
      + `Ta pause n'a pas encore commencé : elle est annulée, et tu gardes le groupe. `
      + `Ton prochain prélèvement, de ${montant}, se fera le ${formaterDateFr(a.finPeriode)}, comme sans pause.`,
  }
}

/** Ce que l'execution renvoie au texte final (stripe.ts, reprendreApresPause). */
export type IssueReprise = {
  mode: ModeReprise
  /** Prochain prelevement (pause_prevue) ou debut du nouveau cycle (immediat), ISO, si Stripe le donne. */
  date: string | null
  /** Montant encaisse a la reprise (immediat), lu sur la facture payee. */
  paye: MontantReprise | null
}

/** Le texte apres le clic, quand Stripe a accepte. */
export function texteRepriseFaite(i: IssueReprise): string {
  if (i.mode === 'pause_prevue') {
    return `C'est fait, ta pause est annulée. Ton abonnement continue normalement${i.date ? `, prochain prélèvement le ${formaterDateFr(i.date)}` : ''}, et tu gardes le groupe.`
  }
  return `C'est fait, ta pause est terminée${i.paye ? ` : ${montantFr(i.paye)} ont été prélevés aujourd'hui` : ''}. `
    + `Ton abonnement repart à partir d'aujourd'hui${i.date ? `, prochain renouvellement le ${formaterDateFr(i.date)}` : ''}.`
}

/** Carte refusee (ou une authentification demandee) : la pause reste, le portail carte ou l'equipe. */
export function texteRepriseCarteRefusee(urlPortailCarte: string): string {
  return `Le paiement n'est pas passé, donc rien n'a changé : ta pause continue, et rien n'a été prélevé.\n\n`
    + `Tu peux mettre à jour ta carte ici : ${urlPortailCarte} (connexion avec l'email de ton paiement), puis réappuyer sur « Reprendre ». `
    + `Ou appuie sur « Contacter l'équipe » : elle te répond ici.`
}

/**
 * Une erreur Stripe d'un paiement refuse a la reprise : statut HTTP 402, ou
 * type card_error (refus de la banque, 3D Secure demande avec
 * error_if_incomplete, aucun moyen de paiement).
 */
export function estRefusDePaiement(e: { statut?: number | null; typeErreur?: string | null } | null | undefined): boolean {
  if (!e) return false
  return e.statut === 402 || e.typeErreur === 'card_error'
}
