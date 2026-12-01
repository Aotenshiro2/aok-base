import { createClient } from '@/lib/supabase/server'
import { redirect } from 'next/navigation'
import CanvasShell from '@/components/CanvasShell'
import GlossaireListe from '@/components/GlossaireListe'
import { termesValides } from '@/lib/glossaire'
import { estEquipe } from '@/lib/cours-liens'

export const dynamic = 'force-dynamic'

// Le glossaire (01/12/2026) : tous les termes techniques validés, de A à Z, avec
// une petite explication ; au clic, les pages du PDF et les leçons associées
// (seulement celles des formations ouvertes au membre). Visible par tout compte.
export default async function GlossairePage({ searchParams }: { searchParams: Promise<{ t?: string }> }) {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) redirect('/auth')
  const [termes, equipe, { t }] = await Promise.all([termesValides(), estEquipe(user.id), searchParams])
  return (
    <CanvasShell user={{ email: user.email ?? '', name: user.user_metadata?.full_name ?? '' }}>
      <GlossaireListe termes={termes} ouvertInitial={typeof t === 'string' ? t : null} equipe={equipe} />
    </CanvasShell>
  )
}
