import { createClient } from '@/lib/supabase/server'
import { notFound, redirect } from 'next/navigation'
import { prisma } from '@/lib/db'
import CanvasShell from '@/components/CanvasShell'
import RejeuPosition from '@/components/rejeu/RejeuPosition'
import { capturesDuCarnet, lireRejeuMembre } from '@/lib/rejeu-serveur'
import { lienTrade } from '@/lib/rejeu-pur'

export const dynamic = 'force-dynamic'

// Le rejeu d'une position (07/12/2026, lot 5) : ouvert depuis la fiche du trade dans « Mes trades ».
export default async function RejeuRoute({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) redirect('/auth')
  if (!/^[A-Za-z0-9_-]{1,64}$/.test(id)) notFound()

  const [rejeu, dueCount] = await Promise.all([
    lireRejeuMembre(user.id, id),
    prisma.canvas.count({ where: { userId: user.id, type: 'note-study', reviewedAt: null, nodes: { some: {} } } }),
  ])
  if (!rejeu) notFound()
  const carnet = rejeu.etapes.length === 0 ? (await capturesDuCarnet(user.id, rejeu)).length : 0

  return (
    <CanvasShell user={{ email: user.email ?? '', name: user.user_metadata?.full_name ?? '' }} dueCount={dueCount}>
      <RejeuPosition initial={rejeu} capturesCarnet={carnet} retour={rejeu.tradeRef ? lienTrade(rejeu.tradeRef) : '/journal'} />
    </CanvasShell>
  )
}
