// Le clic sur « Publier » / « Ne pas publier » sous une demande de replay Zoom
// (28/11/2026 ; regles et textes : replays-zoom-pur.ts ; la demande est
// envoyee par le passage de Windows, replays_zoom.py, via scripts/replays-zoom.mjs).
//
// SECURITE : la seule porte est la liste des destinataires gardee EN BASE
// avec la demande (academie_replays_zoom.destinataires) : Brice et Mel
// (cockpit_telegram_comptes), Adrien (identifiant des admins du Live Club,
// lives-programme.ts), filtres par DESTINATAIRES_ACTIFS de scripts/replays-zoom.mjs
// (30/11 : Adrien hors boucle pour l'instant). Un clic d'un autre compte ne fait
// rien. Ce bouton n'ouvre rien d'autre de l'agent.
//
// 30/11 (soir) : la lecon est deja en ligne a l'Academie, sans clic. Le clic ne
// decide plus que du post de la video dans le sujet Replay (topic 12).
//
// LE PREMIER QUI REPOND TRANCHE : un UPDATE conditionne au statut
// 'en_attente_validation' ; seul l'appel qui recupere la ligne a tranche. Les
// autres destinataires voient leurs boutons retires et recoivent « Deja valide
// par X » ou « Deja refuse par X ». Un clic tardif recoit la meme ligne.
// Le passage de Windows relit le statut avant de publier : rien ne part sans
// 'valide'. Ne jette jamais.

import { prisma } from '@/lib/db'
import type { ClicAgentTelegram } from '@/lib/agent-cockpit-telegram'
import {
  destinataireDuClic, lireDestinataires, texteConfirmation, texteDejaDecide,
  type StatutDemande, type Verbe,
} from '@/lib/academie/replays-zoom-pur'

type LigneDemande = { id: bigint | number; titre: string; debut: Date | string; statut: StatutDemande; decide_par: string | null; destinataires: unknown }

function iso(d: Date | string): string {
  return d instanceof Date ? d.toISOString() : String(d)
}

export async function traiterBoutonReplayZoom(cq: ClicAgentTelegram, bouton: { id: number; verbe: Verbe }): Promise<void> {
  const { tgCockpit } = await import('@/lib/agent-cockpit-telegram')
  const acquitter = (texte?: string) => tgCockpit('answerCallbackQuery', { callback_query_id: cq.id, ...(texte ? { text: texte.slice(0, 190) } : {}) })
  const chatId = Number(cq.message?.chat?.id)
  const telegramId = Number(cq.from?.id)
  const messageId = Number(cq.message?.message_id)
  const retirerBoutons = (chat: number, mid: number | null | undefined) => Number.isSafeInteger(mid) && Number(mid) > 0
    ? tgCockpit('editMessageReplyMarkup', { chat_id: chat, message_id: mid, reply_markup: { inline_keyboard: [] } })
    : Promise.resolve(false)

  try {
    const lignes = await prisma.$queryRaw<LigneDemande[]>`
      select id, titre, live_debut as debut, statut, decide_par, destinataires
      from public.academie_replays_zoom where id = ${bouton.id}`
    const d = lignes[0]
    const dest = lireDestinataires(d?.destinataires)
    const qui = d ? destinataireDuClic(dest, telegramId) : null
    if (!d || !qui || !Number.isSafeInteger(chatId) || chatId !== telegramId) {
      await acquitter('Accès réservé.')
      return
    }
    const infos = { titre: d.titre, debut: iso(d.debut) }
    const statut: StatutDemande = bouton.verbe === 'publier' ? 'valide' : 'refuse'
    const tranche = await prisma.$queryRaw<{ id: bigint | number }[]>`
      update public.academie_replays_zoom
      set statut = ${statut}, decide_par = ${qui.qui}, decide_le = now(), maj_le = now()
      where id = ${bouton.id} and statut = 'en_attente_validation'
      returning id`
    if (tranche.length === 0) {
      // Deja tranche (par un autre, ou un double clic) : la ligne de la decision, boutons retires.
      const r = (await prisma.$queryRaw<LigneDemande[]>`
        select id, titre, live_debut as debut, statut, decide_par, destinataires
        from public.academie_replays_zoom where id = ${bouton.id}`)[0]
      const texte = r ? texteDejaDecide(infos, r.statut, r.decide_par) : 'Cette demande n\'est plus en attente.'
      await acquitter(texte)
      await retirerBoutons(chatId, messageId)
      return
    }
    await acquitter()
    await retirerBoutons(chatId, messageId)
    await tgCockpit('sendMessage', { chat_id: chatId, text: texteConfirmation(infos, bouton.verbe) })
    const ligne = texteDejaDecide(infos, statut, qui.qui)
    for (const autre of dest) {
      if (autre.telegram_id === telegramId) continue
      await retirerBoutons(autre.telegram_id, autre.message_id)
      await tgCockpit('sendMessage', { chat_id: autre.telegram_id, text: ligne })
    }
    console.log(`[academie/replays-zoom] demande ${bouton.id} : ${statut} par ${qui.qui}`)
  } catch (err) {
    console.warn(`[academie/replays-zoom] clic non traite : ${(err instanceof Error ? err.message : String(err)).split('\n')[0].slice(0, 160)}`)
    await acquitter("Souci technique, rien n'a été fait. Réessaie dans un moment.")
  }
}
