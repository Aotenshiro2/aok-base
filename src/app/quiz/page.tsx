import { createClient } from '@/lib/supabase/server'
import { redirect } from 'next/navigation'
import { prisma } from '@/lib/db'
import CanvasShell from '@/components/CanvasShell'
import QuizSession from '@/components/QuizSession'
import { preparerSession } from '@/lib/quiz-serveur'
import { lireFiltre } from '@/lib/quiz-pur'

export const dynamic = 'force-dynamic'

// Le quiz du jour (lot 6 de la méthode Notion, 07/12/2026) : ses captures, ses
// phrases, ses tags, revus en espacé ; lot B : ses notes de cours aussi, avec
// le filtre « Tout / Captures / Notes de cours » (?filtre=captures|cours).
// Logique dans src/lib/quiz-pur.ts.
export default async function QuizPage({ searchParams }: { searchParams: Promise<{ filtre?: string }> }) {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) redirect('/auth')
  const filtre = lireFiltre((await searchParams).filtre)

  const [session, dueCount] = await Promise.all([
    preparerSession(user.id, new Date(), filtre),
    // Même badge « Relire » que l'accueil
    prisma.canvas.count({ where: { userId: user.id, type: 'note-study', reviewedAt: null, nodes: { some: {} } } }),
  ])

  return (
    <CanvasShell user={{ email: user.email ?? '', name: user.user_metadata?.full_name ?? '' }} dueCount={dueCount}>
      <div className="flex-1 overflow-y-auto">
        <QuizSession key={filtre} initial={session} />
      </div>
    </CanvasShell>
  )
}
