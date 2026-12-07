// La série de backtest d'un concept, côté base (07/12/2026, logique pure dans
// backtest-pur.ts). Aucune table ni colonne neuve : une Note (source
// « backtest », rattachée au concept par Note.cours), ses Message, et un
// MessageTag par capture vers le tag du concept, pour que la galerie du concept
// la montre. Toutes les écritures sont limitées aux notes et aux tags du membre.
import { Prisma } from '@prisma/client'
import { prisma } from '@/lib/db'
import { capturerAvantEcriture } from '@/lib/note-versions-serveur'
import {
  SOURCE_BACKTEST, captureDeLaSerie, coursDeLaSerie, ecritureJour, ecritureTexte, idDuChampJour, idDuTexte, legendesDeLaSerie,
  lienSerie, lireSerie, placeCapture, prochainJour, resumeSerie, titreSerie,
  type BlocTexte, type ChampJour, type NoteSerie, type ResumeSerie, type Serie,
} from '@/lib/backtest-pur'

const CHAMPS = {
  id: true, title: true, cours: true,
  messages: { select: { id: true, type: true, content: true, order: true, extensionMessageId: true }, orderBy: { order: 'asc' as const } },
}

async function noteSerie(userId: string, id: string): Promise<NoteSerie | null> {
  return prisma.note.findFirst({ where: { id, userId, source: SOURCE_BACKTEST, deletedAt: null }, select: CHAMPS })
}

const toucher = (id: string) => prisma.note.update({ where: { id }, data: { lastModifiedAt: new Date() } })

/** Une série du membre, null si elle n'existe pas ou n'est pas à lui. */
export async function lireSerieMembre(userId: string, id: string): Promise<Serie | null> {
  const n = await noteSerie(userId, id)
  return n ? lireSerie(n) : null
}

/** Ses séries sur un concept, de la plus ancienne à la plus récente. */
export async function seriesDuConcept(userId: string, tagId: string): Promise<ResumeSerie[]> {
  try {
    const lignes = await prisma.note.findMany({
      where: { userId, source: SOURCE_BACKTEST, deletedAt: null },
      select: CHAMPS,
      orderBy: { firstSyncAt: 'asc' },
    })
    return lignes.map(lireSerie).filter(s => s.tagId === tagId).map(resumeSerie)
  } catch (err) {
    console.error('[seriesDuConcept]', err)
    return []
  }
}

/** Crée une série vide sur un concept du membre. null si le tag n'est pas à lui. */
export async function creerSerie(userId: string, tagId: string): Promise<Serie | null> {
  const tag = await prisma.tag.findFirst({ where: { id: tagId, userId }, select: { id: true, name: true } })
  if (!tag) return null
  const n = await prisma.note.create({
    data: { userId, title: titreSerie(tag.name), source: SOURCE_BACKTEST, cours: coursDeLaSerie(tag.id, tag.name) as Prisma.InputJsonValue },
    select: CHAMPS,
  })
  return lireSerie(n)
}

export async function renommerSerie(userId: string, id: string, titre: string): Promise<Serie | null> {
  await capturerAvantEcriture(userId, id)
  const r = await prisma.note.updateMany({ where: { id, userId, source: SOURCE_BACKTEST, deletedAt: null }, data: { title: titre } })
  return r.count ? lireSerieMembre(userId, id) : null
}

/** Règle les unités (une, ou deux pour la variante). Retirer la seconde garde ses blocs : la remettre les rend. */
export async function reglerUnites(userId: string, id: string, unites: string[]): Promise<Serie | null> {
  const n = await noteSerie(userId, id)
  if (!n) return null
  const s = lireSerie(n)
  if (!s.tagId) return s
  await prisma.note.updateMany({
    where: { id, userId },
    data: { cours: coursDeLaSerie(s.tagId, s.concept, unites) as Prisma.InputJsonValue, lastModifiedAt: new Date() },
  })
  return lireSerieMembre(userId, id)
}

async function poser(noteId: string, existant: string | null, e: { ordre: number; html: string; idExt: string }) {
  if (!e.html) {
    if (existant) await prisma.message.deleteMany({ where: { id: existant, noteId } })
  } else if (existant) {
    await prisma.message.updateMany({ where: { id: existant, noteId }, data: { content: e.html } })
  } else {
    await prisma.message.create({ data: { noteId, type: 'text', content: e.html, order: e.ordre, extensionMessageId: e.idExt } })
  }
  await toucher(noteId)
}

/** Écrit un bloc texte (vide : retiré, jamais de bloc texte vide en base). 'refuse' si invalide. */
export async function ecrireTexte(userId: string, id: string, cle: string, valeur: string): Promise<Serie | 'refuse' | null> {
  const e = ecritureTexte(cle, valeur)
  if (!e) return 'refuse'
  const n = await noteSerie(userId, id)
  if (!n) return null
  await capturerAvantEcriture(userId, id)
  await poser(id, idDuTexte(lireSerie(n), cle as BlocTexte), e)
  return lireSerieMembre(userId, id)
}

/** Écrit le verdict ou le lien d'une journée. 'refuse' si invalide. */
export async function ecrireJour(userId: string, id: string, jour: number, u: 0 | 1, champ: ChampJour, valeur: string): Promise<Serie | 'refuse' | null> {
  const e = ecritureJour(jour, u, champ, valeur)
  if (!e) return 'refuse'
  const n = await noteSerie(userId, id)
  if (!n) return null
  await capturerAvantEcriture(userId, id)
  await poser(id, idDuChampJour(lireSerie(n), jour, u, champ), e)
  return lireSerieMembre(userId, id)
}

/**
 * Ajoute une capture (adresse déjà contrôlée) à une journée, ou à une journée
 * neuve après la dernière (jour null). La capture porte le tag du concept :
 * la galerie du concept la montre. 'plein' si la case ou la série est pleine.
 */
export async function ajouterCapture(userId: string, id: string, jour: number | null, u: 0 | 1, url: string): Promise<Serie | 'plein' | null> {
  const n = await noteSerie(userId, id)
  if (!n) return null
  const s = lireSerie(n)
  const numero = jour ?? prochainJour(s)
  if (numero === null) return 'plein'
  const order = placeCapture(s, numero, u, n.messages.map(m => m.order))
  if (order === null) return 'plein'
  // Le tag doit être à lui : la série a pu être créée sur un tag supprimé depuis.
  const tag = s.tagId ? await prisma.tag.findFirst({ where: { id: s.tagId, userId }, select: { id: true } }) : null
  await capturerAvantEcriture(userId, id)
  await prisma.message.create({
    data: {
      noteId: id, type: 'image', content: url, order, extensionMessageId: `${SOURCE_BACKTEST}:j${numero}u${u}:capture`,
      ...(tag ? { tags: { create: { tagId: tag.id } } } : {}),
    },
  })
  await toucher(id)
  return lireSerieMembre(userId, id)
}

/** Retire une capture de la série (son lien au concept part avec elle). */
export async function retirerCapture(userId: string, id: string, blocId: string): Promise<Serie | null> {
  const n = await noteSerie(userId, id)
  if (!n) return null
  const s = lireSerie(n)
  if (!captureDeLaSerie(s, blocId)) return s
  await capturerAvantEcriture(userId, id)
  await prisma.message.deleteMany({ where: { id: blocId, noteId: id, type: 'image' } })
  await toucher(id)
  return lireSerieMembre(userId, id)
}

/**
 * Pour la galerie du concept : parmi ces notes, les séries de backtest du
 * membre, avec la légende de chaque capture (« 3 · 5 min · No trade »), le
 * titre de la série et son adresse. Clé = l'id du Message de la capture.
 */
export async function capturesDesSeries(userId: string, noteIds: string[]): Promise<Map<string, { legende: string; titre: string; lien: string }>> {
  const out = new Map<string, { legende: string; titre: string; lien: string }>()
  if (noteIds.length === 0) return out
  try {
    const lignes = await prisma.note.findMany({
      where: { id: { in: noteIds }, userId, source: SOURCE_BACKTEST, deletedAt: null },
      select: CHAMPS,
    })
    for (const n of lignes) {
      const s = lireSerie(n)
      if (!s.tagId) continue
      const lien = lienSerie(s.tagId, s.id)
      for (const [messageId, legende] of legendesDeLaSerie(s)) out.set(messageId, { legende, titre: s.titre, lien })
    }
  } catch (err) {
    console.error('[capturesDesSeries]', err)
  }
  return out
}
