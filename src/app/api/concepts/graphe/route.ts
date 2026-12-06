import { NextRequest, NextResponse } from 'next/server'
import { getUserId } from '@/lib/api-auth'
import { lireConceptsDuGraphe } from '@/lib/graphe-concepts-lecture'

// Toujours frais : un concept posé à l'instant doit apparaître dans la vue.
export const dynamic = 'force-dynamic'

/**
 * GET /api/concepts/graphe — la matière de la « Vue concepts » du canvas
 * d'accueil (06/12/2026). Lecture seule, aucune écriture.
 *
 * Même lecture que /concepts/graphe (`lireConceptsDuGraphe`, bornée au userId
 * de la session à chaque niveau). Le calcul du graphe se fait chez le client,
 * qui croise les identifiants de notes avec les notes que l'accueil lui donne
 * déjà (titres compris) : aucun contenu de note ne part d'ici. Appelée
 * seulement quand le membre ouvre la vue, jamais au chargement de l'accueil.
 */
export async function GET(req: NextRequest) {
  const userId = await getUserId(req)
  if (!userId) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  const concepts = await lireConceptsDuGraphe(userId)
  return NextResponse.json(
    { concepts: concepts.filter(c => c.noteIds.length > 0) },
    { headers: { 'Cache-Control': 'private, no-store' } },
  )
}
