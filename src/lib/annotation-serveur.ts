// Annotation d'une capture, côté base (07/12/2026, lot A ; logique pure dans
// annotation-pur.ts). Table "CaptureAnnotation"
// (prisma/migrations-manual/20261207200000_capture_annotation.sql), lue et
// écrite en SQL brut, hors du schéma Prisma. Table absente : aucun calque
// n'est lu, l'enregistrement répond « pas encore activé ».
//
// Tout est borné au userId de la session. Le Carnet et ses routes de synchro
// ne passent jamais par ici.
import { createHash, randomUUID } from 'node:crypto'
import { prisma } from '@/lib/db'
import { calqueLu, jsonCalque, type Calque } from '@/lib/annotation-pur'

export const LECTURE_MAX = 120

const cleDe = (src: string) => createHash('sha256').update(src).digest('hex')

// La table est-elle là ? Demandé à la base (to_regclass) plutôt que de laisser
// une requête échouer. Présente : retenu pour toujours ; absente : redemandé
// au plus une fois par minute.
let presente = false
let absenteDepuis = 0
export async function tablePresente(): Promise<boolean> {
  if (presente) return true
  if (absenteDepuis && Date.now() - absenteDepuis < 60_000) return false
  try {
    const [r] = await prisma.$queryRaw<{ t: boolean }[]>`select to_regclass('public."CaptureAnnotation"') is not null as t`
    presente = !!r?.t
  } catch (err) {
    console.error('[annotation] présence de la table', err)
    presente = false
  }
  absenteDepuis = presente ? 0 : Date.now()
  return presente
}

/** Les calques du membre pour ces adresses (déjà validées). Les adresses sans calque sont absentes du résultat. */
export async function lireCalques(userId: string, srcs: string[]): Promise<Record<string, Calque>> {
  const out: Record<string, Calque> = {}
  if (!userId || srcs.length === 0) return out
  if (!(await tablePresente())) return out
  const parCle = new Map(srcs.slice(0, LECTURE_MAX).map(s => [cleDe(s), s]))
  try {
    const lignes = await prisma.$queryRaw<{ cle: string; calque: unknown }[]>`
      select cle, calque from public."CaptureAnnotation"
      where "userId" = ${userId} and cle = any(${[...parCle.keys()]}::text[])`
    for (const l of lignes) {
      const src = parCle.get(l.cle)
      const c = calqueLu(l.calque)
      if (src && c.formes.length) out[src] = c
    }
  } catch (err) {
    console.error('[annotation] lecture', err)
  }
  return out
}

/**
 * La capture est-elle au membre ? Son adresse doit figurer dans un bloc
 * (Message) ou le texte d'une de ses notes. Empêche d'écrire des calques sur
 * des adresses quelconques.
 */
async function captureDuMembre(userId: string, src: string): Promise<boolean> {
  const m = await prisma.message.findFirst({
    where: { content: { contains: src }, note: { userId } },
    select: { id: true },
  })
  if (m) return true
  const n = await prisma.note.findFirst({ where: { userId, content: { contains: src } }, select: { id: true } })
  return !!n
}

export type ResultatEcriture = 'ok' | 'absente' | 'introuvable'

/** Enregistre le calque (vide : le retire). Le calque est déjà validé. */
export async function ecrireCalque(userId: string, src: string, calque: Calque, maintenant: Date = new Date()): Promise<ResultatEcriture> {
  if (!(await tablePresente())) return 'absente'
  const cle = cleDe(src)
  if (calque.formes.length === 0) {
    await prisma.$executeRaw`delete from public."CaptureAnnotation" where "userId" = ${userId} and cle = ${cle}`
    return 'ok'
  }
  if (!(await captureDuMembre(userId, src))) return 'introuvable'
  const json = jsonCalque(calque)
  await prisma.$executeRaw`
    insert into public."CaptureAnnotation" (id, "userId", cle, src, calque, "createdAt", "updatedAt")
    values (${randomUUID()}::uuid, ${userId}, ${cle}, ${src}, ${json}::jsonb, ${maintenant}, ${maintenant})
    on conflict ("userId", cle) do update set calque = excluded.calque, "updatedAt" = excluded."updatedAt"`
  return 'ok'
}
