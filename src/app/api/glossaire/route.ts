// Glossaire (01/12/2026) : l'index des termes validés, pour la suggestion
// discrète quand un membre tape ou crée un concept. Lecture seule.
import { NextRequest, NextResponse } from 'next/server'
import { getUserId } from '@/lib/api-auth'
import { termesValides } from '@/lib/glossaire'
import type { TermeIndex } from '@/lib/glossaire-pur'

export async function GET(req: NextRequest) {
  const userId = await getUserId(req)
  if (!userId) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  const index: TermeIndex[] = (await termesValides()).map(t => ({
    id: t.id, terme: t.terme, synonymes: t.synonymes, anglais: t.anglais, definition: t.definition, nbPages: t.nbPages,
  }))
  return NextResponse.json(index, { headers: { 'Cache-Control': 'private, max-age=300' } })
}
