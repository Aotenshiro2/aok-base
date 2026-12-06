// Le journal du jour (04/12/2026) : calendrier, analyse top-down d'un jour pour
// un marché, case « Complété ». Logique pure : src/lib/journal-du-jour-pur.ts.
//
// GET ?depuis=AAAA-MM-JJ&jusqu=AAAA-MM-JJ (62 jours au plus)
//     -> { jours: [{ jour, marches: [...] }], etudes: [{ id, jour, marche, remplies, total }], completes: { jour: [marchés] }, completeDisponible, rangementDisponible }
// GET ?jour=AAAA-MM-JJ&marche=EURUSD
//     -> { analyse, completes: [marchés], completeDisponible, rangementDisponible }
// PUT { jour, marche, complete } -> { marches } ; 503 si la table de la case manque.
import { NextRequest, NextResponse } from 'next/server'
import { getUserId } from '@/lib/api-auth'
import { JOUR_VALIDE, analyseTopDown, decalerJour, regrouperParJour } from '@/lib/journal-du-jour-pur'
import { lireCompletes, lireNotesPeriode, poserComplete } from '@/lib/journal-du-jour-serveur'
import { lireEtudesPeriode } from '@/lib/etude-prix-serveur'

const SANS_CACHE = { 'Cache-Control': 'no-store' }
const PERIODE_MAX_JOURS = 62

const jourLu = (v: string | null) => (v && JOUR_VALIDE.test(v) && !Number.isNaN(Date.parse(v)) ? v : null)

export async function GET(req: NextRequest) {
  const userId = await getUserId(req)
  if (!userId) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  const p = req.nextUrl.searchParams
  try {
    const jour = jourLu(p.get('jour'))
    if (jour) {
      const marche = (p.get('marche') ?? '').trim()
      if (!marche || marche.length > 40) return NextResponse.json({ error: 'Marché manquant.' }, { status: 400 })
      const [{ notes, rangementDisponible }, completes] = await Promise.all([
        lireNotesPeriode(userId, jour, jour),
        lireCompletes(userId, jour, jour),
      ])
      return NextResponse.json({
        analyse: analyseTopDown(notes, jour, marche),
        completes: completes.parJour[jour] ?? [],
        completeDisponible: completes.disponible,
        rangementDisponible,
      }, { headers: SANS_CACHE })
    }
    const depuis = jourLu(p.get('depuis'))
    const jusqu = jourLu(p.get('jusqu'))
    if (!depuis || !jusqu || jusqu < depuis || decalerJour(depuis, PERIODE_MAX_JOURS) < jusqu) {
      return NextResponse.json({ error: 'Période invalide.' }, { status: 400 })
    }
    const [{ notes, rangementDisponible }, completes, etudes] = await Promise.all([
      lireNotesPeriode(userId, depuis, jusqu),
      lireCompletes(userId, depuis, jusqu),
      lireEtudesPeriode(userId, depuis, jusqu),
    ])
    const jours = [...regrouperParJour(notes)].map(([j, marches]) => ({ jour: j, marches }))
    return NextResponse.json({
      jours,
      etudes,
      completes: completes.parJour,
      completeDisponible: completes.disponible,
      rangementDisponible,
    }, { headers: SANS_CACHE })
  } catch (err) {
    console.error('[API /journal/jour GET]', err)
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 })
  }
}

export async function PUT(req: NextRequest) {
  const userId = await getUserId(req)
  if (!userId) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  let corps: { jour?: unknown; marche?: unknown; complete?: unknown }
  try { corps = await req.json() } catch { return NextResponse.json({ error: 'Corps illisible.' }, { status: 400 }) }
  const jour = jourLu(typeof corps.jour === 'string' ? corps.jour : null)
  const marche = typeof corps.marche === 'string' ? corps.marche.trim() : ''
  if (!jour || !marche || marche.length > 40 || typeof corps.complete !== 'boolean') {
    return NextResponse.json({ error: 'Jour, marché ou case invalides.' }, { status: 400 })
  }
  try {
    const marches = await poserComplete(userId, jour, marche, corps.complete)
    if (marches === null) {
      return NextResponse.json({ error: 'La case « Complété » n\'est pas encore disponible.' }, { status: 503 })
    }
    return NextResponse.json({ marches }, { headers: SANS_CACHE })
  } catch (err) {
    console.error('[API /journal/jour PUT]', err)
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 })
  }
}
