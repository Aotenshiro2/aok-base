import { createClient } from '@/lib/supabase/server'
import { redirect } from 'next/navigation'
import { prisma } from '@/lib/db'
import CanvasShell from '@/components/CanvasShell'
import MesCours from '@/components/MesCours'
import { catalogueCours } from '@/lib/cours-catalogue'
import { formationsLibres } from '@/lib/cours-libre-serveur'
import { estEquipe } from '@/lib/cours-liens'
import { devoirsDuMembre } from '@/lib/devoir-serveur'

export const dynamic = 'force-dynamic'

// « Mes cours » (base des cours, étape 1, 30/11/2026) : les formations de
// l'Académie, leurs sections et leçons, et sous chaque leçon les notes de cours
// du membre. Le Journal ne copie rien : il lit la base de l'Académie.
// Dessous (06/12/2026) : ses formations libres (YouTube, Skool, autre).
// Dans chaque formation (07/12/2026) : ses devoirs et « Ajouter un devoir ».
export default async function CoursPage() {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) redirect('/auth')

  const [catalogue, libres, dueCount, equipe, devoirs] = await Promise.all([
    catalogueCours(user.id, user.email ?? null),
    formationsLibres(user.id),
    prisma.canvas.count({ where: { userId: user.id, type: 'note-study', reviewedAt: null, nodes: { some: {} } } }),
    estEquipe(user.id),
    devoirsDuMembre(user.id),
  ])

  return (
    <CanvasShell user={{ email: user.email ?? '', name: user.user_metadata?.full_name ?? '' }} dueCount={dueCount}>
      <MesCours formations={catalogue.formations} formationsLibres={libres} equipe={equipe} devoirs={devoirs} />
    </CanvasShell>
  )
}
