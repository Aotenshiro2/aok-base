// (05/12) La REPONSE d'un relais d'accueil a ses relances, en texte libre :
// lecture des relances ouvertes, note sur le membre, fermeture de la relance,
// reponse « Noté ». Regles et textes dans relais-reponse-pur.ts.
//
// Appele par le bot des membres (bot-membre.ts) :
// - traiterReponseRelais, sur un texte prive, AVANT le parcours du texte libre
//   (donc avant la phrase d'attente d'un fil qui attend un humain : l'attente
//   de l'autre sujet n'est pas levee, aucun veutHumain n'est pose ici) ;
// - traiterBoutonReponseRelais, sur un clic « rr:<episode_id> » (le membre
//   choisi quand le texte ne tranchait pas).
//
// AUCUNE decision sur l'abonnement, l'acces ou le statut du membre : une note,
// la relance du relais fermee ou laissee ouverte, et pour « veut arreter » ou
// « paiement » une alerte a l'equipe (alerterEquipeTexte), rien d'autre.
//
// Jamais de nom, de pseudo, d'identifiant ni de texte de message dans un log.

import type { Prisma } from '@prisma/client'
import { prisma } from '@/lib/db'
import { alerterEquipeTexte } from '@/lib/alerte-equipe-telegram'
import { appelTelegram, repondreBouton } from './telegram'
import { estRelaisActif } from './relais'
import { ajouterEchange } from './conversations'
import { enregistrerEchangeSupport, tracerMessageBot } from './support-pont'
import { messageErreur } from './pur'
import {
  alerteEquipeRelais, analyserReponseRelais, categorieInfoRelais, clavierChoixRelance, ECRIT_PAR_SERVEUR, fermeLaRelance,
  lireBoutonReponseRelais, noteFermetureRelais, partieAffirmative, prenomRelance, RUBRIQUE_NOTE_RELAIS, texteAlerteRelais, texteChoixRelance,
  texteDuChoix, texteNoteRelais, texteReponseNote, TEXTE_CHOIX_AUCUN, TEXTE_CHOIX_PERIME, TEXTE_REPONSE_RELAIS_PANNE,
  type CategorieInfoRelais, type RelanceOuverte,
} from './relais-reponse-pur'

type Client = Prisma.TransactionClient | typeof prisma

type LigneRelance = { episode_id: bigint; membre_id: string; motif: string; envoye_le: Date; nom: string | null; nom_tg: string | null; pseudo: string | null }

const versRelance = (l: LigneRelance): RelanceOuverte => ({
  episodeId: Number(l.episode_id), membreId: l.membre_id, motif: l.motif, nom: l.nom, nomTelegram: l.nom_tg, pseudo: l.pseudo,
  envoyeLe: l.envoye_le.toISOString(),
})

/**
 * Les relances ENVOYEES a ce relais et encore ouvertes, quel que soit leur
 * age : pas de « C'est fait » (fait_le nul) et pas de marque traitee posee
 * ailleurs (cockpit_actions_traitees, meme cle). `episodeId` : celle-la
 * seulement, ouverte ou non (le clic d'un choix).
 */
export async function lireRelancesOuvertes(relaisId: number, o: { episodeId?: number } = {}, db: Client = prisma): Promise<RelanceOuverte[]> {
  const seule = o.episodeId ?? null
  const lignes = await db.$queryRaw<LigneRelance[]>`
    select e.episode_id, e.membre_id::text as membre_id, e.motif, e.envoye_le, m.nom,
      c.nom_affiche as nom_tg, c.pseudo
    from public.cockpit_liveclub_relais_episodes e
    join public.cockpit_membres m on m.membre_id = e.membre_id
    left join lateral (
      select tm.nom_affiche, tm.pseudo
      from public.cockpit_liveclub_rattachements r
      left join public.cockpit_telegram_membres tm on tm.telegram_id = r.telegram_id
      where r.membre_id = e.membre_id and r.retire_le is null
      order by tm.present desc nulls last, r.lie_le desc
      limit 1
    ) c on true
    where e.relais_id = ${relaisId} and e.envoye_le is not null
      and (${seule}::bigint is not null and e.episode_id = ${seule}::bigint
        or ${seule}::bigint is null and e.fait_le is null
          and not exists (select 1 from public.cockpit_actions_traitees t where t.membre_id = e.membre_id and t.motif = e.cle_episode))
    order by e.envoye_le, e.episode_id`
  return lignes.map(versRelance)
}

export type IssueInfoRelais = { noteCreee: boolean; fermee: boolean; dejaFermee: boolean } | null

/**
 * Note sur le membre et, selon la categorie, fermeture de la relance, en une
 * transaction. Idempotent : la note est deterministe (date du message), une
 * deuxieme ecriture du meme message ne cree rien ; la fermeture ne pose
 * fait_le qu'une fois. null : la relance n'est pas a ce relais.
 */
export async function enregistrerInfoRelais(o: {
  relaisId: number; nomRelais: string; episodeId: number; categorie: CategorieInfoRelais; texte: string; quand: string
  /** Force la fermeture (rattrapage du 04/12) ; par defaut, selon la categorie (fermeLaRelance). */
  fermer?: boolean
}, db: typeof prisma = prisma): Promise<IssueInfoRelais> {
  return db.$transaction(async (tx) => {
    const ep = await tx.$queryRaw<{ membre_id: string; cle_episode: string; motif: string; envoye_le: Date | null; fait: boolean }[]>`
      select membre_id::text as membre_id, cle_episode, motif, envoye_le, fait_le is not null as fait
      from public.cockpit_liveclub_relais_episodes
      where episode_id = ${o.episodeId} and relais_id = ${o.relaisId}
      for update`
    const e = ep[0]
    if (!e || !e.envoye_le) return null
    const texteNote = texteNoteRelais({
      nomRelais: o.nomRelais, quand: o.quand, relance: { motif: e.motif, envoyeLe: e.envoye_le.toISOString() }, categorie: o.categorie, texte: o.texte,
    })
    const note = await tx.$queryRaw<{ note_id: string }[]>`
      insert into public.cockpit_membre_notes (membre_id, rubrique, texte, ecrit_par)
      select ${e.membre_id}::uuid, ${RUBRIQUE_NOTE_RELAIS}, ${texteNote}, ${ECRIT_PAR_SERVEUR}::uuid
      where not exists (
        select 1 from public.cockpit_membre_notes
        where membre_id = ${e.membre_id}::uuid and rubrique = ${RUBRIQUE_NOTE_RELAIS} and texte = ${texteNote})
      returning note_id::text as note_id`
    let fermee = false
    if (o.fermer ?? fermeLaRelance(o.categorie)) {
      await tx.$executeRaw`
        insert into public.cockpit_actions_traitees (membre_id, motif, traite_par, traite_par_telegram, note)
        values (${e.membre_id}::uuid, ${e.cle_episode}, null, ${o.relaisId}, ${noteFermetureRelais(o.nomRelais, o.categorie)})
        on conflict (membre_id, motif) do nothing`
      const n = await tx.$executeRaw`
        update public.cockpit_liveclub_relais_episodes set fait_le = now()
        where episode_id = ${o.episodeId} and fait_le is null`
      fermee = n > 0 || e.fait
    }
    return { noteCreee: note.length > 0, fermee, dejaFermee: e.fait }
  })
}

async function nomDuRelais(relaisId: number): Promise<string> {
  const r = await prisma.$queryRaw<{ nom: string }[]>`select nom from public.cockpit_liveclub_relais where telegram_id = ${relaisId}`
  return r[0]?.nom ?? 'relais'
}

/** Envoi + trace au fil Support (sans veutHumain : l'attente d'un autre sujet reste) + historique de l'agent. Ne jette pas. */
async function repondreEtTracer(chat: number, relaisId: number, question: string, reponse: string, o: { boutons?: { texte: string; data: string }[][]; enReponseA?: number } = {}): Promise<void> {
  const r = await appelTelegram('sendMessage', {
    chat_id: chat,
    text: reponse.slice(0, 4096),
    link_preview_options: { is_disabled: true },
    ...(o.enReponseA ? { reply_parameters: { message_id: o.enReponseA, allow_sending_without_reply: true } } : {}),
    ...(o.boutons ? { reply_markup: { inline_keyboard: o.boutons.map(l => l.map(b => ({ text: b.texte, callback_data: b.data }))) } } : {}),
  })
  if (!r.ok) console.warn(`[liveclub/relais-reponse] reponse non envoyee (code ${r.code ?? '?'})`)
  await tracerMessageBot(relaisId, reponse, { livre: r.ok, boutons: o.boutons })
  try {
    await ajouterEchange(relaisId, question, reponse)
  } catch (err) {
    console.warn(`[liveclub/relais-reponse] historique non ecrit : ${messageErreur(err).slice(0, 160)}`)
  }
}

/** Note, fermeture, reponse « Noté », alerte si besoin. Ne jette pas. */
async function noterEtRepondre(chat: number, relaisId: number, relance: RelanceOuverte, categorie: CategorieInfoRelais, texte: string, quand: string, question: string): Promise<void> {
  let issue: IssueInfoRelais
  let nomRelais = 'relais'
  try {
    nomRelais = await nomDuRelais(relaisId)
    issue = await enregistrerInfoRelais({ relaisId, nomRelais, episodeId: relance.episodeId, categorie, texte, quand })
  } catch (err) {
    console.warn(`[liveclub/relais-reponse] info non enregistree : ${messageErreur(err).slice(0, 160)}`)
    await repondreEtTracer(chat, relaisId, question, TEXTE_REPONSE_RELAIS_PANNE)
    return
  }
  if (!issue) {
    await repondreEtTracer(chat, relaisId, question, TEXTE_CHOIX_PERIME)
    return
  }
  const prenom = prenomRelance(relance)
  await repondreEtTracer(chat, relaisId, question, texteReponseNote({
    prenom, categorie, fermee: issue.fermee || issue.dejaFermee, dejaNote: !issue.noteCreee,
  }))
  // Une alerte par note creee : un double clic ou un rejeu ne previent pas deux fois.
  if (issue.noteCreee && alerteEquipeRelais(categorie)) {
    await alerterEquipeTexte(texteAlerteRelais({ nomRelais, nomMembre: relance.nom ?? relance.nomTelegram ?? prenom, categorie, texte }), {
      journal: '[liveclub/relais-reponse] alerte equipe',
    })
  }
}

/**
 * Le texte prive d'un compte : si c'est un relais actif qui repond a une de
 * ses relances ouvertes, le traite ici et renvoie true. Sinon (pas relais,
 * aucune relance ouverte, texte sans rapport, lecture ratee) : false, le
 * parcours d'avant, inchange. Ne jette pas.
 */
export async function traiterReponseRelais(chat: number, telegramId: number, texte: string, o: { messageId?: number; date?: number } = {}): Promise<boolean> {
  if (!(await estRelaisActif(telegramId))) return false
  let relances: RelanceOuverte[]
  try {
    relances = await lireRelancesOuvertes(telegramId)
  } catch (err) {
    console.warn(`[liveclub/relais-reponse] relances illisibles, parcours habituel : ${messageErreur(err).slice(0, 160)}`)
    return false
  }
  const decision = analyserReponseRelais(texte, relances)
  if (decision.type === 'sans_rapport') return false

  // Le message du relais au fil Support, comme tout texte prive (sans veutHumain).
  try {
    await enregistrerEchangeSupport({ telegramId, role: 'membre', texte })
  } catch (err) {
    console.warn(`[liveclub/relais-reponse] fil support non ecrit : ${messageErreur(err).slice(0, 160)}`)
  }
  const quand = new Date((o.date && Number.isFinite(o.date) ? o.date * 1000 : Date.now())).toISOString()
  if (decision.type === 'choisir') {
    await repondreEtTracer(chat, telegramId, texte, texteChoixRelance(texte), { boutons: clavierChoixRelance(decision.relances), enReponseA: o.messageId })
    return true
  }
  await noterEtRepondre(chat, telegramId, decision.relance, decision.categorie, texte, quand, texte)
  return true
}

export type BoutonReponseRelaisTg = {
  id: string
  from: { id: number }
  data?: string
  message?: { message_id: number; chat: { id: number }; date?: number; text?: string; reply_to_message?: { date?: number; text?: string } }
}

/**
 * Le clic sur un choix « rr:<episode_id> » (0 = Aucun). Le texte du relais est
 * relu dans le message du bot (cite) ; la date est celle de son message
 * d'origine si Telegram la donne. Toujours answerCallbackQuery. Ne jette pas.
 */
export async function traiterBoutonReponseRelais(bouton: BoutonReponseRelaisTg): Promise<void> {
  const data = bouton.data ?? ''
  const episodeId = lireBoutonReponseRelais(data)
  const m = bouton.message
  const texte = m?.reply_to_message?.text?.trim() || texteDuChoix(m?.text)
  if (episodeId === null || !m || !texte || !(await estRelaisActif(bouton.from.id))) {
    await repondreBouton(bouton.id, TEXTE_CHOIX_PERIME)
    return
  }
  await repondreBouton(bouton.id)
  // Le clavier disparait : un second clic n'a plus rien a choisir.
  const r = await appelTelegram('editMessageReplyMarkup', { chat_id: m.chat.id, message_id: m.message_id, reply_markup: { inline_keyboard: [] } })
  if (!r.ok && !/not modified/i.test(r.erreur)) console.warn(`[liveclub/relais-reponse] clavier non retire (code ${r.code ?? '?'})`)

  if (episodeId === 0) {
    await repondreEtTracer(m.chat.id, bouton.from.id, '[bouton] Aucun', TEXTE_CHOIX_AUCUN)
    return
  }
  let relances: RelanceOuverte[]
  try {
    relances = await lireRelancesOuvertes(bouton.from.id, { episodeId })
  } catch (err) {
    console.warn(`[liveclub/relais-reponse] relance illisible : ${messageErreur(err).slice(0, 160)}`)
    await repondreEtTracer(m.chat.id, bouton.from.id, '[bouton] choix du membre', TEXTE_REPONSE_RELAIS_PANNE)
    return
  }
  const relance = relances[0]
  if (!relance) {
    await repondreEtTracer(m.chat.id, bouton.from.id, '[bouton] choix du membre', TEXTE_CHOIX_PERIME)
    return
  }
  const dateOrigine = m.reply_to_message?.date ?? m.date
  const quand = new Date(dateOrigine ? dateOrigine * 1000 : Date.now()).toISOString()
  await noterEtRepondre(m.chat.id, bouton.from.id, relance, categorieInfoRelais(partieAffirmative(texte) || texte), texte, quand, `[bouton] ${prenomRelance(relance)}`)
}
