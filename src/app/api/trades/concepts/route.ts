import { NextRequest, NextResponse } from 'next/server'
import { getUserId } from '@/lib/api-auth'
import { conceptsDuTrade, conceptsProposes, tableTradeConceptPresente } from '@/lib/trade-concept-serveur'

/**
 * GET /api/trades/concepts?noteId=…&tradeRef=…
 * Les concepts (Tag) du membre à proposer au moment de noter un trade, ceux de la
 * note du trade d'abord, et ceux déjà cochés sur ce trade (`coches`).
 * L'écriture passe par POST /api/annotations, champ `concepts`.
 * Table TradeConcept absente (migration non appliquée) : `coches` vide, rien ne casse,
 * et `disponible: false` : les écrans ne montrent pas les puces (cases perdues sinon).
 */
export async function GET(req: NextRequest) {
  const userId = await getUserId(req)
  if (!userId) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

  const { searchParams } = new URL(req.url)
  const noteId = searchParams.get('noteId') || null
  const tradeRef = searchParams.get('tradeRef') || null

  try {
    const [concepts, coches, disponible] = await Promise.all([
      conceptsProposes(userId, noteId),
      tradeRef ? conceptsDuTrade(userId, tradeRef) : Promise.resolve([] as string[]),
      tableTradeConceptPresente(userId),
    ])
    return NextResponse.json({ concepts, coches, disponible })
  } catch (err) {
    console.error('[API /trades/concepts GET]', err)
    // Les puces sont facultatives : une liste vide plutôt qu'une erreur.
    return NextResponse.json({ concepts: [], coches: [], disponible: true })
  }
}
