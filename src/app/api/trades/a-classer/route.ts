import { NextRequest, NextResponse } from 'next/server'
import { prisma } from '@/lib/db'
import { getUserId } from '@/lib/api-auth'
import { IMAGE_TYPES } from '@/lib/utils'
import { tradesAClasser } from '@/lib/trades-a-classer-pur'
import { capturesAvecCaptureRef, liensCaptureRef } from '@/lib/captures-par-trade-pur'

/**
 * GET /api/trades/a-classer[?noteId=] : les trades du membre qui n'ont encore
 * aucune note A, B ou C (aucune Annotation de même tradeRef), avec leurs
 * captures. Avec noteId : ceux de cette note seulement. Lecture seule, bornée
 * au membre ; la note se pose par POST /api/annotations { noteId, tradeRef, grade, phrase }.
 * Rend { trades: TradeAClasser[] } (trades-a-classer-pur.ts).
 */
export async function GET(req: NextRequest) {
  const userId = await getUserId(req)
  if (!userId) return NextResponse.json({ error: 'Non connecté.' }, { status: 401 })
  const noteId = req.nextUrl.searchParams.get('noteId')
  try {
    const notes = await prisma.note.findMany({
      where: { userId, deletedAt: null, ...(noteId ? { id: noteId } : {}) },
      select: { id: true, title: true, trades: true },
    })
    const refs = notes.flatMap(n =>
      Array.isArray(n.trades)
        ? (n.trades as unknown[]).flatMap(t => (t && typeof t === 'object' && typeof (t as { id?: unknown }).id === 'string' ? [(t as { id: string }).id] : []))
        : [],
    )
    if (refs.length === 0) return NextResponse.json({ trades: [] })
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
    const trades = tradesAClasser({
      notes,
      dejaClasses: annotations.flatMap(a => (a.tradeRef ? [a.tradeRef] : [])),
      captures: captures.map(c => ({ tradeRef: c.tradeRef, contenu: c.contenu })),
    })
    return NextResponse.json({ trades })
  } catch (err) {
    console.error('[API /trades/a-classer]', err)
    return NextResponse.json({ error: 'Lecture impossible.' }, { status: 500 })
  }
}
