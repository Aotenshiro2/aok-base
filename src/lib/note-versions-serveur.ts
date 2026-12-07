// Versions d'une note, côté base (07/12/2026, logique pure dans
// note-versions-pur.ts). Table "NoteVersion"
// (prisma/migrations-manual/20261207180000_note_version.sql), lue et écrite en
// SQL brut, hors du schéma Prisma. Table absente : rien n'est gardé, la note
// s'enregistre comme avant.
//
// RÈGLE : capturerAvantEcriture ne lève JAMAIS. Une capture ratée est
// journalisée, l'écriture de la note passe.
import { randomUUID } from 'node:crypto'
import { prisma } from '@/lib/db'
import {
  apresSaJournee, decider, empreinte, historique, instantane, jourDeLaNote, jsonStable,
  type EntreeConnue, type Instantane, type LigneHistorique, type SorteVersion,
} from '@/lib/note-versions-pur'

// La table est-elle là ? Demandé à la base (to_regclass) plutôt que de laisser
// une requête échouer : la synchro du Carnet passe par ici à chaque envoi.
// Présente : retenu pour toujours ; absente : redemandé au plus une fois par minute.
let presente = false
let absenteDepuis = 0
async function tablePresente(): Promise<boolean> {
  if (presente) return true
  if (absenteDepuis && Date.now() - absenteDepuis < 60_000) return false
  try {
    const [r] = await prisma.$queryRaw<{ t: boolean }[]>`select to_regclass('public."NoteVersion"') is not null as t`
    presente = !!r?.t
  } catch (err) {
    console.error('[versions] présence de la table', err)
    presente = false
  }
  absenteDepuis = presente ? 0 : Date.now()
  return presente
}

async function lireInstantane(userId: string, noteId: string): Promise<{ contenu: Instantane; lastModifiedAt: Date } | null> {
  const n = await prisma.note.findFirst({
    where: { id: noteId, userId },
    select: {
      title: true, content: true, trades: true, lastModifiedAt: true,
      messages: { select: { extensionMessageId: true, type: true, content: true, order: true, tradeRef: true }, orderBy: { order: 'asc' } },
      annotations: { select: { id: true, grade: true, phrase: true, causeCategory: true, tradeRef: true, messageRef: true } },
    },
  })
  return n ? { contenu: instantane(n), lastModifiedAt: n.lastModifiedAt } : null
}

type LigneEntree = { id: string; sorte: SorteVersion; empreinte: string; createdAt: Date }

/**
 * À appeler AVANT toute écriture qui change le contenu d'une note du membre
 * (titre, blocs, trades, jugements A/B/C). Garde la version du jour à la
 * première modification après la journée de la note, puis l'historique.
 * Ne lève jamais.
 */
export async function capturerAvantEcriture(userId: string, noteId: string | null | undefined, maintenant: Date = new Date()): Promise<void> {
  if (!userId || !noteId) return
  try {
    if (!(await tablePresente())) return
    // Lecture légère d'abord : le jour de la note. Le plus souvent la note est
    // du jour même et on s'arrête là.
    const tete = await prisma.note.findFirst({ where: { id: noteId, userId }, select: { createdAt: true, firstSyncAt: true } })
    if (!tete) return
    const jourNote = jourDeLaNote(tete)
    if (!apresSaJournee(jourNote, maintenant)) return

    const lu = await lireInstantane(userId, noteId)
    if (!lu) return
    const emp = empreinte(lu.contenu)
    const entrees = await prisma.$queryRaw<LigneEntree[]>`
      select id::text as id, sorte, empreinte, "createdAt" from public."NoteVersion"
      where "noteId" = ${noteId} and "userId" = ${userId}
      order by (sorte = 'jour') desc, "createdAt" asc`
    const d = decider({ jourNote, maintenant, entrees: entrees as EntreeConnue[], empreinteActuelle: emp })
    const json = jsonStable(lu.contenu)
    switch (d.action) {
      case 'rien':
        return
      case 'jour':
        // Index unique partiel : deux écritures simultanées n'en gardent qu'une.
        await prisma.$executeRaw`
          insert into public."NoteVersion" (id, "noteId", "userId", sorte, "jourNote", contenu, empreinte, "createdAt", "updatedAt")
          values (${randomUUID()}::uuid, ${noteId}, ${userId}, 'jour', ${jourNote}, ${json}::jsonb, ${emp}, ${maintenant}, ${maintenant})
          on conflict do nothing`
        return
      case 'ajouter':
        await prisma.$executeRaw`
          insert into public."NoteVersion" (id, "noteId", "userId", sorte, "jourNote", contenu, empreinte, "createdAt", "updatedAt")
          values (${randomUUID()}::uuid, ${noteId}, ${userId}, 'modif', ${jourNote}, ${json}::jsonb, ${emp}, ${maintenant}, ${maintenant})`
        return
      case 'remplacer':
        // "createdAt" reste l'ancre de la fenêtre de 10 minutes ; "updatedAt" date l'état gardé.
        await prisma.$executeRaw`
          update public."NoteVersion" set contenu = ${json}::jsonb, empreinte = ${emp}, "updatedAt" = ${maintenant}
          where id = ${d.id}::uuid and "userId" = ${userId} and sorte = 'modif'`
        return
      case 'retirer':
        await prisma.$executeRaw`delete from public."NoteVersion" where id = ${d.id}::uuid and "userId" = ${userId} and sorte = 'modif'`
        return
    }
  } catch (err) {
    console.error('[versions] capture ratée (la note s\'enregistre quand même)', noteId, err)
  }
}

export interface VersionsDeLaNote {
  /** La version du jour, null si la note n'a pas été modifiée après sa journée (ou table absente). */
  jour: { jourNote: string; gardeeLe: string; contenu: Instantane } | null
  /** La note a-t-elle changé depuis sa version du jour ? Le lien ne s'affiche que dans ce cas. */
  aChange: boolean
  historique: LigneHistorique[]
}

/** Pour GET /api/notes/[id]/versions : borné au membre. null si la note n'est pas à lui. */
export async function lireVersions(userId: string, noteId: string): Promise<VersionsDeLaNote | null> {
  const lu = await lireInstantane(userId, noteId)
  if (!lu) return null
  const vide: VersionsDeLaNote = { jour: null, aChange: false, historique: [] }
  if (!(await tablePresente())) return vide
  try {
    const lignes = await prisma.$queryRaw<{ sorte: SorteVersion; jourNote: string; contenu: Instantane; createdAt: Date; updatedAt: Date }[]>`
      select sorte, "jourNote", contenu, "createdAt", "updatedAt" from public."NoteVersion"
      where "noteId" = ${noteId} and "userId" = ${userId}
      order by (sorte = 'jour') desc, "createdAt" asc
      limit 500`
    const jour = lignes.find(l => l.sorte === 'jour')
    if (!jour) return vide
    const etats = lignes.map(l => ({ contenu: l.contenu, date: l.sorte === 'jour' ? l.createdAt : l.updatedAt }))
    const hist = historique(etats, { contenu: lu.contenu, date: lu.lastModifiedAt })
    return {
      jour: { jourNote: jour.jourNote, gardeeLe: jour.createdAt.toISOString(), contenu: jour.contenu },
      aChange: jsonStable(jour.contenu) !== jsonStable(lu.contenu),
      historique: hist.reverse(),
    }
  } catch (err) {
    console.error('[versions] lecture', noteId, err)
    return vide
  }
}
