// Le devoir, côté base (07/12/2026, logique pure dans devoir-pur.ts).
// Aucune table ni colonne neuve : une Note (source « devoir », rattachée à sa
// formation par Note.cours) et ses Message. Toutes les écritures sont limitées
// aux notes du membre.
import { Prisma } from '@prisma/client'
import { prisma } from '@/lib/db'
import { capturerAvantEcriture } from '@/lib/note-versions-serveur'
import {
  SOURCE_DEVOIR, blocAEcrire, coursDuDevoir, idBlocDevoir, idDuBloc, lireDevoir, placeCaptureDevoir, rangTemps, resumeDevoir,
  type Devoir, type DevoirResume, type NoteDevoir, type RattachementDevoir,
} from '@/lib/devoir-pur'

const CHAMPS = {
  id: true, title: true, cours: true,
  messages: { select: { id: true, type: true, content: true, order: true, extensionMessageId: true }, orderBy: { order: 'asc' as const } },
}

type Ligne = NoteDevoir

async function noteDevoir(userId: string, id: string): Promise<Ligne | null> {
  return prisma.note.findFirst({ where: { id, userId, source: SOURCE_DEVOIR, deletedAt: null }, select: CHAMPS })
}

/** Un devoir du membre, null s'il n'existe pas ou n'est pas à lui. */
export async function lireDevoirMembre(userId: string, id: string): Promise<Devoir | null> {
  const n = await noteDevoir(userId, id)
  return n ? lireDevoir(n) : null
}

/** Tous les devoirs du membre, du plus ancien au plus récent, pour « Mes cours ». */
export async function devoirsDuMembre(userId: string): Promise<DevoirResume[]> {
  try {
    const lignes = await prisma.note.findMany({
      where: { userId, source: SOURCE_DEVOIR, deletedAt: null },
      select: CHAMPS,
      orderBy: { firstSyncAt: 'asc' },
    })
    return lignes.map(n => resumeDevoir(lireDevoir(n)))
  } catch (err) {
    console.error('[devoirsDuMembre]', err)
    return []
  }
}

/** La formation libre est-elle au membre (et non retirée) ? Sans la table : non. */
async function formationLibreDuMembre(userId: string, coursLibreId: string): Promise<boolean> {
  try {
    const rows = await prisma.$queryRaw<{ id: string }[]>`
      select id::text as id from public."CoursLibre"
      where id = ${coursLibreId}::uuid and "userId" = ${userId} and "deletedAt" is null`
    return rows.length > 0
  } catch {
    return false
  }
}

/** Crée un devoir vide rattaché à une formation. null si la formation libre n'est pas au membre. */
export async function creerDevoir(userId: string, titre: string, r: RattachementDevoir): Promise<Devoir | null> {
  if (r.type === 'libre' && !(await formationLibreDuMembre(userId, r.coursLibreId))) return null
  const n = await prisma.note.create({
    data: { userId, title: titre, source: SOURCE_DEVOIR, cours: coursDuDevoir(r) as Prisma.InputJsonValue },
    select: CHAMPS,
  })
  return lireDevoir(n)
}

/** Renomme le devoir (le titre anglais). */
export async function renommerDevoir(userId: string, id: string, titre: string): Promise<Devoir | null> {
  await capturerAvantEcriture(userId, id)
  const r = await prisma.note.updateMany({ where: { id, userId, source: SOURCE_DEVOIR, deletedAt: null }, data: { title: titre } })
  return r.count ? lireDevoirMembre(userId, id) : null
}

/** Règle les unités haute et basse (gardées dans Note.cours). */
export async function reglerUnites(userId: string, id: string, uniteHaute: string, uniteBasse: string): Promise<Devoir | null> {
  const n = await noteDevoir(userId, id)
  if (!n) return null
  const d = lireDevoir(n)
  if (!d.rattachement) return d
  await prisma.note.updateMany({
    where: { id, userId },
    data: { cours: coursDuDevoir(d.rattachement, uniteHaute, uniteBasse) as Prisma.InputJsonValue },
  })
  return lireDevoirMembre(userId, id)
}

/** Écrit un bloc texte ou lien (vide : le bloc est retiré, jamais de bloc texte vide en base). 'refuse' si invalide. */
export async function ecrireBloc(userId: string, id: string, cle: string, valeur: string): Promise<Devoir | 'refuse' | null> {
  const bloc = blocAEcrire(cle, valeur)
  if (!bloc) return 'refuse'
  const n = await noteDevoir(userId, id)
  if (!n) return null
  await capturerAvantEcriture(userId, id)
  const existant = idDuBloc(lireDevoir(n), cle)
  if (!bloc.html) {
    if (existant) await prisma.message.deleteMany({ where: { id: existant, noteId: id } })
  } else if (existant) {
    await prisma.message.updateMany({ where: { id: existant, noteId: id }, data: { content: bloc.html } })
  } else {
    await prisma.message.create({
      data: { noteId: id, type: 'text', content: bloc.html, order: bloc.ordre, extensionMessageId: idBlocDevoir(cle, bloc.role) },
    })
  }
  await prisma.note.update({ where: { id }, data: { lastModifiedAt: new Date() } })
  return lireDevoirMembre(userId, id)
}

/** Ajoute une capture (adresse déjà contrôlée) à un temps. 'plein' au-delà du maximum. */
export async function ajouterCaptureDevoir(userId: string, id: string, cle: string, url: string): Promise<Devoir | 'plein' | null> {
  if (rangTemps(cle) < 0) return null
  const n = await noteDevoir(userId, id)
  if (!n) return null
  const order = placeCaptureDevoir(lireDevoir(n), cle, n.messages.map(m => m.order))
  if (order === null) return 'plein'
  await capturerAvantEcriture(userId, id)
  await prisma.message.create({
    data: { noteId: id, type: 'image', content: url, order, extensionMessageId: idBlocDevoir(cle, 'capture') },
  })
  await prisma.note.update({ where: { id }, data: { lastModifiedAt: new Date() } })
  return lireDevoirMembre(userId, id)
}

/** Retire une capture du devoir (le geste de l'élève, sur sa propre note). */
export async function retirerCaptureDevoir(userId: string, id: string, blocId: string): Promise<Devoir | null> {
  const n = await noteDevoir(userId, id)
  if (!n) return null
  const d = lireDevoir(n)
  if (!d.temps.some(t => t.captures.some(c => c.id === blocId))) return d
  await capturerAvantEcriture(userId, id)
  await prisma.message.deleteMany({ where: { id: blocId, noteId: id, type: 'image' } })
  await prisma.note.update({ where: { id }, data: { lastModifiedAt: new Date() } })
  return lireDevoirMembre(userId, id)
}
