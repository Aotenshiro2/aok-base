import { createClient } from '@/lib/supabase/server'
import { notFound, redirect } from 'next/navigation'
import { prisma } from '@/lib/db'
import CanvasShell from '@/components/CanvasShell'
import SerieBacktest from '@/components/concepts/SerieBacktest'
import { lireSerieMembre } from '@/lib/backtest-serveur'

export const dynamic = 'force-dynamic'

// La série de backtest d'un concept (07/12/2026, lot 2) : ouverte depuis la page du concept.
export default async function SerieBacktestRoute({ params }: { params: Promise<{ tagId: string; id: string }> }) {
  const { tagId, id } = await params
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) redirect('/auth')
  if (!/^[A-Za-z0-9-]{1,64}$/.test(id) || !/^[A-Za-z0-9-]{1,64}$/.test(tagId)) notFound()

  const [serie, dueCount] = await Promise.all([
    lireSerieMembre(user.id, id),
    prisma.canvas.count({ where: { userId: user.id, type: 'note-study', reviewedAt: null, nodes: { some: {} } } }),
  ])
  if (!serie) notFound()
  // L'adresse suit le concept de la série : un autre tagId renvoie à la bonne page.
  if (serie.tagId && serie.tagId !== tagId) redirect(`/concepts/${encodeURIComponent(serie.tagId)}/backtest/${encodeURIComponent(id)}`)

  return (
    <CanvasShell user={{ email: user.email ?? '', name: user.user_metadata?.full_name ?? '' }} dueCount={dueCount}>
      <SerieBacktest initial={serie} retour={`/concepts/${encodeURIComponent(serie.tagId ?? tagId)}`} />
    </CanvasShell>
  )
}
