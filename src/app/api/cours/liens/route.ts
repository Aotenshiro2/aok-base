// Validation des liens concept -> leçon par l'équipe (base des cours, 30/11/2026).
import { NextRequest, NextResponse } from 'next/server'
import { getUserId } from '@/lib/api-auth'
import { estEquipe, poserStatut } from '@/lib/cours-liens'

const STATUTS = ['valide', 'rejete', 'propose'] as const

export async function POST(req: NextRequest) {
  const userId = await getUserId(req)
  if (!userId) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  if (!(await estEquipe(userId))) return NextResponse.json({ error: 'Réservé à l équipe' }, { status: 403 })
  const body = await req.json().catch(() => null) as { ids?: unknown; statut?: unknown } | null
  const ids = Array.isArray(body?.ids) ? body!.ids.filter((x): x is string => typeof x === 'string').slice(0, 200) : []
  const statut = STATUTS.find(s => s === body?.statut)
  if (!ids.length || !statut) return NextResponse.json({ error: 'ids et statut requis' }, { status: 400 })
  try {
    const n = await poserStatut(ids, statut, userId)
    return NextResponse.json({ ok: true, n })
  } catch {
    return NextResponse.json({ error: 'Écriture impossible' }, { status: 500 })
  }
}
