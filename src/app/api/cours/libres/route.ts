import { NextRequest, NextResponse } from 'next/server'
import { getUserId } from '@/lib/api-auth'
import { nettoyerNouvelleFormation } from '@/lib/cours-libre-pur'
import { creerFormation, formationsLibres } from '@/lib/cours-libre-serveur'

/** GET /api/cours/libres : les formations libres du membre (« Mes cours »). */
export async function GET(req: NextRequest) {
  const userId = await getUserId(req)
  if (!userId) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  return NextResponse.json(await formationsLibres(userId))
}

/** POST /api/cours/libres { titre, plateforme, url? } : geste « Ajouter une
 *  formation » (origine 'journal'). Rend la formation, vide. */
export async function POST(req: NextRequest) {
  const userId = await getUserId(req)
  if (!userId) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  const f = nettoyerNouvelleFormation(await req.json().catch(() => null))
  if (!f) return NextResponse.json({ error: 'Il faut un titre.' }, { status: 400 })
  try {
    const formation = await creerFormation(userId, f)
    if (!formation) return NextResponse.json({ error: 'Création impossible.' }, { status: 500 })
    return NextResponse.json(formation, { status: 201 })
  } catch (err) {
    console.error('[API /cours/libres POST]', err)
    return NextResponse.json({ error: 'Création impossible pour l\'instant.' }, { status: 503 })
  }
}
