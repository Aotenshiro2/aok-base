// L'étude de prix (06/12/2026, lot 3 du journal du jour). Logique pure :
// src/lib/etude-prix-pur.ts ; base : src/lib/etude-prix-serveur.ts.
//
// GET ?id=…                         -> { etude }
// POST { jour, marche? }            -> { etude, creee } (rouvre l'étude du jour et du marché si elle existe)
// PATCH { id, etape, phrase }       -> { etude } (phrase vide : le bloc est retiré)
// PATCH { id, etape, capture: url } -> { etude } ; 409 au-delà de 3 captures
// DELETE ?id=…&bloc=…               -> { etude } (retire une capture)
import { NextRequest, NextResponse } from 'next/server'
import { getUserId } from '@/lib/api-auth'
import { JOUR_VALIDE } from '@/lib/journal-du-jour-pur'
import { PHRASE_MAX, captureAcceptee, marcheSaisi, rangEtape } from '@/lib/etude-prix-pur'
import { ajouterCapture, lancerEtude, lireEtudeMembre, poserPhrase, retirerCapture } from '@/lib/etude-prix-serveur'

const SANS_CACHE = { 'Cache-Control': 'no-store' }
const ID_VALIDE = /^[A-Za-z0-9-]{1,64}$/
const introuvable = () => NextResponse.json({ error: 'Étude introuvable.' }, { status: 404 })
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
  if (!id) return NextResponse.json({ error: 'Étude manquante.' }, { status: 400 })
  try {
    const etude = await lireEtudeMembre(userId, id)
    return etude ? NextResponse.json({ etude }, { headers: SANS_CACHE }) : introuvable()
  } catch (err) {
    console.error('[API /journal/etude GET]', err)
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 })
  }
}

export async function POST(req: NextRequest) {
  const userId = await getUserId(req)
  if (!userId) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  const corps = await corpsDe(req)
  const jour = typeof corps?.jour === 'string' && JOUR_VALIDE.test(corps.jour) && !Number.isNaN(Date.parse(corps.jour)) ? corps.jour : null
  if (!jour) return NextResponse.json({ error: 'Jour invalide.' }, { status: 400 })
  const brut = corps?.marche
  const marche = marcheSaisi(brut)
  if (typeof brut === 'string' && brut.trim() && brut.trim() !== 'Sans marché' && !marche) {
    return NextResponse.json({ error: 'Marché illisible.' }, { status: 400 })
  }
  try {
    const { etude, creee } = await lancerEtude(userId, jour, marche)
    return NextResponse.json({ etude, creee }, { status: creee ? 201 : 200, headers: SANS_CACHE })
  } catch (err) {
    console.error('[API /journal/etude POST]', err)
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 })
  }
}

export async function PATCH(req: NextRequest) {
  const userId = await getUserId(req)
  if (!userId) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  const corps = await corpsDe(req)
  const id = idLu(corps?.id)
  const etape = typeof corps?.etape === 'string' && rangEtape(corps.etape) >= 0 ? corps.etape : null
  if (!id || !etape) return NextResponse.json({ error: 'Étude ou étape invalide.' }, { status: 400 })
  try {
    if (typeof corps?.phrase === 'string') {
      if (corps.phrase.length > PHRASE_MAX * 2) return NextResponse.json({ error: 'Phrase trop longue.' }, { status: 400 })
      const etude = await poserPhrase(userId, id, etape, corps.phrase)
      return etude ? NextResponse.json({ etude }, { headers: SANS_CACHE }) : introuvable()
    }
    if ('capture' in (corps ?? {})) {
      if (!captureAcceptee(corps?.capture, process.env.NEXT_PUBLIC_SUPABASE_URL ?? '', userId)) {
        return NextResponse.json({ error: 'Capture refusée.' }, { status: 400 })
      }
      const r = await ajouterCapture(userId, id, etape, corps!.capture as string)
      if (r === 'plein') return NextResponse.json({ error: 'Trois captures au plus par bloc.' }, { status: 409 })
      return r ? NextResponse.json({ etude: r }, { headers: SANS_CACHE }) : introuvable()
    }
    return NextResponse.json({ error: 'Rien à enregistrer.' }, { status: 400 })
  } catch (err) {
    console.error('[API /journal/etude PATCH]', err)
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 })
  }
}

export async function DELETE(req: NextRequest) {
  const userId = await getUserId(req)
  if (!userId) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  const id = idLu(req.nextUrl.searchParams.get('id'))
  const bloc = idLu(req.nextUrl.searchParams.get('bloc'))
  if (!id || !bloc) return NextResponse.json({ error: 'Étude ou capture manquante.' }, { status: 400 })
  try {
    const etude = await retirerCapture(userId, id, bloc)
    return etude ? NextResponse.json({ etude }, { headers: SANS_CACHE }) : introuvable()
  } catch (err) {
    console.error('[API /journal/etude DELETE]', err)
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 })
  }
}
