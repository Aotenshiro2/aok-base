import { createClient } from '@/lib/supabase/server'
import { notFound, redirect } from 'next/navigation'
import { prisma } from '@/lib/db'
import CanvasShell from '@/components/CanvasShell'
import DevoirPage from '@/components/cours/Devoir'
import { lireDevoirMembre } from '@/lib/devoir-serveur'

export const dynamic = 'force-dynamic'

// Le devoir (07/12/2026, lot 4) : ouvert depuis « Mes cours », sur sa formation.
export default async function DevoirRoute({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) redirect('/auth')
  if (!/^[A-Za-z0-9-]{1,64}$/.test(id)) notFound()

  const [devoir, dueCount] = await Promise.all([
    lireDevoirMembre(user.id, id),
    prisma.canvas.count({ where: { userId: user.id, type: 'note-study', reviewedAt: null, nodes: { some: {} } } }),
  ])
  if (!devoir) notFound()

  const r = devoir.rattachement
  const retour = !r ? '/cours' : r.type === 'academie' ? `/cours#f-${r.moduleSlug}` : `/cours#f-libre-${r.coursLibreId}`
  return (
    <CanvasShell user={{ email: user.email ?? '', name: user.user_metadata?.full_name ?? '' }} dueCount={dueCount}>
      <DevoirPage initial={devoir} retour={retour} />
    </CanvasShell>
  )
}
