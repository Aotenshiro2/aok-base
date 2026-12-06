// Le journal du jour, côté base (04/12/2026, logique pure dans
// journal-du-jour-pur.ts).
//
// Deux choses passent par des requêtes BRUTES ($queryRaw / $executeRaw), comme
// sens-sigles-serveur.ts : le client Prisma du poste est partagé entre
// worktrees et ne doit pas être régénéré depuis une branche.
// - Message."rangement" (jsonb) : la colonne n'est PAS au schéma Prisma. Si
//   elle y était, chaque findMany de Message la lirait et tout le Journal
//   tomberait tant que la migration 20261204230000_message_rangement.sql n'est
//   pas appliquée. Colonne absente : lecture = aucun rangement, écriture = rien.
// - La case « Complété » : MemoireMembre (app « journal »), table déjà en base
//   (20261204090000_memoire_membre.sql). Table absente : disponible = false, la
//   route répond 503 et la case est grisée.
import { randomUUID } from 'node:crypto'
import { prisma } from '@/lib/db'
import {
  APP_COMPLETE, basculerComplete, cleComplete, decalerJour, estAbsente, jourDeNote, libelleComplete, marchesCompletes,
  rangementEnBase, type NoteSource, type Rangement,
} from '@/lib/journal-du-jour-pur'

// ── Rangement des blocs ─────────────────────────────────────────────────────

/** Les rangements des blocs de ces notes (id du Message -> rangement). Colonne absente : vide. */
export async function lireRangements(noteIds: string[]): Promise<{ disponible: boolean; parMessage: Map<string, Rangement> }> {
  const parMessage = new Map<string, Rangement>()
  if (noteIds.length === 0) return { disponible: true, parMessage }
  try {
    const rows = await prisma.$queryRaw<{ id: string; rangement: unknown }[]>`
      select id, rangement from public."Message"
      where "noteId" = any(${noteIds}::text[]) and rangement is not null`
    for (const r of rows) {
      const lu = rangementEnBase(r.rangement)
      if (lu) parMessage.set(r.id, lu)
    }
    return { disponible: true, parMessage }
  } catch (err) {
    if (!estAbsente(err, 'rangement')) console.error('[journal-du-jour] lecture des rangements', err)
    return { disponible: false, parMessage }
  }
}

/**
 * Garde le rangement des blocs d'une note synchronisée par le Carnet (POST
 * /api/notes), par extensionMessageId. Ne jette jamais : la synchronisation
 * passe même si la colonne manque. Rend false si rien n'a été écrit.
 */
export async function ecrireRangements(noteId: string, liste: { ext: string; r: Rangement | null }[]): Promise<boolean> {
  if (liste.length === 0 || !liste.some(x => x.r)) return false
  try {
    await prisma.$executeRaw`
      update public."Message" as m set rangement = x.r
      from jsonb_to_recordset(${JSON.stringify(liste)}::jsonb) as x(ext text, r jsonb)
      where m."noteId" = ${noteId} and m."extensionMessageId" = x.ext`
    return true
  } catch (err) {
    if (!estAbsente(err, 'rangement')) console.error('[journal-du-jour] écriture des rangements', err)
    return false
  }
}

// ── Les notes d'une période ─────────────────────────────────────────────────

/**
 * Les notes du membre dont le jour (heure de Paris) tombe entre `depuis` et
 * `jusqu` (AAAA-MM-JJ inclus), avec leurs blocs et leur rangement.
 */
export async function lireNotesPeriode(userId: string, depuis: string, jusqu: string): Promise<{ notes: NoteSource[]; rangementDisponible: boolean }> {
  // Une marge d'un jour de chaque côté pour le fuseau ; le tri fin se fait au jour de Paris.
  const debut = new Date(`${decalerJour(depuis, -1)}T00:00:00Z`)
  const fin = new Date(`${decalerJour(jusqu, 2)}T00:00:00Z`)
  const lignes = await prisma.note.findMany({
    where: {
      userId,
      deletedAt: null,
      OR: [
        { createdAt: { gte: debut, lt: fin } },
        { createdAt: null, firstSyncAt: { gte: debut, lt: fin } },
      ],
    },
    select: {
      id: true, title: true, source: true, sourceUrl: true, createdAt: true, firstSyncAt: true, trades: true,
      messages: { select: { id: true, type: true, content: true, order: true }, orderBy: { order: 'asc' } },
    },
  })
  const { disponible, parMessage } = await lireRangements(lignes.map(n => n.id))
  const notes: NoteSource[] = lignes.map(n => ({
    id: n.id,
    title: n.title,
    source: n.source,
    sourceUrl: n.sourceUrl,
    createdAt: n.createdAt ? n.createdAt.toISOString() : null,
    firstSyncAt: n.firstSyncAt.toISOString(),
    trades: n.trades,
    messages: n.messages.map(m => ({ ...m, rangement: parMessage.get(m.id) ?? null })),
  })).filter(n => {
    const jour = jourDeNote(n)
    return !!jour && jour >= depuis && jour <= jusqu
  })
  return { notes, rangementDisponible: disponible }
}

// ── La case « Complété » (MemoireMembre, app « journal ») ───────────────────

/** Les marchés complétés par jour entre deux jours inclus. */
export async function lireCompletes(userId: string, depuis: string, jusqu: string): Promise<{ disponible: boolean; parJour: Record<string, string[]> }> {
  const parJour: Record<string, string[]> = {}
  try {
    const rows = await prisma.$queryRaw<{ cle: string; valeur: unknown }[]>`
      select cle, valeur from public."MemoireMembre"
      where "userId" = ${userId} and app = ${APP_COMPLETE}
        and cle >= ${cleComplete(depuis)} and cle <= ${cleComplete(jusqu)}`
    for (const r of rows) {
      const marches = marchesCompletes(r.valeur)
      if (marches.length) parJour[r.cle.slice('jour-'.length)] = marches
    }
    return { disponible: true, parJour }
  } catch (err) {
    if (!estAbsente(err, 'MemoireMembre')) console.error('[journal-du-jour] lecture des cases', err)
    return { disponible: false, parJour }
  }
}

/** Coche ou décoche un marché d'un jour. null si la table manque. */
export async function poserComplete(userId: string, jour: string, marche: string, complete: boolean): Promise<string[] | null> {
  const cle = cleComplete(jour)
  try {
    // Pas de transaction interactive (PgBouncer en mode transaction) : lire puis
    // écrire. Deux clics simultanés du même membre sur le même jour : le dernier gagne.
    const rows = await prisma.$queryRaw<{ valeur: unknown }[]>`
      select valeur from public."MemoireMembre"
      where "userId" = ${userId} and app = ${APP_COMPLETE} and cle = ${cle}`
    const marches = basculerComplete(marchesCompletes(rows[0]?.valeur), marche, complete)
    if (marches.length === 0) {
      await prisma.$executeRaw`
        delete from public."MemoireMembre" where "userId" = ${userId} and app = ${APP_COMPLETE} and cle = ${cle}`
      return marches
    }
    const valeur = JSON.stringify({ libelle: libelleComplete(jour), valeur: marches })
    await prisma.$executeRaw`
      insert into public."MemoireMembre" ("id", "userId", "app", "cle", "valeur", "source", "majLe", "creeLe")
      values (${randomUUID()}, ${userId}, ${APP_COMPLETE}, ${cle}, ${valeur}::jsonb, 'journal', now(), now())
      on conflict ("userId", "app", "cle") do update set valeur = excluded.valeur, "majLe" = now()`
    return marches
  } catch (err) {
    if (estAbsente(err, 'MemoireMembre')) return null
    throw err
  }
}
