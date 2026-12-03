import { createClient } from '@/lib/supabase/server'
import { redirect } from 'next/navigation'
import { prisma } from '@/lib/db'
import CanvasShell from '@/components/CanvasShell'
import RitualBoard, { RitualData } from '@/components/RitualBoard'
import { bilanTradesNote } from '@/lib/rituel-trades-pur'

export const dynamic = 'force-dynamic'

// Rituel de séance (Tendler / masterclass perte) : warmup avant, cooldown après.
export default async function SessionPage() {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) redirect('/auth')
  const userId = user.id

  const [rituals, dueCount, abc, notes] = await Promise.all([
    prisma.ritual.findMany({ where: { userId }, orderBy: { createdAt: 'desc' } }),
    // Notes réorganisées mais pas encore relues — même badge « Relire » que l'accueil
    prisma.canvas.count({ where: { userId, type: 'note-study', reviewedAt: null, nodes: { some: {} } } }),
    // 0.6 : le « chantier du moment » de la carte A/B/C, rappelé avant la séance
    prisma.abcGame.findUnique({ where: { userId }, select: { focus: true } }),
    // 0.7 : les notes des 120 derniers jours, rapprochées de chaque séance par jour (côté navigateur, à l'heure locale)
    prisma.note.findMany({
      where: { userId, createdAt: { gte: new Date(Date.now() - 120 * 86400000) } },
      select: { id: true, title: true, createdAt: true, trades: true },
      orderBy: { createdAt: 'asc' },
      take: 500,
    }),
  ])
  // 0.7 : les notes A/B/C/D déjà posées sur les trades de ces notes (bilan et C/D du jour)
  const annotations = notes.length === 0 ? [] : await prisma.annotation.findMany({
    where: { userId, noteId: { in: notes.map(n => n.id) }, tradeRef: { not: null } },
    select: { noteId: true, tradeRef: true, grade: true, phrase: true },
  })

  return (
    <CanvasShell user={{ email: user.email ?? '', name: user.user_metadata?.full_name ?? '' }} dueCount={dueCount}>
      <RitualBoard
        initial={rituals as unknown as RitualData[]}
        focus={abc?.focus?.trim() || null}
        notes={notes.flatMap(n => n.createdAt ? [{ id: n.id, title: n.title, createdAt: n.createdAt.toISOString(), ...bilanTradesNote(n.trades, annotations.filter(a => a.noteId === n.id)) }] : [])}
      />
    </CanvasShell>
  )
}
