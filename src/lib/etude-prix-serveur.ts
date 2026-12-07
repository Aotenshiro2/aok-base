// L'étude de prix, côté base (06/12/2026, logique pure dans etude-prix-pur.ts).
// Aucune table ni colonne neuve : une Note (source « etude-prix ») et ses
// Message. Toutes les écritures sont limitées aux notes du membre.
import { prisma } from '@/lib/db'
import { capturerAvantEcriture } from '@/lib/note-versions-serveur'
import { decalerJour, jourParis } from '@/lib/journal-du-jour-pur'
import {
  SOURCE_ETUDE, idBlocEtude, instantEtude, lireEtude, ordreBloc, phraseEnHtml, placeCapture, rangEtape, resumeEtude, titreEtude,
  type Etude, type EtudeResume, type NoteEtude,
} from '@/lib/etude-prix-pur'

const CHAMPS = {
  id: true, title: true, createdAt: true, firstSyncAt: true,
  messages: { select: { id: true, type: true, content: true, order: true, extensionMessageId: true }, orderBy: { order: 'asc' as const } },
}

type Ligne = { id: string; title: string; createdAt: Date | null; firstSyncAt: Date; messages: NoteEtude['messages'] }

const versNote = (n: Ligne): NoteEtude => ({
  id: n.id,
  title: n.title,
  createdAt: n.createdAt ? n.createdAt.toISOString() : null,
  firstSyncAt: n.firstSyncAt.toISOString(),
  messages: n.messages,
})

async function noteEtude(userId: string, id: string): Promise<Ligne | null> {
  return prisma.note.findFirst({ where: { id, userId, source: SOURCE_ETUDE, deletedAt: null }, select: CHAMPS })
}

/** Une étude du membre, null si elle n'existe pas ou n'est pas à lui. */
export async function lireEtudeMembre(userId: string, id: string): Promise<Etude | null> {
  const n = await noteEtude(userId, id)
  return n ? lireEtude(versNote(n)) : null
}

/** Les études du membre entre deux jours inclus (heure de Paris), pour le calendrier. */
export async function lireEtudesPeriode(userId: string, depuis: string, jusqu: string): Promise<EtudeResume[]> {
  const lignes = await prisma.note.findMany({
    where: {
      userId, source: SOURCE_ETUDE, deletedAt: null,
      createdAt: { gte: new Date(`${decalerJour(depuis, -1)}T00:00:00Z`), lt: new Date(`${decalerJour(jusqu, 2)}T00:00:00Z`) },
    },
    select: CHAMPS,
    orderBy: { createdAt: 'asc' },
  })
  return lignes
    .map(n => resumeEtude(lireEtude(versNote(n))))
    .filter(e => e.jour >= depuis && e.jour <= jusqu)
}

/**
 * Lance l'étude d'un jour (et d'un marché) : la rouvre si elle existe déjà,
 * sinon crée la note, vide. Un seul geste, aucun formulaire.
 */
export async function lancerEtude(userId: string, jour: string, marche: string | null): Promise<{ etude: Etude; creee: boolean }> {
  const titre = titreEtude(jour, marche)
  const existante = await prisma.note.findFirst({
    where: { userId, source: SOURCE_ETUDE, deletedAt: null, title: titre },
    select: CHAMPS,
    orderBy: { firstSyncAt: 'asc' },
  })
  if (existante && jourParis(existante.createdAt ?? existante.firstSyncAt) === jour) {
    return { etude: lireEtude(versNote(existante)), creee: false }
  }
  const n = await prisma.note.create({
    data: { userId, title: titre, source: SOURCE_ETUDE, createdAt: new Date(instantEtude(jour)) },
    select: CHAMPS,
  })
  return { etude: lireEtude(versNote(n)), creee: true }
}

/** Écrit la phrase d'une étape (vide : le bloc est retiré, jamais de bloc texte vide en base). */
export async function poserPhrase(userId: string, id: string, cle: string, texte: string): Promise<Etude | null> {
  if (rangEtape(cle) < 0) return null
  const n = await noteEtude(userId, id)
  if (!n) return null
  await capturerAvantEcriture(userId, id)
  const etude = lireEtude(versNote(n))
  const phraseId = etude.etapes.find(e => e.cle === cle)?.phraseId ?? null
  const html = phraseEnHtml(texte)
  if (!html) {
    if (phraseId) await prisma.message.deleteMany({ where: { id: phraseId, noteId: id } })
  } else if (phraseId) {
    await prisma.message.updateMany({ where: { id: phraseId, noteId: id }, data: { content: html } })
  } else {
    await prisma.message.create({
      data: { noteId: id, type: 'text', content: html, order: ordreBloc(cle, 'phrase'), extensionMessageId: idBlocEtude(cle, 'phrase') },
    })
  }
  await prisma.note.update({ where: { id }, data: { lastModifiedAt: new Date() } })
  return lireEtudeMembre(userId, id)
}

/** Ajoute une capture (adresse déjà contrôlée) à une étape. 'plein' au-delà de 3. */
export async function ajouterCapture(userId: string, id: string, cle: string, url: string): Promise<Etude | 'plein' | null> {
  if (rangEtape(cle) < 0) return null
  const n = await noteEtude(userId, id)
  if (!n) return null
  const order = placeCapture(lireEtude(versNote(n)), cle, n.messages.map(m => m.order))
  if (order === null) return 'plein'
  await capturerAvantEcriture(userId, id)
  await prisma.message.create({
    data: { noteId: id, type: 'image', content: url, order, extensionMessageId: idBlocEtude(cle, 'capture') },
  })
  await prisma.note.update({ where: { id }, data: { lastModifiedAt: new Date() } })
  return lireEtudeMembre(userId, id)
}

/** Retire une capture de l'étude (le geste de l'élève, sur sa propre note). */
export async function retirerCapture(userId: string, id: string, blocId: string): Promise<Etude | null> {
  const n = await noteEtude(userId, id)
  if (!n) return null
  const etude = lireEtude(versNote(n))
  if (!etude.etapes.some(e => e.captures.some(c => c.id === blocId))) return etude
  await capturerAvantEcriture(userId, id)
  await prisma.message.deleteMany({ where: { id: blocId, noteId: id, type: 'image' } })
  await prisma.note.update({ where: { id }, data: { lastModifiedAt: new Date() } })
  return lireEtudeMembre(userId, id)
}
