import { NextRequest, NextResponse } from 'next/server'
import { prisma } from '@/lib/db'
import { createClient } from '@/lib/supabase/server'
import { conceptsDeNote } from '@/lib/concepts/rappels-pur'
import { KIND_SYNTHESE, conceptsProposes, nettoyerSynthese } from '@/lib/concepts/synthese-pur'
import { placeDansConcept, resoudreConcept, tagsConceptsParCle } from '@/lib/concepts/synthese-serveur'

// Table d'étude, brique C (30/11/2026) : « ton 1 + 1 = 3 ».
// GET  ?a=noteId&b=noteId -> les deux notes (titre, date) et les concepts où
//      ranger le « 3 » (communs d'abord). Lecture seule.
// POST { a, b, texte, concept: { tagId } | { nom }, x?, y? } -> crée le nœud
//      kind 'synthese' et ses deux traits depuis les notes. Aucune IA.
// Logique : lib/concepts/synthese-pur.ts ; accès base : synthese-serveur.ts.

async function session() {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  return user
}

export async function GET(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const user = await session()
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  const { id } = await params
  const canvas = await prisma.canvas.findFirst({ where: { id, userId: user.id }, select: { id: true } })
  if (!canvas) return NextResponse.json({ error: 'Not found' }, { status: 404 })

  const a = req.nextUrl.searchParams.get('a')
  const b = req.nextUrl.searchParams.get('b')
  if (!a || !b || a === b) return NextResponse.json({ error: 'deux notes attendues' }, { status: 400 })

  const notes = await prisma.note.findMany({
    where: { id: { in: [a, b] }, userId: user.id, deletedAt: null },
    select: {
      id: true, title: true, createdAt: true, firstSyncAt: true, concepts: true,
      tags: { select: { tag: { select: { name: true, category: true } } } },
    },
  })
  const na = notes.find(n => n.id === a)
  const nb = notes.find(n => n.id === b)
  if (!na || !nb) return NextResponse.json({ error: 'note introuvable' }, { status: 404 })

  const concepts = conceptsProposes(
    conceptsDeNote(na.tags.map(t => t.tag), na.concepts),
    conceptsDeNote(nb.tags.map(t => t.tag), nb.concepts),
    await tagsConceptsParCle(user.id),
  )
  const fiche = (n: typeof na) => ({ id: n.id, titre: n.title, date: (n.createdAt ?? n.firstSyncAt).toISOString() })
  return NextResponse.json({ notes: [fiche(na), fiche(nb)], concepts })
}

export async function POST(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const user = await session()
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  const { id } = await params
  const canvas = await prisma.canvas.findFirst({ where: { id, userId: user.id }, select: { id: true } })
  if (!canvas) return NextResponse.json({ error: 'Not found' }, { status: 404 })

  const body = await req.json().catch(() => ({}))
  const texte = nettoyerSynthese(body.texte)
  if (!texte) return NextResponse.json({ error: 'phrase trop courte' }, { status: 400 })
  if (typeof body.a !== 'string' || typeof body.b !== 'string' || body.a === body.b) {
    return NextResponse.json({ error: 'deux notes attendues' }, { status: 400 })
  }

  // Les deux cartes de note de CE canvas (le canvas est déjà borné au membre).
  const cartes = await prisma.canvasNode.findMany({
    where: { canvasId: id, noteId: { in: [body.a, body.b] }, kind: { not: 'concept' } },
    select: { id: true, noteId: true, x: true, y: true },
  })
  const ca = cartes.find(c => c.noteId === body.a)
  const cb = cartes.find(c => c.noteId === body.b)
  if (!ca || !cb) return NextResponse.json({ error: 'notes absentes du canvas' }, { status: 400 })

  const concept = await resoudreConcept(user.id, body.concept)
  if (!concept) return NextResponse.json({ error: 'concept requis' }, { status: 400 })

  const x = typeof body.x === 'number' && Number.isFinite(body.x) ? body.x : (ca.x + cb.x) / 2
  const y = typeof body.y === 'number' && Number.isFinite(body.y) ? body.y : Math.max(ca.y, cb.y) + 212
  const orderInParent = await placeDansConcept(user.id, concept.id)

  const { node, edges } = await prisma.$transaction(async tx => {
    const node = await tx.canvasNode.create({
      data: {
        canvasId: id, kind: KIND_SYNTHESE, content: texte,
        tagId: concept.id, label: concept.name, orderInParent,
        x, y, width: 260, height: 120,
      },
    })
    const edges = await Promise.all([ca, cb].map(async c => ({
      ...(await tx.canvasEdge.create({ data: { canvasId: id, fromId: c.id, toId: node.id, style: 'curved' } })),
      noteId: c.noteId as string,
    })))
    return { node, edges }
  })

  return NextResponse.json({ node, edges, concept }, { status: 201 })
}
