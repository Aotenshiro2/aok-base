// (05/12, Brice) Les IDENTITES RELIEES d'un membre, lues en base (lecture
// seule) : la regle est dans doublons-abonnements-pur.ts. Deux lecteurs :
// - le bot des membres (actions-membre.ts) : identitesRelieesDuMembre, pour
//   voir TOUS les abonnements du membre qui ecrit (rattachements retires
//   compris, ses autres emails, ses autres clients Stripe) ;
// - l'alerte du matin des doublons (passage.ts) et son essai a blanc
//   (scripts/doublons-abonnements-a-blanc.mjs) : lireLiensIdentites, tous les
//   liens d'un coup, pour regrouper les abonnements par personne.

import { prisma } from '@/lib/db'
import { messageErreur } from './pur'
import {
  identitesReliees, membresDesRattachements,
  type IdentitesReliees, type LiensIdentites, type LigneRattachementIdentite,
} from './doublons-abonnements-pur'

/** Bornes d'une lecture par membre (une fiche mal fusionnee ne fait pas exploser le bot). */
const MAX_LIGNES_PAR_MEMBRE = 50

/**
 * Les identites reliees du membre qui ecrit : tous les rattachements de son
 * compte Telegram (retires compris), ceux de leurs membre_id, les emails de
 * cockpit_membre_emails et les clients de cockpit_abonnements de ces
 * membre_id. null si la base ne repond pas : l'appelant garde la lecture
 * d'avant (le rattachement actif seul). Ne jette pas.
 */
export async function identitesRelieesDuMembre(r: { telegram_id: bigint | number; membre_id: string | null }): Promise<IdentitesReliees | null> {
  try {
    const tid = typeof r.telegram_id === 'bigint' ? r.telegram_id : BigInt(r.telegram_id)
    const parCompte = await prisma.$queryRaw<LigneRattachementIdentite[]>`
      select telegram_id, membre_id::text as membre_id, client_stripe, compte, email
      from public.cockpit_liveclub_rattachements
      where telegram_id = ${tid}
      order by lie_le desc
      limit ${MAX_LIGNES_PAR_MEMBRE}`
    const membres = membresDesRattachements([...parCompte, { membre_id: r.membre_id }])
    if (membres.length === 0) return identitesReliees({ rattachements: parCompte })
    const parMembre = await prisma.$queryRaw<LigneRattachementIdentite[]>`
      select telegram_id, membre_id::text as membre_id, client_stripe, compte, email
      from public.cockpit_liveclub_rattachements
      where membre_id::text = any(${membres}::text[])
      order by lie_le desc
      limit ${MAX_LIGNES_PAR_MEMBRE}`
    const emailsMembres = await prisma.$queryRaw<{ email: string | null }[]>`
      select email from public.cockpit_membre_emails
      where membre_id::text = any(${membres}::text[])
      order by principal desc, email
      limit ${MAX_LIGNES_PAR_MEMBRE}`
    const abonnementsMembres = await prisma.$queryRaw<{ client_stripe: string | null; compte: string | null }[]>`
      select client_stripe, compte from public.cockpit_abonnements
      where membre_id::text = any(${membres}::text[]) and client_stripe is not null
      limit ${MAX_LIGNES_PAR_MEMBRE}`
    return identitesReliees({ rattachements: [...parCompte, ...parMembre], emailsMembres, abonnementsMembres })
  } catch (err) {
    console.warn(`[liveclub/identites] identites reliees illisibles : ${messageErreur(err).slice(0, 160)}`)
    return null
  }
}

/**
 * Tous les liens connus en base, pour regrouper les abonnements par personne
 * (alerte du matin, essai a blanc). Lecture seule. Jette si la base ne
 * repond pas : l'appelant n'envoie alors rien.
 */
export async function lireLiensIdentites(): Promise<Omit<LiensIdentites, 'emailsClients'>> {
  const rattachements = await prisma.$queryRaw<LigneRattachementIdentite[]>`
    select telegram_id, membre_id::text as membre_id, client_stripe, compte, email
    from public.cockpit_liveclub_rattachements`
  const emailsMembres = await prisma.$queryRaw<{ membre_id: string | null; email: string | null }[]>`
    select membre_id::text as membre_id, email from public.cockpit_membre_emails`
  const abonnementsMembres = await prisma.$queryRaw<{ membre_id: string | null; client_stripe: string | null; compte: string | null }[]>`
    select membre_id::text as membre_id, client_stripe, compte from public.cockpit_abonnements
    where client_stripe is not null and membre_id is not null`
  return { rattachements, emailsMembres, abonnementsMembres }
}

/** Le prenom d'une des fiches (cockpit_membres_etat), ou null. Ne jette pas. */
export async function prenomDesMembres(membres: readonly string[]): Promise<string | null> {
  if (membres.length === 0) return null
  try {
    const lignes = await prisma.$queryRaw<{ prenom: string | null }[]>`
      select prenom from public.cockpit_membres_etat
      where membre_id::text = any(${[...membres]}::text[]) and prenom is not null and prenom <> ''
      limit 1`
    return lignes[0]?.prenom ?? null
  } catch (err) {
    console.warn(`[liveclub/identites] prenom illisible : ${messageErreur(err).slice(0, 120)}`)
    return null
  }
}
