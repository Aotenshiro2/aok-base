import { createClient } from '@/lib/supabase/server'
import { redirect } from 'next/navigation'
import CanvasShell from '@/components/CanvasShell'
import GrapheConcepts from '@/components/GrapheConcepts'
import { lireConceptsDuGraphe } from '@/lib/graphe-concepts-lecture'
import { construireGraphe } from '@/lib/graphe-concepts-pur'

// Toujours frais, comme /concepts : un tag posé à l'instant doit apparaître.
export const dynamic = 'force-dynamic'

// 0.2, lot 4 — « Le graphe » : la vue d'ensemble de tes concepts, en lecture
// seule. Le calcul (nœuds, arêtes) se fait ici, côté serveur ; le client ne
// reçoit que des noms, des comptes et des paires, jamais d'identifiant de note.
export default async function PageGrapheConcepts() {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) redirect('/auth')

  const graphe = construireGraphe(await lireConceptsDuGraphe(user.id))

  return (
    <CanvasShell user={{ email: user.email ?? '', name: user.user_metadata?.full_name ?? '' }}>
      <GrapheConcepts graphe={graphe} />
    </CanvasShell>
  )
}
