/* Table d'étude, brique C (30/11/2026) : accès base du « 1 + 1 = 3 ».
   La logique (validation, ordre, concepts proposés) vit dans synthese-pur.ts.
   Tout est borné au userId de la session : le « 3 » d'un autre membre ne se
   lit, ne se modifie ni ne se supprime jamais. */

import { prisma } from '@/lib/db'
import { normaliser } from './suggestions-pur'
import { CATEGORIES_HORS_CONCEPT } from './rappels-pur'
import { KIND_SYNTHESE, deplacer, ordresAEcrire, placeSuivante, trierSyntheses } from './synthese-pur'

/** Les tags du membre qui peuvent recevoir un « 3 », indexés par nom normalisé. */
export async function tagsConceptsParCle(userId: string) {
  const tags = await prisma.tag.findMany({ where: { userId }, select: { id: true, name: true, category: true } })
  const m = new Map<string, { id: string; name: string }>()
  for (const t of tags) {
    if (t.category && CATEGORIES_HORS_CONCEPT.has(t.category)) continue
    const cle = normaliser(t.name)
    if (cle && !m.has(cle)) m.set(cle, { id: t.id, name: t.name })
  }
  return m
}

/** Le concept choisi : un tag existant du membre (`tagId`), ou un concept de
 *  la capture sans tag (`nom`), auquel cas le tag est retrouvé par son nom ou
 *  créé, comme `POST /api/tags`. null si rien d'exploitable. */
export async function resoudreConcept(
  userId: string,
  concept: unknown,
): Promise<{ id: string; name: string } | null> {
  if (!concept || typeof concept !== 'object') return null
  const c = concept as { tagId?: unknown; nom?: unknown }
  if (typeof c.tagId === 'string' && c.tagId) {
    return prisma.tag.findFirst({ where: { id: c.tagId, userId }, select: { id: true, name: true } })
  }
  if (typeof c.nom === 'string') {
    const cle = normaliser(c.nom)
    if (cle.length < 2 || cle.length > 60) return null
    const existant = (await tagsConceptsParCle(userId)).get(cle)
    if (existant) return existant
    return prisma.tag.upsert({
      where: { name_userId: { name: cle, userId } },
      create: { name: cle, userId },
      update: {},
      select: { id: true, name: true },
    })
  }
  return null
}

/** Les « 3 » du membre rangés dans un concept, dans son ordre. */
export async function synthesesDuConcept(userId: string, tagId: string) {
  const items = await prisma.canvasNode.findMany({
    where: { kind: KIND_SYNTHESE, tagId, canvas: { userId } },
    select: { id: true, orderInParent: true },
  })
  return trierSyntheses(items)
}

export async function placeDansConcept(userId: string, tagId: string) {
  return placeSuivante(await synthesesDuConcept(userId, tagId))
}

/** Monter ou descendre un « 3 » dans la fiche de son concept. Réécrit des
 *  places propres (0, 1, 2…) pour les seuls « 3 » qui changent. */
export async function deplacerSynthese(userId: string, nodeId: string, tagId: string, sens: -1 | 1) {
  const items = await synthesesDuConcept(userId, tagId)
  const ordre = deplacer(items.map(i => i.id), nodeId, sens)
  const ecritures = ordresAEcrire(items, ordre)
  await prisma.$transaction(ecritures.map(e => prisma.canvasNode.update({
    where: { id: e.id }, data: { orderInParent: e.orderInParent },
  })))
  return ordre
}

/** Le nœud « 3 » s'il appartient au membre, sinon null. */
export async function syntheseDuMembre(userId: string, nodeId: string) {
  return prisma.canvasNode.findFirst({
    where: { id: nodeId, kind: KIND_SYNTHESE, canvas: { userId } },
    select: { id: true, canvasId: true, tagId: true, content: true, label: true },
  })
}
