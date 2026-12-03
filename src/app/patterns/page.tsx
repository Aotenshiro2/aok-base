import { createClient } from '@/lib/supabase/server'
import { redirect } from 'next/navigation'
import { prisma } from '@/lib/db'
import CanvasShell from '@/components/CanvasShell'
import PatternBoard, { PatternData, MomentEmotionnel, CaptureDeNote } from '@/components/PatternBoard'
import { estFriction } from '@/lib/concepts/friction-pur'
import { parseBlockContent, IMAGE_TYPES } from '@/lib/utils'
import { capturesRecentes } from '@/lib/pattern-captures-pur'

export const dynamic = 'force-dynamic'

// Fiches « Pattern Map » (Tendler) — cartographier l'escalade des problèmes récurrents.
export default async function PatternsPage() {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) redirect('/auth')
  const userId = user.id

  const [patterns, dueCount, annotations, blocsImages] = await Promise.all([
    prisma.pattern.findMany({ where: { userId }, orderBy: { updatedAt: 'desc' } }),
    // Notes réorganisées mais pas encore relues — même badge « Relire » que l'accueil
    prisma.canvas.count({ where: { userId, type: 'note-study', reviewedAt: null, nodes: { some: {} } } }),
    // 0.5 : la matière des fiches = ses jugements C/D de cause émotionnelle, avec sa phrase
    prisma.annotation.findMany({
      where: { userId, causeCategory: 'emotionnel' },
      select: { id: true, grade: true, phrase: true, createdAt: true, noteId: true, note: { select: { title: true } } },
      orderBy: { createdAt: 'desc' },
      take: 60,
    }),
    // Captures de ses notes (non supprimées), lecture seule : la matière de
    // « Depuis mes notes » sur une fiche. Les images en data: (lourdes, et
    // refusées sur une fiche) ne sont pas remontées.
    prisma.message.findMany({
      where: {
        note: { userId, deletedAt: null },
        OR: [{ type: { in: [...IMAGE_TYPES] } }, { content: { contains: '<img', mode: 'insensitive' } }],
        NOT: { content: { contains: 'data:image' } },
      },
      select: { id: true, content: true, type: true, noteId: true, note: { select: { title: true, lastModifiedAt: true } } },
      orderBy: [{ note: { lastModifiedAt: 'desc' } }, { order: 'desc' }],
      take: 150,
    }),
  ])

  const moments: MomentEmotionnel[] = annotations
    .filter(a => estFriction(a.grade) && a.phrase.trim())
    .slice(0, 12)
    .map(a => ({
      id: a.id,
      grade: a.grade,
      phrase: a.phrase.trim(),
      date: a.createdAt.toISOString(),
      noteId: a.noteId,
      noteTitre: a.note?.title ?? null,
    }))

  const captures: CaptureDeNote[] = capturesRecentes(blocsImages.map(b => ({
    id: b.id,
    src: parseBlockContent(b.content, b.type).imgSrc,
    noteId: b.noteId,
    noteTitre: b.note.title ?? null,
    date: b.note.lastModifiedAt.toISOString(),
  })))

  return (
    <CanvasShell user={{ email: user.email ?? '', name: user.user_metadata?.full_name ?? '' }} dueCount={dueCount}>
      <PatternBoard initial={patterns as unknown as PatternData[]} moments={moments} capturesNotes={captures} />
    </CanvasShell>
  )
}
