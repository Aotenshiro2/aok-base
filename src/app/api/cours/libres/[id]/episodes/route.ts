import { NextRequest, NextResponse } from 'next/server'
import { getUserId } from '@/lib/api-auth'
import { estUuid, nettoyerNouvelEpisode } from '@/lib/cours-libre-pur'
import { ajouterEpisode } from '@/lib/cours-libre-serveur'

/** POST /api/cours/libres/[id]/episodes { titre, url? } : ajoute un épisode
 *  à la fin de la formation. Rend l'épisode créé. */
export async function POST(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const userId = await getUserId(req)
  if (!userId) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  const { id } = await params
  if (!estUuid(id)) return NextResponse.json({ error: 'Formation introuvable.' }, { status: 404 })
  const e = nettoyerNouvelEpisode(await req.json().catch(() => null))
  if (!e) return NextResponse.json({ error: 'Il faut un titre.' }, { status: 400 })
  try {
    const episode = await ajouterEpisode(userId, id, e)
    if (!episode) return NextResponse.json({ error: 'Formation introuvable.' }, { status: 404 })
    return NextResponse.json(episode, { status: 201 })
  } catch (err) {
    console.error('[API /cours/libres/episodes POST]', err)
    return NextResponse.json({ error: 'Impossible pour l\'instant.' }, { status: 503 })
  }
}
