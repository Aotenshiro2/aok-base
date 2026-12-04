// Acces broker au Live Club (affiliation RaiseFx, 29/09). Melanie colle des
// emails dans le cockpit (formulaire ou agent) : chacun recoit 6 mois
// d'acces a partir du jour de l'ajout (depuis le 29/10 : la duree demandee,
// de 1 a 24 mois, 6 par defaut ; source = le broker), UNE SEULE FOIS (index unique
// (lower(email), motif), migration 20260929200100 : une ligne, meme retiree
// ou terminee, bloque un second acces). L'email part de support@ avec le
// lien personnel vers le bot ; l'entree suit le meme parcours qu'un abonne.
//
// Appele par POST /api/cockpit/liveclub/acces (acteur 'cockpit:<uuid>') et
// par l'action 'acces_broker' de l'agent du cockpit (acteur 'agent:<qui>').
//
// (04/12, Brice option A du 17/11) MOTIF 'formation' : le Live Club inclus
// avec la formation. Meme table, meme parcours (invitation, bot, rappel J-7,
// sortie sans ban, message de fin), trois differences :
// - la duree (MOIS_ACCES_FORMATION, 3) part de la PREMIERE ENTREE dans le
//   groupe (demarrerAccesALEntree, appele quand le bot accepte la demande
//   d'adhesion), pas du jour de l'ajout ;
// - jusqu'a cette entree, jusquau = entrer_avant (JOURS_ENTREE_FORMATION
//   jours apres l'ajout) : passe cette date sans entree, l'acces s'eteint
//   sans sortie ni message ;
// - pas de broker, pas de lots, pas de commission (source vide).
// Migration 20261204160000 (motif, mois_a_l_entree, entrer_avant, entre_le).

import { prisma } from '@/lib/db'
import { journaliserGesteLiveClub } from '@/lib/stripe-actions'
import { cleStripeLecture, JOURS_ENTREE_FORMATION, lienBot, MOIS_ACCES_BROKER, MOIS_ACCES_FORMATION } from './config'
import { creerJeton, jetonExistant } from './jetons'
import { emailAccesBroker, emailAccesFormation } from './emails'
import { abonnementsLiveClubParEmail } from './stripe'
import { adresseEnvoi } from './adresse-envoi'
import {
  abonnementOuvreLeGroupe, dateIso, joursEntre, messageErreur, normaliserEmail, reglesAcces, relationAbsente, type MotifAcces,
} from './pur'

export const MAX_EMAILS_PAR_LOT = 50

/**
 * Ce qui manque pour accorder un acces broker, ou null si tout est la. Un
 * acces n'est pas renouvelable : l'accorder alors que l'email ne peut pas
 * partir le brulerait sans que la personne le sache. Les deux surfaces
 * (route du cockpit, carte de l'agent) refusent donc AVANT, sur ce message.
 */
export function prerequisAccesBroker(): string | null {
  const manque: string[] = []
  if (!(process.env.RESEND_API_KEY_LIVECLUB?.trim() || process.env.RESEND_API_KEY?.trim())) {
    manque.push('RESEND_API_KEY_LIVECLUB (ou RESEND_API_KEY)')
  }
  if (!cleStripeLecture()) manque.push('STRIPE_READ_KEY_MELANIE (ou STRIPE_AGENT_KEY_MELANIE)')
  return manque.length
    ? `Accès broker impossible pour l'instant, rien n'a été accordé : ${manque.join(' et ')} absente(s) du projet journal.`
    : null
}

export type ResultatAccesBroker = {
  /** L'email tel que traite (minuscules), ou tel que colle s'il est invalide. */
  email: string
  resultat: 'accorde' | 'deja_accorde' | 'deja_abonne' | 'invalide' | 'echec'
  /** 'YYYY-MM-DD' : fin de l'acces accorde, ou de l'acces deja accorde. */
  jusquau?: string
  /** accorde seulement : l'email d'invitation est-il parti ? */
  emailEnvoye?: boolean
  /**
   * (04/12) accorde seulement, formation : l'email a deja un acces broker en
   * cours ; les mois de la formation partent le lendemain de sa fin, sans
   * invitation (la personne a deja la sienne). jusquau = fin de la formation.
   */
  enchaine?: boolean
  /**
   * accorde seulement : l'acces existait deja (rien n'est prolonge), mais son
   * invitation n'etait jamais partie ; ce collage l'a renvoyee (ou retentee).
   */
  renvoi?: boolean
  /** echec, ou accorde sans email : pourquoi (sans donnee personnelle). */
  erreur?: string
}

/**
 * Un lot d'emails -> un resultat par email, dans l'ordre (doublons du lot
 * retires). Jette seulement si le lot est vide ou depasse 50.
 */
export async function accorderAccesBroker(
  emails: string[],
  options: {
    acteur: string
    note?: string | null
    /**
     * (29/10) Duree en mois entiers, de 1 a MOIS_ACCES_MAX (Brice : « la
     * periode que l'on voulait »). Absente = MOIS_ACCES_BROKER (6).
     */
    mois?: number
    /** (29/10) Le broker (partenaire_id). Absent = 'raisefx', comme avant. Ignore pour le motif formation. */
    source?: string
    /**
     * (04/12) 'broker' (defaut, comme avant) ou 'formation' : le Live Club
     * inclus avec la formation, MOIS_ACCES_FORMATION mois (sauf `mois`) qui
     * partent de la premiere entree dans le groupe.
     */
    motif?: MotifAcces
  },
): Promise<ResultatAccesBroker[]> {
  if (!Array.isArray(emails) || emails.length === 0) throw new Error('Aucun email a traiter.')
  if (emails.length > MAX_EMAILS_PAR_LOT) throw new Error(`${MAX_EMAILS_PAR_LOT} emails au plus par lot.`)
  const note = options.note?.trim().slice(0, 500) || null
  const motif: MotifAcces = options.motif === 'formation' ? 'formation' : 'broker'
  const mois = options.mois ?? (motif === 'formation' ? MOIS_ACCES_FORMATION : MOIS_ACCES_BROKER)
  if (!Number.isInteger(mois) || mois < 1 || mois > MOIS_ACCES_MAX) throw new Error(`Durée d'accès invalide (${mois} mois) : de 1 à ${MOIS_ACCES_MAX}.`)
  const source = motif === 'formation'
    ? null
    : /^[a-z0-9]{2,40}$/.test(options.source ?? '') ? (options.source as string) : SOURCE_DEFAUT

  // D'abord le tri (invalides, doublons du lot), dans l'ordre du collage.
  const vus = new Set<string>()
  const resultats: (ResultatAccesBroker | null)[] = []
  const aTraiter: { rang: number; email: string }[] = []
  for (const brut of emails) {
    const email = normaliserEmail(brut)
    if (!email) {
      resultats.push({ email: String(brut ?? '').trim().slice(0, 254), resultat: 'invalide' })
      continue
    }
    if (vus.has(email)) continue
    vus.add(email)
    aTraiter.push({ rang: resultats.length, email })
    resultats.push(null)
  }

  // Puis les acces, CONCURRENCE_LOT a la fois : 50 adresses une par une
  // (base, Stripe, Resend) frolent la limite de duree d'une fonction. Pas
  // plus de 2 a la fois : Resend limite a quelques envois par seconde.
  let suivant = 0
  const ouvrier = async () => {
    while (suivant < aTraiter.length) {
      const { rang, email } = aTraiter[suivant++]
      try {
        resultats[rang] = await accorderUn(email, options.acteur, note, mois, source, motif)
      } catch (err) {
        resultats[rang] = { email, resultat: 'echec', erreur: messageErreur(err) }
      }
    }
  }
  await Promise.all(Array.from({ length: Math.min(CONCURRENCE_LOT, aTraiter.length) }, ouvrier))
  return resultats.filter((r): r is ResultatAccesBroker => r !== null)
}

const CONCURRENCE_LOT = 2
/** Le broker des acces d'avant le 29/10 (formulaire du cockpit, carte acces_broker sans broker). */
const SOURCE_DEFAUT = 'raisefx'
/** = MOIS_ACCES_MAX de repartition/pur.ts (verifier-repartition.mjs). */
const MOIS_ACCES_MAX = 24

async function accorderUn(
  email: string, acteur: string, note: string | null, mois: number, source: string | null, motif: MotifAcces,
): Promise<ResultatAccesBroker> {
  const regles = reglesAcces(motif)
  // 1. Non renouvelable : une ligne broker existe deja (active ou non). Une
  //    exception : l'acces est en cours mais son invitation n'est jamais
  //    partie (Resend en panne, table des jetons absente) et personne ne l'a
  //    encore utilise. Recoller l'email RENVOIE alors l'invitation, sans
  //    rien prolonger : sinon les 6 mois s'ecoulent sans que la personne
  //    puisse entrer, et Melanie n'a aucun autre moyen de la relancer.
  try {
    const deja = await prisma.$queryRaw<LigneAccesExistant[]>`
      select acces_id, jusquau,
        (retire_le is null and sorti_le is null and jusquau >= current_date
          and invite_envoyee_le is null and telegram_id is null) as a_relancer
      from public.cockpit_liveclub_acces
      where lower(email) = ${email} and motif = ${motif}
      limit 1`
    if (deja[0]) {
      const jusquau = dateIso(deja[0].jusquau)
      if (!deja[0].a_relancer) return { email, resultat: 'deja_accorde', jusquau }
      // (31/10) Le renvoi part a l'adresse d'envoi (envoyerInvitation, adresse-envoi.ts) :
      // l'adresse de l'acces reste celle du jeton.
      const envoi = await envoyerInvitation(deja[0].acces_id, email, jusquau)
      if (envoi.deja) return { email, resultat: 'deja_accorde', jusquau }
      await journaliserGesteLiveClub(
        {
          geste: 'invitation', resultat: envoi.emailEnvoye ? 'fait' : 'echec', regle: regles.renvoi,
          details: { acces_id: deja[0].acces_id, jusquau },
        },
        { telegramId: null, acteur },
      )
      return {
        email, resultat: 'accorde', jusquau, renvoi: true, emailEnvoye: envoi.emailEnvoye,
        ...(envoi.erreur ? { erreur: envoi.erreur } : {}),
      }
    }
  } catch (err) {
    return { email, resultat: 'echec', erreur: erreurBase(err) }
  }

  // 2. Deja abonne : on n'accorde pas (l'acces ne servirait qu'une fois, et
  //    le brulerait). Stripe illisible = echec, a refaire plus tard.
  try {
    const abonnements = await abonnementsLiveClubParEmail(email)
    if (abonnements.some(abonnementOuvreLeGroupe)) return { email, resultat: 'deja_abonne' }
  } catch (err) {
    return { email, resultat: 'echec', erreur: `Stripe illisible, rien n'a ete accorde : ${messageErreur(err)}` }
  }

  // 3. L'acces. on conflict = une course avec un autre lot : deja accorde.
  //    (04/12) Formation : la duree attend la premiere entree (mois_a_l_entree),
  //    jusquau = la date limite pour entrer (entrer_avant).
  let accesId: string
  let jusquau: string
  // (04/12) Formation sur un email qui a deja un acces broker en cours : la
  //    personne est (ou sera) dans le groupe par le broker, une premiere
  //    entree ne viendrait jamais. Les mois de la formation prennent le
  //    relais le lendemain de la fin du broker, deja demarres (entre_le
  //    pose), sans invitation. Lecture ratee = echec, a refaire.
  let relais: { jusquau: Date; telegram_id: bigint | null } | null = null
  if (motif === 'formation') {
    try {
      const b = await prisma.$queryRaw<{ jusquau: Date; telegram_id: bigint | null }[]>`
        select jusquau, telegram_id from public.cockpit_liveclub_acces
        where lower(email) = ${email} and motif = 'broker'
          and retire_le is null and sorti_le is null and jusquau >= current_date
        order by jusquau desc
        limit 1`
      relais = b[0] ?? null
    } catch (err) {
      return { email, resultat: 'echec', erreur: erreurBase(err) }
    }
  }
  try {
    const lignes = relais
      ? await prisma.$queryRaw<{ acces_id: string; jusquau: Date }[]>`
      insert into public.cockpit_liveclub_acces (email, motif, source, debut, jusquau, mois_a_l_entree, entrer_avant, entre_le, telegram_id, pose_par, note)
      values (${email}, 'formation', null, ${relais.jusquau}::date + 1,
              (${relais.jusquau}::date + 1 + make_interval(months => ${mois}::int))::date, ${mois}::smallint,
              current_date + ${JOURS_ENTREE_FORMATION}::int, now(), ${relais.telegram_id}::bigint, ${acteur}, ${note})
      on conflict do nothing
      returning acces_id, jusquau`
      : motif === 'formation'
      ? await prisma.$queryRaw<{ acces_id: string; jusquau: Date }[]>`
      insert into public.cockpit_liveclub_acces (email, motif, source, debut, jusquau, mois_a_l_entree, entrer_avant, pose_par, note)
      values (${email}, 'formation', null, current_date,
              current_date + ${JOURS_ENTREE_FORMATION}::int, ${mois}::smallint,
              current_date + ${JOURS_ENTREE_FORMATION}::int, ${acteur}, ${note})
      on conflict do nothing
      returning acces_id, jusquau`
      : await prisma.$queryRaw<{ acces_id: string; jusquau: Date }[]>`
      insert into public.cockpit_liveclub_acces (email, motif, source, debut, jusquau, pose_par, note)
      values (${email}, 'broker', ${source}, current_date,
              (current_date + make_interval(months => ${mois}::int))::date, ${acteur}, ${note})
      on conflict do nothing
      returning acces_id, jusquau`
    if (!lignes[0]) return { email, resultat: 'deja_accorde' }
    accesId = lignes[0].acces_id
    jusquau = dateIso(lignes[0].jusquau)
  } catch (err) {
    return { email, resultat: 'echec', erreur: erreurBase(err) }
  }

  // 4. Le jeton et l'email. L'acces reste accorde meme si l'email ne part
  //    pas : invite_envoyee_le reste vide, et recoller l'email le renverra.
  const { emailEnvoye, erreur } = relais
    ? { emailEnvoye: false, erreur: undefined as string | undefined }
    : await envoyerInvitation(accesId, email, jusquau, mois)

  await journaliserGesteLiveClub(
    {
      geste: 'acces_broker', resultat: 'fait', regle: regles.octroi,
      details: {
        acces_id: accesId, jusquau, mois, source, email_envoye: emailEnvoye,
        ...(relais
          ? { motif, demarre: 'apres_le_broker', fin_broker: dateIso(relais.jusquau) }
          : motif === 'formation' ? { motif, entrer_avant: jusquau, demarre: 'a_la_premiere_entree' } : {}),
      },
    },
    { telegramId: null, acteur },
  )
  return { email, resultat: 'accorde', jusquau, emailEnvoye, ...(relais ? { enchaine: true } : {}), ...(erreur ? { erreur } : {}) }
}

type LigneAccesExistant = { acces_id: string; jusquau: Date; a_relancer: boolean }

/**
 * Envoie l'invitation d'un acces broker. invite_envoyee_le est RESERVE avant
 * l'envoi, en un update atomique (deux collages simultanes n'envoient qu'un
 * email), et rendu vide si l'envoi echoue. deja = un autre appel a envoye,
 * ou l'acces n'est plus a relancer (utilise, retire, sorti). Le jeton,
 * valable jusqu'a la fin de l'acces, est reutilise s'il existe deja.
 *
 * (31/10) L'email part a l'adresse d'ENVOI (adresseEnvoi, adresse-envoi.ts :
 * le choix du membre dans Mon espace, sinon l'adresse de contact de l'acces,
 * sinon `email`), rendue dans `destination`. Le jeton garde l'adresse de
 * l'ACCES (`email`), celle du broker : c'est elle que le bot relie au compte
 * Telegram a l'entree.
 */
export async function envoyerInvitation(
  accesId: string, email: string, jusquau: string, mois?: number,
): Promise<{ emailEnvoye: boolean; deja?: boolean; erreur?: string; destination?: string }> {
  // (04/12) Le motif de la ligne choisit l'email : un acces formation dit
  // « votre formation comprend 3 mois », et `jusquau` y est la date limite
  // pour entrer (la ligne n'a pas encore de telegram_id, donc pas d'entree).
  let reserve: { acces_id: string; motif: string; mois_a_l_entree: number | null }[]
  try {
    reserve = await prisma.$queryRaw<{ acces_id: string; motif: string; mois_a_l_entree: number | null }[]>`
      update public.cockpit_liveclub_acces set invite_envoyee_le = now()
      where acces_id = ${accesId}::uuid and invite_envoyee_le is null and telegram_id is null
        and retire_le is null and sorti_le is null
      returning acces_id, motif, mois_a_l_entree`
  } catch (err) {
    return { emailEnvoye: false, erreur: `Acces accorde, invitation pas preparee : ${messageErreur(err)}` }
  }
  if (!reserve[0]) return { emailEnvoye: false, deja: true }

  let erreur: string
  try {
    const jeton = (await jetonExistant({ accesId, usage: 'entree' }))
      ?? await creerJeton({ usage: 'entree', accesId, email }, joursEntre(new Date(), jusquau) + 1)
    const destination = (await adresseEnvoi({ emailIdentite: email, accesId })) ?? email
    const envoi = reserve[0].motif === 'formation'
      ? await emailAccesFormation(destination, lienBot(jeton), jusquau, reserve[0].mois_a_l_entree ?? mois ?? MOIS_ACCES_FORMATION)
      : await emailAccesBroker(destination, lienBot(jeton), jusquau, mois)
    if (envoi.ok) return { emailEnvoye: true, destination }
    erreur = `Acces accorde, email pas parti : ${envoi.erreur}`
  } catch (err) {
    erreur = `Acces accorde, invitation pas preparee : ${messageErreur(err)}`
  }
  try {
    await prisma.$executeRaw`
      update public.cockpit_liveclub_acces set invite_envoyee_le = null where acces_id = ${accesId}::uuid`
  } catch (err) {
    console.warn(`[liveclub/acces] reservation d'invitation pas rendue : ${messageErreur(err)}`)
  }
  return { emailEnvoye: false, erreur }
}

/**
 * (04/12) La PREMIERE ENTREE dans le groupe d'un acces formation : appelee
 * quand le bot vient d'accepter la demande d'adhesion (bot-membre.ts), avec
 * l'acces qui a ouvert le droit. Demarre en un update atomique les acces qui
 * attendent leur entree (mois_a_l_entree pose, entre_le vide, date limite pas
 * depassee) de ce compte : debut = aujourd'hui, jusquau = aujourd'hui +
 * mois_a_l_entree mois, telegram_id pose s'il manquait (entree par l'email
 * rattache, sans le lien personnel). Un acces broker, ou deja demarre, n'est
 * pas touche. Rend la fin posee, ou null. Ne jette pas : une ecriture ratee
 * laisse l'acces en attente, et la prochaine entree le demarre.
 */
export async function demarrerAccesALEntree(accesId: string | null | undefined, telegramId: number): Promise<string | null> {
  if (!Number.isSafeInteger(telegramId)) return null
  // (04/12) Une formation enchainee apres un broker pas encore entre : elle
  // recoit le compte Telegram de l'entree, pour sa propre fin plus tard.
  if (accesId) {
    try {
      await prisma.$executeRaw`
        update public.cockpit_liveclub_acces f set telegram_id = ${telegramId}::bigint
        from public.cockpit_liveclub_acces b
        where b.acces_id::text = ${accesId}::text and f.acces_id <> b.acces_id
          and lower(f.email) = lower(b.email) and f.motif = 'formation'
          and f.telegram_id is null and f.entre_le is not null
          and f.retire_le is null and f.sorti_le is null`
    } catch (err) {
      console.warn(`[liveclub/acces] formation enchainee sans compte pour u${telegramId} : ${messageErreur(err)}`)
    }
  }
  try {
    const lignes = await prisma.$queryRaw<{ acces_id: string; jusquau: Date }[]>`
      update public.cockpit_liveclub_acces
      set entre_le = now(), debut = current_date,
          jusquau = (current_date + make_interval(months => mois_a_l_entree::int))::date,
          telegram_id = coalesce(telegram_id, ${telegramId}::bigint)
      where mois_a_l_entree is not null and entre_le is null
        and retire_le is null and sorti_le is null and jusquau >= current_date
        and (telegram_id = ${telegramId}::bigint or (${accesId ?? null}::text is not null and acces_id::text = ${accesId ?? null}::text))
      returning acces_id::text as acces_id, jusquau`
    if (!lignes[0]) return null
    const jusquau = dateIso(lignes[0].jusquau)
    for (const l of lignes) {
      await journaliserGesteLiveClub(
        { geste: 'acces_broker', resultat: 'fait', regle: 'formation_demarre', details: { acces_id: l.acces_id, jusquau: dateIso(l.jusquau) } },
        { telegramId, acteur: 'bot:membre' },
      ).catch(err => console.warn(`[liveclub/acces] demarrage pas journalise : ${messageErreur(err)}`))
    }
    return jusquau
  } catch (err) {
    console.warn(`[liveclub/acces] acces formation pas demarre pour u${telegramId} : ${messageErreur(err)}`)
    return null
  }
}

function erreurBase(err: unknown): string {
  return relationAbsente(err)
    ? 'Table cockpit_liveclub_acces absente (migration 20260929200100 pas appliquee).'
    : messageErreur(err)
}
