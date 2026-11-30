// Leçon précédente et suivante d'une note de cours (base des cours, étape 1, 30/11/2026).
import { NextRequest, NextResponse } from 'next/server'
import { getUserId } from '@/lib/api-auth'
import { voisinesCours } from '@/lib/cours-catalogue'

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

export async function GET(req: NextRequest) {
  const userId = await getUserId(req)
  if (!userId) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  const leconId = req.nextUrl.searchParams.get('leconId') ?? ''
  if (!UUID.test(leconId)) return NextResponse.json({ error: 'leconId invalide' }, { status: 400 })
  try {
    const v = await voisinesCours(userId, leconId)
    if (!v) return NextResponse.json({ error: 'Leçon introuvable' }, { status: 404 })
    return NextResponse.json(v)
  } catch {
    return NextResponse.json({ error: 'Lecture impossible' }, { status: 500 })
  }
}
