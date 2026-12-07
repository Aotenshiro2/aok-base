// La reprise, lot 3 : la personne ferme sa demande (T6, D7 de Brice).
// Site (/api/support/regle) et Telegram (bouton r:regle du bot des membres).
//
// Une seule requete par fermeture : la ligne « [système] Demande réglée par
// la personne. » entre au fil et le fil sort de l'attente (escalatedAt a
// null), seulement si la demande est encore ouverte (etatDemande). Si l'equipe
// attendait encore et qu'une alerte etait partie pour cette attente, elle
// recoit « X a annulé sa demande » par Agent AOK, comme pour une annulation
// (support-pont.ts), pour ne pas repondre pour rien. Derriere REPRISE_ACTIVE
// (les appelants). Ne jette jamais. Jamais le texte d'un message dans un log.

import { prisma } from '@/lib/db'
import { alerterEquipeTelegram, dernierMessageMembre, nomTelegram } from '@/lib/alerte-equipe-telegram'
import { alertePartieDepuis } from '@/lib/liveclub/support-pont-pur'
import { demandeOuverte, etatDemande, ligneDemandeReglee, type EtatDemande } from './demande-pur'

export type IssueFermeture =
  | { ok: true; etat: EtatDemande }
  | { ok: false; raison: 'introuvable' | 'deja_fermee' | 'erreur'; etat?: EtatDemande }

type Ligne = { id: string; app: string; messages: unknown; escalated_at: Date | null; telegram_id: bigint | number | null; email: string | null }

async function fermer(l: Ligne, origine: string, reponseDans: 'Telegram' | 'son chat',qui: () => Promise<string>): Promise<IssueFermeture> {
  const avant = etatDemande(l.messages, l.escalated_at)
  if (!demandeOuverte(avant)) return { ok: false, raison: 'deja_fermee', etat: avant }
  const nouvelle = ligneDemandeReglee(new Date().toISOString())
  const lu = l.escalated_at ? l.escalated_at.toISOString() : null
  // Seulement si l'attente est toujours celle qu'on a lue : une nouvelle
  // demande arrivee entre-temps n'est pas effacee.
  const maj = await prisma.$queryRaw<{ messages: unknown }[]>`
    update public."SupportThread" set
      messages = coalesce(messages, '[]'::jsonb) || ${JSON.stringify([nouvelle])}::jsonb,
      "escalatedAt" = null,
      "updatedAt" = timezone('utc', now())
    where id = ${l.id} and "escalatedAt" is not distinct from ${lu}::timestamp(3)
    returning messages`
  if (!maj[0]) return { ok: false, raison: 'erreur' }
  if (l.escalated_at && alertePartieDepuis(l.messages, l.escalated_at.getTime())) {
    await alerterEquipeTelegram({
      origine, qui: await qui(), dernierMessage: dernierMessageMembre(Array.isArray(l.messages) ? l.messages : []),
      reponseDans, fil: l.id, genre: 'annulee',
    }).catch(() => 0)
  }
  return { ok: true, etat: 'reglee' }
}

/** Site : le proprietaire du fil ferme sa demande. */
export async function fermerDemandeSite(threadId: string, userId: string): Promise<IssueFermeture> {
  try {
    const lignes = await prisma.$queryRaw<Ligne[]>`
      select id, app, messages, "escalatedAt" as escalated_at, "telegramId" as telegram_id, "contactEmail" as email
      from public."SupportThread" where id = ${threadId} and "userId" = ${userId} and app <> 'telegram' limit 1`
    const l = lignes[0]
    if (!l) return { ok: false, raison: 'introuvable' }
    return await fermer(l, `support du site, app ${l.app}`, 'son chat', async () => {
      const rows = await prisma.$queryRaw<{ email: string | null }[]>`select email from auth.users where id = ${userId}::uuid`
      return rows[0]?.email ?? l.email ?? 'visiteur anonyme'
    })
  } catch (err) {
    console.warn(`[reprise] fermeture du site impossible : ${err instanceof Error ? err.name : 'erreur'}`)
    return { ok: false, raison: 'erreur' }
  }
}

/** Telegram : le membre appuie sur T6 dans le bot. */
export async function fermerDemandeTelegram(telegramId: number): Promise<IssueFermeture> {
  try {
    if (!Number.isSafeInteger(telegramId) || telegramId <= 0) return { ok: false, raison: 'introuvable' }
    const lignes = await prisma.$queryRaw<Ligne[]>`
      select id, app, messages, "escalatedAt" as escalated_at, "telegramId" as telegram_id, "contactEmail" as email
      from public."SupportThread" where "telegramId" = ${telegramId} limit 1`
    const l = lignes[0]
    if (!l) return { ok: false, raison: 'introuvable' }
    return await fermer(l, 'bot Live Club', 'Telegram', async () => {
      const nom = await nomTelegram(telegramId)
      return [nom ?? `compte Telegram u${telegramId}`, l.email].filter(Boolean).join(', ')
    })
  } catch (err) {
    console.warn(`[reprise] fermeture Telegram impossible : ${err instanceof Error ? err.name : 'erreur'}`)
    return { ok: false, raison: 'erreur' }
  }
}
