// Accès à la table TradeConcept (concepts cochés au moment de noter un trade).
// Tout est borné au userId de la session, et TOUT tolère l'absence de la table :
// la migration prisma/migrations-manual/2026-12-04-trade-concept.sql peut ne pas
// être appliquée. Dans ce cas : « aucun concept », jamais d'erreur remontée.
// Logique pure et tests : trade-concept-pur.ts, scripts/verifier-trade-concept.mjs.
import { prisma } from './db'
import { differenceConcepts, estTableAbsente, ordonnerConcepts, type ConceptPropose } from './trade-concept-pur'

function signaler(geste: string, err: unknown) {
  // La table absente est un état attendu tant que la migration n'est pas passée.
  if (estTableAbsente(err)) return
  console.error(`[trade-concept ${geste}]`, err)
}

/** Fait porter au trade exactement `tagIds` (ceux du membre seulement). Ne lève
 *  jamais : renvoie false si rien n'a pu être écrit. */
export async function enregistrerConceptsDuTrade(entree: {
  userId: string
  tradeRef: string
  noteId: string | null
  tagIds: string[]
}): Promise<boolean> {
  const { userId, tradeRef, noteId } = entree
  try {
    // Un id de Tag d'un autre membre est ignoré, sans le dire.
    const siens = entree.tagIds.length
      ? await prisma.tag.findMany({ where: { userId, id: { in: entree.tagIds } }, select: { id: true } })
      : []
    const voulus = siens.map(t => t.id)
    const existants = await prisma.tradeConcept.findMany({ where: { userId, tradeRef }, select: { tagId: true } })
    const { ajouter, retirer } = differenceConcepts(existants.map(e => e.tagId), voulus)
    if (retirer.length) {
      await prisma.tradeConcept.deleteMany({ where: { userId, tradeRef, tagId: { in: retirer } } })
    }
    if (ajouter.length) {
      await prisma.tradeConcept.createMany({
        data: ajouter.map(tagId => ({ userId, tradeRef, tagId, noteId })),
        skipDuplicates: true,
      })
    }
    return true
  } catch (err) {
    signaler('enregistrer', err)
    return false
  }
}

/** Les concepts proposés sous la phrase, dans l'ordre de trade-concept-pur. */
export async function conceptsProposes(userId: string, noteId: string | null): Promise<ConceptPropose[]> {
  const [tags, liens] = await Promise.all([
    prisma.tag.findMany({
      where: { userId },
      select: { id: true, name: true, color: true, _count: { select: { notes: true, messages: true } } },
    }),
    noteId
      ? prisma.noteTag.findMany({ where: { noteId, note: { userId } }, select: { tagId: true } })
      : Promise.resolve([] as { tagId: string }[]),
  ])
  const usageTrades = new Map<string, number>()
  try {
    const groupes = await prisma.tradeConcept.groupBy({ by: ['tagId'], where: { userId }, _count: { _all: true } })
    for (const g of groupes) usageTrades.set(g.tagId, g._count._all)
  } catch (err) {
    signaler('usage', err)
  }
  return ordonnerConcepts(
    tags.map(t => ({ id: t.id, name: t.name, color: t.color, usage: t._count.notes + t._count.messages })),
    liens.map(l => l.tagId),
    usageTrades,
  )
}

/** Les ids de concepts déjà cochés sur un trade ([] si la table manque). */
export async function conceptsDuTrade(userId: string, tradeRef: string): Promise<string[]> {
  try {
    const l = await prisma.tradeConcept.findMany({ where: { userId, tradeRef }, select: { tagId: true } })
    return l.map(x => x.tagId)
  } catch (err) {
    signaler('lire', err)
    return []
  }
}

/** La table TradeConcept existe-t-elle ? (04/12/2026) Faux seulement quand elle
 *  manque (migration pas encore appliquée) : les puces et la section de la fiche
 *  restent alors cachées, et s'allument d'elles-mêmes le jour où elle est posée. */
export async function tableTradeConceptPresente(userId: string): Promise<boolean> {
  try {
    await prisma.tradeConcept.findFirst({ where: { userId }, select: { tagId: true } })
    return true
  } catch (err) {
    if (estTableAbsente(err)) return false
    signaler('presence', err)
    return true
  }
}

/** Les trades liés à un concept du membre ([] si aucun, null si la table manque). */
export async function liensDuConcept(userId: string, tagId: string): Promise<{ tradeRef: string; noteId: string | null }[] | null> {
  try {
    return await prisma.tradeConcept.findMany({
      where: { userId, tagId },
      select: { tradeRef: true, noteId: true },
      orderBy: { createdAt: 'desc' },
      take: 200,
    })
  } catch (err) {
    if (estTableAbsente(err)) return null
    signaler('fiche', err)
    return []
  }
}
