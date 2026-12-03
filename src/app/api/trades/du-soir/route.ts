import { NextRequest, NextResponse } from 'next/server'
import { prisma } from '@/lib/db'
import { getUserId } from '@/lib/api-auth'
import { IMAGE_TYPES } from '@/lib/utils'
import { tradesAClasser } from '@/lib/trades-a-classer-pur'
import { capturesAvecCaptureRef, liensCaptureRef } from '@/lib/captures-par-trade-pur'
import { vuePositions } from '@/lib/positions'
import { executionsDuMembre } from '@/lib/trades-serveur'
import { PREFIXE_POSITION, listeDuSoir } from '@/lib/liste-du-soir-pur'

const JOUR_MS = 86_400_000

/**
 * GET /api/trades/du-soir?depuis=<ms>&jusqu=<ms> : la liste du soir du rituel
 * (liste-du-soir-pur.ts), les trades du jour encore sans note, du Carnet et du
 * broker. Les bornes sont celles du jour LOCAL du membre, calculées par son
 * navigateur ; 36 h au plus. Lecture seule, bornée au membre ; la note se pose
 * par POST /api/annotations { noteId, tradeRef, grade, phrase } (noteId absent
 * pour une position du broker). Rend { lignes: LigneDuSoir[] }.
 */
export async function GET(req: NextRequest) {
  const userId = await getUserId(req)
  if (!userId) return NextResponse.json({ error: 'Non connecté.' }, { status: 401 })
  const depuis = Number(req.nextUrl.searchParams.get('depuis'))
  const jusqu = Number(req.nextUrl.searchParams.get('jusqu'))
  if (!Number.isFinite(depuis) || !Number.isFinite(jusqu) || jusqu <= depuis || jusqu - depuis > 1.5 * JOUR_MS) {
    return NextResponse.json({ error: 'Période illisible (depuis, jusqu en ms, 36 h au plus).' }, { status: 400 })
  }
  try {
    const [notes, executions] = await Promise.all([
      // Une note du jour peut avoir été ouverte la veille au soir : deux jours de marge.
      prisma.note.findMany({
        where: { userId, deletedAt: null, createdAt: { gte: new Date(depuis - 2 * JOUR_MS), lt: new Date(jusqu) } },
        select: { id: true, title: true, trades: true },
      }),
      // Une position du jour peut compter une exécution de la veille : un jour de marge de chaque côté.
      executionsDuMembre(userId, { entreLe: { gte: new Date(depuis - JOUR_MS), lt: new Date(jusqu + JOUR_MS) } }),
    ])
    const refs = notes.flatMap(n =>
      Array.isArray(n.trades)
        ? (n.trades as unknown[]).flatMap(t => (t && typeof t === 'object' && typeof (t as { id?: unknown }).id === 'string' ? [(t as { id: string }).id] : []))
        : [],
    )
    const positions = vuePositions(executions)
    const refsBroker = positions.map(p => PREFIXE_POSITION + p.positionId)
    // Carnet 1.13.5 : un trade lu sur une image retrouve sa capture (captureRef), comme /api/trades/a-classer.
    const liens = liensCaptureRef(notes)
    const [annotations, messages, blocs] = await Promise.all([
      prisma.annotation.findMany({ where: { userId, tradeRef: { in: [...refs, ...refsBroker] } }, select: { tradeRef: true } }),
      refs.length === 0 ? Promise.resolve([]) : prisma.message.findMany({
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
    const dejaClasses = annotations.flatMap(a => (a.tradeRef ? [a.tradeRef] : []))
    const carnet = tradesAClasser({ notes, dejaClasses, captures: captures.map(c => ({ tradeRef: c.tradeRef, contenu: c.contenu })) })
    const lignes = listeDuSoir({ carnet, positions, dejaClasses, depuis, jusqu })
    return NextResponse.json({ lignes })
  } catch (err) {
    console.error('[API /trades/du-soir]', err)
    return NextResponse.json({ error: 'Lecture impossible.' }, { status: 500 })
  }
}
