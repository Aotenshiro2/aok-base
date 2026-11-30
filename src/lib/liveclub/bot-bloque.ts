// (29/11, Brice) LE BOT DES MEMBRES BLOQUE : l'etat en base (bot-bloque-pur.ts
// pour les regles). Aucune table neuve : l'etat vit dans cockpit_liveclub_gestes.
//
// - NOTER : un envoi prive du bot des membres (appelTelegram, telegram.ts : le
//   passage, le bot, le relais, les rappels, les campagnes) recoit le VRAI
//   blocage (403 « bot was blocked by the user ») : une ligne geste 'rappel',
//   resultat 'echec', regle 'bot_bloque', une fois par episode (aucune ligne
//   s'il est deja bloque).
// - BLOQUE = un blocage note, ou une ancienne trace d'envoi (details.telegram,
//   libelle « blocked by the user »), plus recent que son dernier message
//   entrant (cockpit_liveclub_conversations.maj_le, pose par le webhook a
//   chaque message prive, /start ou bouton), et pas efface.
// - EFFACER : la sonde du passage passe (sendChatAction) : details.bot_bloque_efface_le
//   sur ces lignes, rien n'est supprime du journal.
// Rien ne jette ici : une panne n'empeche jamais l'envoi qui l'a revelee.

import { prisma } from '@/lib/db'
import { messageErreur } from './pur'

const ACTEUR = 'serveur:telegram'

/**
 * La condition « ligne de blocage valable » sur l'alias g (texte SQL fixe,
 * sans valeur venue de dehors). Reprise telle quelle par scripts/compter-bot-bloque.mjs.
 */
export const SQL_BLOCAGE_VALABLE = `g.telegram_id is not null
      and g.details->>'bot_bloque_efface_le' is null
      and ((g.geste = 'rappel' and g.regle = 'bot_bloque')
        or (g.details->'telegram'->>'code' = '403' and g.details->'telegram'->>'libelle' ilike '%blocked by the user%'))`

/**
 * Note un vrai blocage, une fois par episode. Ne jette pas. `methode` : la
 * methode Telegram de l'envoi refuse (jamais le texte du message).
 */
export async function noterBotBloque(telegramId: number, methode: string): Promise<'note' | 'deja' | 'panne'> {
  if (!Number.isSafeInteger(telegramId) || telegramId <= 0) return 'panne'
  try {
    const details = JSON.stringify({ methode: methode.slice(0, 40), code: 403 })
    const n = await prisma.$executeRawUnsafe(`
      insert into public.cockpit_liveclub_gestes (telegram_id, geste, resultat, acteur, regle, details)
      select $1::bigint, 'rappel', 'echec', $2::text, 'bot_bloque', $3::jsonb
      where not exists (
        select 1 from public.cockpit_liveclub_gestes g
        left join public.cockpit_liveclub_conversations c on c.telegram_id = g.telegram_id
        where g.telegram_id = $1::bigint and g.geste = 'rappel' and g.regle = 'bot_bloque'
          and g.details->>'bot_bloque_efface_le' is null
          and (c.maj_le is null or g.fait_le > c.maj_le)
      )`, telegramId, ACTEUR, details)
    return n > 0 ? 'note' : 'deja'
  } catch (err) {
    console.warn(`[liveclub/bot-bloque] blocage non note : ${messageErreur(err).slice(0, 160)}`)
    return 'panne'
  }
}

/** Un compte present au bot bloque : son numero et le debut de l'episode. */
export type CandidatBotBloque = { telegramId: number; depuis: string }

/**
 * Les comptes PRESENTS dans le groupe (cockpit_telegram_membres.present) dont
 * le bot est bloque, du plus ancien episode au plus recent. Jette si la base
 * ne repond pas (le passage ne fait alors rien).
 */
export async function candidatsBotBloque(limite = 200): Promise<CandidatBotBloque[]> {
  const lignes = await prisma.$queryRawUnsafe<{ telegram_id: bigint; depuis: Date }[]>(`
    select g.telegram_id, min(g.fait_le) as depuis
    from public.cockpit_liveclub_gestes g
    join public.cockpit_telegram_membres m on m.telegram_id = g.telegram_id and m.present
    left join public.cockpit_liveclub_conversations c on c.telegram_id = g.telegram_id
    where ${SQL_BLOCAGE_VALABLE}
      and (c.maj_le is null or g.fait_le > c.maj_le)
    group by g.telegram_id
    order by min(g.fait_le)
    limit $1::int`, limite)
  return lignes.map(l => ({ telegramId: Number(l.telegram_id), depuis: new Date(l.depuis).toISOString() }))
    .filter(c => Number.isSafeInteger(c.telegramId) && c.telegramId > 0)
}

/** La sonde est passee : son etat est efface (une marque sur ses lignes de blocage). Ne jette pas. */
export async function effacerBotBloque(telegramId: number): Promise<boolean> {
  try {
    await prisma.$executeRawUnsafe(`
      update public.cockpit_liveclub_gestes g
      set details = g.details || jsonb_build_object('bot_bloque_efface_le', now())
      where g.telegram_id = $1::bigint and ${SQL_BLOCAGE_VALABLE}`, telegramId)
    return true
  } catch (err) {
    console.warn(`[liveclub/bot-bloque] etat non efface : ${messageErreur(err).slice(0, 160)}`)
    return false
  }
}
