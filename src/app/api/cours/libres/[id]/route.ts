import { NextRequest, NextResponse } from 'next/server'
import { getUserId } from '@/lib/api-auth'
import { estUuid } from '@/lib/cours-libre-pur'
import { retirerFormation } from '@/lib/cours-libre-serveur'

/** DELETE /api/cours/libres/[id] : retirer une formation libre de « Mes
 *  cours ». Pose deletedAt, rien n'est effacé (ni la formation, ni ses notes). */
export async function DELETE(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const userId = await getUserId(req)
  if (!userId) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  const { id } = await params
  if (!estUuid(id)) return NextResponse.json({ error: 'Formation introuvable.' }, { status: 404 })
  try {
    const ok = await retirerFormation(userId, id)
    return ok ? NextResponse.json({ ok: true }) : NextResponse.json({ error: 'Formation introuvable.' }, { status: 404 })
  } catch (err) {
    console.error('[API /cours/libres DELETE]', err)
    return NextResponse.json({ error: 'Impossible pour l\'instant.' }, { status: 503 })
  }
}
