import { createClient } from '@/lib/supabase/server'
import { redirect } from 'next/navigation'
import CanvasShell from '@/components/CanvasShell'
import GlossaireEquipe from '@/components/GlossaireEquipe'
import { estEquipe } from '@/lib/cours-liens'
import { termesEquipe } from '@/lib/glossaire'
import { sensLibresDeclares } from '@/lib/sens-sigles-serveur'

export const dynamic = 'force-dynamic'

// Équipe seulement (profiles.role = 'admin') : valider, corriger ou écarter les
// termes proposés du glossaire (01/12/2026), un par un ou en lot. En bas, les
// sens que les membres donnent à leurs sigles (04/12/2026, lecture seule).
export default async function GlossaireValiderPage() {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) redirect('/auth')
  if (!(await estEquipe(user.id))) redirect('/glossaire')

  const [termes, sensDeclares] = await Promise.all([termesEquipe(), sensLibresDeclares()])
  return (
    <CanvasShell user={{ email: user.email ?? '', name: user.user_metadata?.full_name ?? '' }}>
      <GlossaireEquipe initial={termes} sensDeclares={sensDeclares} />
    </CanvasShell>
  )
}
