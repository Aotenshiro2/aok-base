// Annotation des captures (07/12/2026, lot A). Logique pure :
// src/lib/annotation-pur.ts ; base : src/lib/annotation-serveur.ts.
//
// POST { srcs: string[] }        -> { active, calques: { [src]: calque } } (lecture groupée, 120 adresses au plus)
// PUT  { src, calque }           -> { calque } (calque vide : retiré) ; 404 si la capture n'est pas au membre ;
//                                   503 si la table n'est pas encore en base
//
// Réservé au Journal : le Carnet n'appelle pas cette route et ses routes de
// synchro ne rendent pas les calques.
import { NextRequest, NextResponse } from 'next/server'
import { getUserId } from '@/lib/api-auth'
import { adresseCapture, validerCalque } from '@/lib/annotation-pur'
import { LECTURE_MAX, ecrireCalque, lireCalques, tablePresente } from '@/lib/annotation-serveur'

const SANS_CACHE = { 'Cache-Control': 'no-store' }

async function corpsDe(req: NextRequest): Promise<Record<string, unknown> | null> {
  try {
    const c = await req.json()
    return c && typeof c === 'object' && !Array.isArray(c) ? c : null
  } catch {
    return null
  }
}

export async function POST(req: NextRequest) {
  const userId = await getUserId(req)
  if (!userId) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  const corps = await corpsDe(req)
  if (!corps || !Array.isArray(corps.srcs)) return NextResponse.json({ error: 'Adresses manquantes.' }, { status: 400 })
  const srcs = [...new Set(corps.srcs.slice(0, LECTURE_MAX).map(adresseCapture).filter((s): s is string => !!s))]
  try {
    const active = await tablePresente()
    const calques = active ? await lireCalques(userId, srcs) : {}
    return NextResponse.json({ active, calques }, { headers: SANS_CACHE })
  } catch (err) {
    console.error('[dessins] lecture', err)
    return NextResponse.json({ error: 'Lecture impossible.' }, { status: 500 })
  }
}

export async function PUT(req: NextRequest) {
  const userId = await getUserId(req)
  if (!userId) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  const corps = await corpsDe(req)
  const src = adresseCapture(corps?.src)
  if (!corps || !src) return NextResponse.json({ error: 'Capture manquante.' }, { status: 400 })
  const v = validerCalque(corps.calque)
  if (!v.ok) return NextResponse.json({ error: v.erreur }, { status: 400 })
  try {
    const r = await ecrireCalque(userId, src, v.calque)
    if (r === 'absente') return NextResponse.json({ error: 'L\'annotation n\'est pas encore activée sur le Journal.' }, { status: 503 })
    if (r === 'introuvable') return NextResponse.json({ error: 'Capture introuvable.' }, { status: 404 })
    return NextResponse.json({ calque: v.calque }, { headers: SANS_CACHE })
  } catch (err) {
    console.error('[dessins] écriture', err)
    return NextResponse.json({ error: 'Enregistrement impossible.' }, { status: 500 })
  }
}
