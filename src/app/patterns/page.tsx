import { createClient } from '@/lib/supabase/server'
import { redirect } from 'next/navigation'
import { prisma } from '@/lib/db'
import CanvasShell from '@/components/CanvasShell'
import PatternBoard, { PatternData, MomentEmotionnel } from '@/components/PatternBoard'
import { estFriction } from '@/lib/concepts/friction-pur'

export const dynamic = 'force-dynamic'

// Fiches « Pattern Map » (Tendler) — cartographier l'escalade des problèmes récurrents.
export default async function PatternsPage() {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) redirect('/auth')
  const userId = user.id

  const [patterns, dueCount, annotations] = await Promise.all([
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

  return (
    <CanvasShell user={{ email: user.email ?? '', name: user.user_metadata?.full_name ?? '' }} dueCount={dueCount}>
      <PatternBoard initial={patterns as unknown as PatternData[]} moments={moments} />
    </CanvasShell>
  )
}
