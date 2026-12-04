import { NextRequest, NextResponse } from 'next/server'
import { getUserId } from '@/lib/api-auth'
import { corsHeaders, corsPreflight } from '@/lib/support-cors'
import { lireBorne } from '@/lib/synthese-trades-pur'
import { lireSyntheseTrades } from '@/lib/synthese-trades-lecture'

/**
 * La synthèse des trades du membre (brief J1, J4, 05/11/2026), en LECTURE
 * seule : le « prévu » tapé dans le Carnet face à l'« effectif » du broker. Lue
 * par l'écran « Mes trades » (/journal, brief J2) ; des données propres,
 * lisibles par API. Auth getUserId : cookie du journal ou Bearer du Carnet ;
 * CORS comme les routes de Pilotage. Tout est borné au userId du jeton.
 *
 * GET ?depuis=&jusqu= : date (« 2026-10-01 », jour compris) ou instant ISO,
 * sur le startedAt des trades du Carnet et l'entrée des positions sans note.
 * Rend `{ trades, positionsSansNote, resume }` (synthese-trades-pur.ts) :
 * chaque trade du Carnet de la période (Note.trades, notes non supprimées) avec
 * son prévu (prix tapés, rPrevu), son effectif (positions liées par segmentRef,
 * les copies sur plusieurs comptes comprises), les écarts, le ressenti (warmup
 * de la note le plus proche avant le trade, cooldown du trade), le dernier
 * jugement et ses captures (blocs image de la note rattachés au trade, URL
 * http(s) seulement) ; les positions du broker de la période sans trade du
 * Carnet ; le résumé. Brief J2 : chaque trade porte son `ordre` dans la note,
 * et l'effectif ses `sorties` (les exécutions d'un compte : sorties partielles).
 * La lecture vit dans synthese-trades-lecture.ts, partagée avec la page /journal.
 */

const METHODES = 'GET, OPTIONS'

export async function OPTIONS(req: NextRequest) {
  return corsPreflight(req, METHODES)
}

export async function GET(req: NextRequest) {
  const cors = corsHeaders(req, METHODES)
  const userId = await getUserId(req)
  if (!userId) return NextResponse.json({ error: 'Non connecté.' }, { status: 401, headers: cors })

  const p = req.nextUrl.searchParams
  const depuis = lireBorne(p.get('depuis'), false)
  const jusqu = lireBorne(p.get('jusqu'), true)
  if (Number.isNaN(depuis) || Number.isNaN(jusqu)) {
    return NextResponse.json({ error: 'Date illisible (depuis / jusqu) : « 2026-10-01 » ou un instant ISO.' }, { status: 400, headers: cors })
  }
  const periode = { depuis, jusqu }

  try {
    const synthese = await lireSyntheseTrades(userId, periode)
    return NextResponse.json(synthese, { headers: cors })
  } catch (err) {
    console.error('[trades/synthese GET]', err)
    return NextResponse.json({ error: err instanceof Error ? err.message : 'Internal server error' }, { status: 500, headers: cors })
  }
}
