import { NextRequest, NextResponse } from 'next/server'
import { getUserId } from '@/lib/api-auth'
import { lireVersions } from '@/lib/note-versions-serveur'

/**
 * GET /api/notes/[id]/versions : la version du jour de la note (copie figée à
 * la première modification après sa journée) et l'historique des
 * modifications suivantes. Borné au membre de la session. Lecture seule.
 */
export async function GET(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const userId = await getUserId(req)
  if (!userId) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  const { id } = await params
  const v = await lireVersions(userId, id)
  if (!v) return NextResponse.json({ error: 'Not found' }, { status: 404 })
  return NextResponse.json(v, { headers: { 'Cache-Control': 'no-store' } })
}
