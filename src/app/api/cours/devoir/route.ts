// Le devoir (07/12/2026, lot 4). Logique pure : src/lib/devoir-pur.ts ;
// base : src/lib/devoir-serveur.ts.
//
// GET ?id=…                                   -> { devoir }
// POST { titre, formation }                   -> { devoir } 201 (formation : { type: 'academie', moduleSlug, formation }
//                                                 ou { type: 'libre', coursLibreId, formation })
// PATCH { id, titre }                         -> { devoir } (le titre anglais)
// PATCH { id, uniteHaute, uniteBasse }        -> { devoir }
// PATCH { id, bloc, texte }                   -> { devoir } (titre-fr, consigne, video, recit, ou un temps = son lien
//                                                 TradingView ; vide : le bloc est retiré)
// PATCH { id, temps, capture: url }           -> { devoir } ; 409 au-delà du maximum
// DELETE ?id=…&bloc=…                         -> { devoir } (retire une capture)
import { NextRequest, NextResponse } from 'next/server'
import { getUserId } from '@/lib/api-auth'
import { captureAcceptee } from '@/lib/etude-prix-pur'
import { CAPTURES_MAX_DEVOIR, rangTemps, rattachementSaisi, titreSaisi, uniteValide } from '@/lib/devoir-pur'
import {
  ajouterCaptureDevoir, creerDevoir, ecrireBloc, lireDevoirMembre, reglerUnites, renommerDevoir, retirerCaptureDevoir,
} from '@/lib/devoir-serveur'

const SANS_CACHE = { 'Cache-Control': 'no-store' }
const ID_VALIDE = /^[A-Za-z0-9-]{1,64}$/
const introuvable = () => NextResponse.json({ error: 'Devoir introuvable.' }, { status: 404 })
const idLu = (v: unknown) => (typeof v === 'string' && ID_VALIDE.test(v) ? v : null)

async function corpsDe(req: NextRequest): Promise<Record<string, unknown> | null> {
  try {
    const c = await req.json()
    return c && typeof c === 'object' && !Array.isArray(c) ? c : null
  } catch {
    return null
  }
}

export async function GET(req: NextRequest) {
  const userId = await getUserId(req)
  if (!userId) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  const id = idLu(req.nextUrl.searchParams.get('id'))
  if (!id) return NextResponse.json({ error: 'Devoir manquant.' }, { status: 400 })
  try {
    const devoir = await lireDevoirMembre(userId, id)
    return devoir ? NextResponse.json({ devoir }, { headers: SANS_CACHE }) : introuvable()
  } catch (err) {
    console.error('[API /cours/devoir GET]', err)
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 })
  }
}

export async function POST(req: NextRequest) {
  const userId = await getUserId(req)
  if (!userId) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  const corps = await corpsDe(req)
  const titre = titreSaisi(corps?.titre)
  const formation = rattachementSaisi(corps?.formation)
  if (!titre) return NextResponse.json({ error: 'Donne un titre au devoir.' }, { status: 400 })
  if (!formation) return NextResponse.json({ error: 'Formation inconnue.' }, { status: 400 })
  try {
    const devoir = await creerDevoir(userId, titre, formation)
    if (!devoir) return NextResponse.json({ error: 'Formation introuvable.' }, { status: 404 })
    return NextResponse.json({ devoir }, { status: 201, headers: SANS_CACHE })
  } catch (err) {
    console.error('[API /cours/devoir POST]', err)
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 })
  }
}

export async function PATCH(req: NextRequest) {
  const userId = await getUserId(req)
  if (!userId) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  const corps = await corpsDe(req)
  const id = idLu(corps?.id)
  if (!id || !corps) return NextResponse.json({ error: 'Devoir manquant.' }, { status: 400 })
  const repondre = (d: unknown) => (d ? NextResponse.json({ devoir: d }, { headers: SANS_CACHE }) : introuvable())
  try {
    if ('titre' in corps) {
      const titre = titreSaisi(corps.titre)
      if (!titre) return NextResponse.json({ error: 'Le titre ne peut pas être vide.' }, { status: 400 })
      return repondre(await renommerDevoir(userId, id, titre))
    }
    if ('uniteHaute' in corps || 'uniteBasse' in corps) {
      if (!uniteValide(corps.uniteHaute) || !uniteValide(corps.uniteBasse)) {
        return NextResponse.json({ error: 'Unité inconnue.' }, { status: 400 })
      }
      return repondre(await reglerUnites(userId, id, corps.uniteHaute, corps.uniteBasse))
    }
    if ('capture' in corps) {
      const temps = typeof corps.temps === 'string' && rangTemps(corps.temps) >= 0 ? corps.temps : null
      if (!temps) return NextResponse.json({ error: 'Temps inconnu.' }, { status: 400 })
      if (!captureAcceptee(corps.capture, process.env.NEXT_PUBLIC_SUPABASE_URL ?? '', userId)) {
        return NextResponse.json({ error: 'Capture refusée.' }, { status: 400 })
      }
      const r = await ajouterCaptureDevoir(userId, id, temps, corps.capture)
      if (r === 'plein') return NextResponse.json({ error: `${CAPTURES_MAX_DEVOIR} captures au plus par temps.` }, { status: 409 })
      return repondre(r)
    }
    if (typeof corps.bloc === 'string' && typeof corps.texte === 'string') {
      const r = await ecrireBloc(userId, id, corps.bloc, corps.texte)
      if (r === 'refuse') return NextResponse.json({ error: 'Texte ou lien refusé.' }, { status: 400 })
      return repondre(r)
    }
    return NextResponse.json({ error: 'Rien à enregistrer.' }, { status: 400 })
  } catch (err) {
    console.error('[API /cours/devoir PATCH]', err)
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 })
  }
}

export async function DELETE(req: NextRequest) {
  const userId = await getUserId(req)
  if (!userId) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  const id = idLu(req.nextUrl.searchParams.get('id'))
  const bloc = idLu(req.nextUrl.searchParams.get('bloc'))
  if (!id || !bloc) return NextResponse.json({ error: 'Devoir ou capture manquant.' }, { status: 400 })
  try {
    const devoir = await retirerCaptureDevoir(userId, id, bloc)
    return devoir ? NextResponse.json({ devoir }, { headers: SANS_CACHE }) : introuvable()
  } catch (err) {
    console.error('[API /cours/devoir DELETE]', err)
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 })
  }
}
