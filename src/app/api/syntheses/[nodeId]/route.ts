import { NextRequest, NextResponse } from 'next/server'
import { prisma } from '@/lib/db'
import { createClient } from '@/lib/supabase/server'
import { nettoyerSynthese } from '@/lib/concepts/synthese-pur'
import { deplacerSynthese, placeDansConcept, resoudreConcept, syntheseDuMembre } from '@/lib/concepts/synthese-serveur'

// Table d'étude, brique C (30/11/2026) : modifier, déplacer, supprimer un
// « 1 + 1 = 3 », depuis le canvas comme depuis la fiche du concept (qui ne
// connaît pas le canvas, d'où une route par nœud). Borné au membre.
// PATCH { texte?, concept?: { tagId } | { nom }, deplacer?: -1 | 1 }
// DELETE -> le nœud et ses deux traits (cascade en base). Aucun tag touché.

async function session() {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  return user
}

export async function PATCH(req: NextRequest, { params }: { params: Promise<{ nodeId: string }> }) {
  const user = await session()
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  const { nodeId } = await params
  const synthese = await syntheseDuMembre(user.id, nodeId)
  if (!synthese) return NextResponse.json({ error: 'Not found' }, { status: 404 })

  const body = await req.json().catch(() => ({}))

  if (body.deplacer === -1 || body.deplacer === 1) {
    if (!synthese.tagId) return NextResponse.json({ error: 'sans concept' }, { status: 400 })
    const ordre = await deplacerSynthese(user.id, nodeId, synthese.tagId, body.deplacer)
    return NextResponse.json({ ordre })
  }

  const data: { content?: string; tagId?: string; label?: string; orderInParent?: number } = {}
  if (body.texte !== undefined) {
    const texte = nettoyerSynthese(body.texte)
    if (!texte) return NextResponse.json({ error: 'phrase trop courte' }, { status: 400 })
    data.content = texte
  }
  if (body.concept !== undefined) {
    const concept = await resoudreConcept(user.id, body.concept)
    if (!concept) return NextResponse.json({ error: 'concept requis' }, { status: 400 })
    if (concept.id !== synthese.tagId) {
      // Changer de concept : le « 3 » prend la dernière place du nouveau.
      data.tagId = concept.id
      data.orderInParent = await placeDansConcept(user.id, concept.id)
    }
    data.label = concept.name
  }

  const node = await prisma.canvasNode.update({ where: { id: nodeId }, data })
  return NextResponse.json(node)
}

export async function DELETE(_req: NextRequest, { params }: { params: Promise<{ nodeId: string }> }) {
  const user = await session()
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  const { nodeId } = await params
  const synthese = await syntheseDuMembre(user.id, nodeId)
  if (!synthese) return NextResponse.json({ error: 'Not found' }, { status: 404 })
  await prisma.canvasNode.delete({ where: { id: nodeId } })
  return NextResponse.json({ ok: true })
}
