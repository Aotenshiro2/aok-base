import { prisma } from '@/lib/db'
import { IMAGE_TYPES } from '@/lib/utils'
import { tradesAClasser, type TradeAClasser } from '@/lib/trades-a-classer-pur'
import { capturesAvecCaptureRef, liensCaptureRef } from '@/lib/captures-par-trade-pur'

/**
 * Les trades du membre qui n'ont encore aucune note A, B ou C (aucune
 * Annotation de même tradeRef), avec leurs captures. Avec noteId : ceux de
 * cette note seulement. Lecture seule, bornée au userId. Une seule lecture pour
 * GET /api/trades/a-classer et pour la page serveur /trades/a-classer, qui la
 * passe à l'écran (premier affichage sans appel au montage, 04/12/2026).
 */
export async function lireTradesAClasser(userId: string, noteId: string | null): Promise<TradeAClasser[]> {
  const notes = await prisma.note.findMany({
    where: { userId, deletedAt: null, ...(noteId ? { id: noteId } : {}) },
    select: { id: true, title: true, trades: true },
  })
  const refs = notes.flatMap(n =>
    Array.isArray(n.trades)
      ? (n.trades as unknown[]).flatMap(t => (t && typeof t === 'object' && typeof (t as { id?: unknown }).id === 'string' ? [(t as { id: string }).id] : []))
      : [],
  )
  if (refs.length === 0) return []
  // Carnet 1.13.5 : chaque trade lu sur une image porte sa capture (captureRef).
  const liens = liensCaptureRef(notes)
  const [annotations, messages, blocs] = await Promise.all([
    prisma.annotation.findMany({ where: { userId, tradeRef: { in: refs } }, select: { tradeRef: true } }),
    prisma.message.findMany({
      where: { tradeRef: { in: refs }, type: { in: [...IMAGE_TYPES] }, note: { userId, deletedAt: null } },
      orderBy: [{ noteId: 'asc' }, { order: 'asc' }],
      select: { id: true, tradeRef: true, content: true },
    }),
    liens.length === 0 ? Promise.resolve([]) : prisma.message.findMany({
      where: {
        noteId: { in: [...new Set(liens.map(l => l.noteId))] },
        extensionMessageId: { in: [...new Set(liens.map(l => l.captureRef))] },
        type: { in: [...IMAGE_TYPES] },
        note: { userId, deletedAt: null },
      },
      orderBy: [{ noteId: 'asc' }, { order: 'asc' }],
      select: { id: true, noteId: true, extensionMessageId: true, content: true },
    }),
  ])
  const captures = capturesAvecCaptureRef(
    messages.map(m => ({ messageId: m.id, tradeRef: m.tradeRef, contenu: m.content })),
    liens,
    blocs,
  )
  return tradesAClasser({
    notes,
    dejaClasses: annotations.flatMap(a => (a.tradeRef ? [a.tradeRef] : [])),
    captures: captures.map(c => ({ tradeRef: c.tradeRef, contenu: c.contenu })),
  })
}
