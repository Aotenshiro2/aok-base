import { createClient } from '@/lib/supabase/server'
import { redirect } from 'next/navigation'
import CanvasShell from '@/components/CanvasShell'
import MesTrades, { type PremiereLecture } from '@/components/mes-trades/MesTrades'
import { debutDuMoisParis, lireSyntheseTrades } from '@/lib/synthese-trades-lecture'
import { lireBorne, type Synthese } from '@/lib/synthese-trades-pur'

// « Mes trades » (brief J2, 05/11/2026), à la place de « Documenter mes trades » :
// le prévu du Carnet face à l'effectif du broker. Le shell donne le canvas, la
// pilule des espaces (titrée « Mes trades ») et les actions du bas ; l'écran
// charge ses données lui-même (GET /api/trades/synthese), selon la période ;
// la page lui passe d'avance « Ce mois » (même lecture que la route).
export default async function JournalPage() {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) redirect('/auth')

  // Première lecture de « Ce mois » côté serveur (04/12/2026) : la lecture de
  // GET /api/trades/synthese, pour le même membre (user.id), lancée sans
  // l'attendre ; l'écran reçoit la promesse au lieu d'appeler l'API au montage.
  const depuis = debutDuMoisParis(new Date()).toISOString()
  const premiereLecture: Promise<PremiereLecture> = lireSyntheseTrades(user.id, { depuis: lireBorne(depuis, false), jusqu: null }).then(
    synthese => ({ depuis, synthese: JSON.parse(JSON.stringify(synthese)) as Synthese }),
    (err: unknown) => {
      console.error('[journal page] synthese', err)
      return { depuis, erreur: err instanceof Error ? err.message : 'Internal server error' }
    },
  )

  return (
    <CanvasShell user={{ email: user.email ?? '', name: user.user_metadata?.full_name ?? '' }}>
      <MesTrades premiereLecture={premiereLecture} />
    </CanvasShell>
  )
}
