import { NextRequest, NextResponse } from 'next/server'
import { prisma } from '@/lib/db'
import { createClient } from '@/lib/supabase/server'
import { htmlToText } from '@/lib/utils'
import { conceptsDeNote, extraitCourt, suggererRappels, type NoteRappelable } from '@/lib/concepts/rappels-pur'

// Table d'étude, brique A (30/11/2026) : « Ça te rappelle peut-être… ».
// GET /api/canvas/:id/rappels?noteId=X -> 2 ou 3 autres notes de l'élève qui
// partagent au moins un concept avec X, hors notes déjà posées sur ce canvas.
// Lecture seule, notes du membre uniquement. Logique dans rappels-pur.ts.
export async function GET(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

  const { id } = await params
  const noteId = req.nextUrl.searchParams.get('noteId')
  if (!noteId) return NextResponse.json({ rappels: [] })

  const canvas = await prisma.canvas.findFirst({
    where: { id, userId: user.id },
    select: { nodes: { select: { noteId: true } } },
  })
  if (!canvas) return NextResponse.json({ error: 'Not found' }, { status: 404 })

  // Lecture légère d'abord (titres, dates, concepts) : le contenu ne se lit que
  // pour les 3 notes retenues.
  const notes = await prisma.note.findMany({
    where: { userId: user.id, deletedAt: null },
    select: {
      id: true, title: true, createdAt: true, lastModifiedAt: true, concepts: true,
      tags: { select: { tag: { select: { name: true, category: true } } } },
    },
  })
  const parId = new Map<string, NoteRappelable>(notes.map(n => [n.id, {
    id: n.id,
    titre: n.title,
    horodatage: (n.createdAt ?? n.lastModifiedAt).getTime(),
    concepts: conceptsDeNote(n.tags.map(t => t.tag), n.concepts),
  }]))
  const ancre = parId.get(noteId)
  if (!ancre) return NextResponse.json({ rappels: [] })

  const exclues = new Set(canvas.nodes.map(n => n.noteId).filter((x): x is string => !!x))
  const rappels = suggererRappels(ancre, [...parId.values()], exclues)
  if (rappels.length === 0) return NextResponse.json({ rappels: [] })

  const contenus = await prisma.note.findMany({
    where: { id: { in: rappels.map(r => r.id) }, userId: user.id },
    select: {
      id: true, content: true,
      messages: { where: { type: 'text' }, orderBy: { order: 'asc' }, take: 3, select: { content: true } },
    },
  })
  const texteDe = new Map(contenus.map(c => {
    const brut = c.content?.trim() ? c.content : c.messages.map(m => m.content).join(' ')
    return [c.id, extraitCourt(htmlToText(brut))]
  }))

  return NextResponse.json({
    rappels: rappels.map(r => ({ ...r, extrait: texteDe.get(r.id) ?? '' })),
  })
}
