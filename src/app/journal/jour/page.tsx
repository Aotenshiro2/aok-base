import { createClient } from '@/lib/supabase/server'
import { redirect } from 'next/navigation'
import CanvasShell from '@/components/CanvasShell'
import JournalDuJour from '@/components/journal-du-jour/JournalDuJour'
import { jourParis } from '@/lib/journal-du-jour-pur'

// Le journal du jour (04/12/2026) : « le carnet sert à prendre les
// informations, le journal sert à les documenter et à les parcourir » (Brice).
// Calendrier en mois ou en semaine, marchés étudiés par jour, case « Complété »,
// analyse top-down par UT. L'écran lit ses données lui-même (/api/journal/jour).
export default async function JournalDuJourPage() {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) redirect('/auth')

  return (
    <CanvasShell user={{ email: user.email ?? '', name: user.user_metadata?.full_name ?? '' }}>
      <JournalDuJour aujourdhui={jourParis(new Date()) ?? new Date().toISOString().slice(0, 10)} />
    </CanvasShell>
  )
}
