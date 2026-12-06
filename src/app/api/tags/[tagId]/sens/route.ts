import { NextRequest, NextResponse } from 'next/server'
import { getUserId } from '@/lib/api-auth'
import { prisma } from '@/lib/db'
import { termesDuConcept } from '@/lib/glossaire'
import { lireReponse, sensDuSigle } from '@/lib/sens-sigles-pur'
import { effacerSens, lireSens, poserSens } from '@/lib/sens-sigles-serveur'

/**
 * Le sens qu'un membre donne à un de ses concepts sigles (04/12/2026).
 *   GET    /api/tags/:tagId/sens  -> { tablePresente, reponse, sens: [{ id, terme }] }
 *   POST   /api/tags/:tagId/sens  { termeId } | { sensLibre }  -> { ok: true }
 *   DELETE /api/tags/:tagId/sens  -> { ok: true }  (« changer » : la question revient)
 * Borné au userId de la session : le tag d'un autre membre rend 404.
 * Table TagSens absente (migration non appliquée) : POST et DELETE rendent 503
 * `{ error: 'indisponible' }` ; l'écran ne pose pas la question dans ce cas.
 */

type Ctx = { params: Promise<{ tagId: string }> }

async function tagDuMembre(userId: string, tagId: string) {
  return prisma.tag.findFirst({ where: { id: tagId, userId }, select: { id: true, name: true } })
}

export async function GET(req: NextRequest, { params }: Ctx) {
  const userId = await getUserId(req)
  if (!userId) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  const { tagId } = await params
  const tag = await tagDuMembre(userId, tagId)
  if (!tag) return NextResponse.json({ error: 'Introuvable' }, { status: 404 })
  const [lu, termes] = await Promise.all([lireSens(userId, tag.id), termesDuConcept(tag.name)])
  return NextResponse.json({ ...lu, sens: sensDuSigle(tag.name, termes).map(t => ({ id: t.id, terme: t.terme })) })
}

export async function POST(req: NextRequest, { params }: Ctx) {
  const userId = await getUserId(req)
  if (!userId) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  const { tagId } = await params
  const tag = await tagDuMembre(userId, tagId)
  if (!tag) return NextResponse.json({ error: 'Introuvable' }, { status: 404 })

  const corps = await req.json().catch(() => null)
  const possibles = sensDuSigle(tag.name, await termesDuConcept(tag.name)).map(t => t.id)
  if (!possibles.length) return NextResponse.json({ error: 'Pas un sigle du glossaire' }, { status: 400 })
  const reponse = lireReponse(corps, possibles)
  if (!reponse) return NextResponse.json({ error: 'Réponse invalide' }, { status: 400 })

  try {
    const ok = await poserSens(userId, tag.id, reponse)
    if (!ok) return NextResponse.json({ error: 'indisponible' }, { status: 503 })
    return NextResponse.json({ ok: true, reponse })
  } catch (err) {
    console.error('[API /tags/sens POST]', err)
    return NextResponse.json({ error: 'Erreur serveur' }, { status: 500 })
  }
}

export async function DELETE(req: NextRequest, { params }: Ctx) {
  const userId = await getUserId(req)
  if (!userId) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  const { tagId } = await params
  const tag = await tagDuMembre(userId, tagId)
  if (!tag) return NextResponse.json({ error: 'Introuvable' }, { status: 404 })
  try {
    const ok = await effacerSens(userId, tag.id)
    if (!ok) return NextResponse.json({ error: 'indisponible' }, { status: 503 })
    return NextResponse.json({ ok: true })
  } catch (err) {
    console.error('[API /tags/sens DELETE]', err)
    return NextResponse.json({ error: 'Erreur serveur' }, { status: 500 })
  }
}
