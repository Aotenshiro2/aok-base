import { createClient } from '@/lib/supabase/server'
import { redirect } from 'next/navigation'
import CanvasShell from '@/components/CanvasShell'
import LiensEquipe from '@/components/LiensEquipe'
import { estEquipe, liensAValider } from '@/lib/cours-liens'

export const dynamic = 'force-dynamic'

// Équipe seulement : valider ou écarter les liens concept -> leçon proposés par
// la recherche (base des cours, étape 2, 30/11/2026).
export default async function LiensCoursPage() {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) redirect('/auth')
  if (!(await estEquipe(user.id))) redirect('/cours')

  const concepts = await liensAValider()
  return (
    <CanvasShell user={{ email: user.email ?? '', name: user.user_metadata?.full_name ?? '' }}>
      <LiensEquipe initial={concepts} />
    </CanvasShell>
  )
}
