import { NextRequest, NextResponse } from 'next/server'
import { getUserId } from '@/lib/api-auth'
import { lireTradesAClasser } from '@/lib/trades-a-classer-lecture'

/**
 * GET /api/trades/a-classer[?noteId=] : les trades du membre qui n'ont encore
 * aucune note A, B ou C (aucune Annotation de même tradeRef), avec leurs
 * captures. Avec noteId : ceux de cette note seulement. Lecture seule, bornée
 * au membre ; la note se pose par POST /api/annotations { noteId, tradeRef, grade, phrase }.
 * Rend { trades: TradeAClasser[] } (trades-a-classer-pur.ts). La lecture vit
 * dans trades-a-classer-lecture.ts, partagée avec la page /trades/a-classer.
 */
export async function GET(req: NextRequest) {
  const userId = await getUserId(req)
  if (!userId) return NextResponse.json({ error: 'Non connecté.' }, { status: 401 })
  const noteId = req.nextUrl.searchParams.get('noteId')
  try {
    return NextResponse.json({ trades: await lireTradesAClasser(userId, noteId) })
  } catch (err) {
    console.error('[API /trades/a-classer]', err)
    return NextResponse.json({ error: 'Lecture impossible.' }, { status: 500 })
  }
}
