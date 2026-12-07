// Le rejeu d'une position (07/12/2026, lot 5). Logique pure :
// src/lib/rejeu-pur.ts ; base : src/lib/rejeu-serveur.ts.
//
// GET ?id=…                              -> { rejeu }
// POST { seanceId, tradeRef }            -> { rejeu } (le même s'il existe, sinon un neuf) ; 404 si le trade n'est pas au membre
// PATCH { id, titre }                    -> { rejeu }
// PATCH { id, bloc, valeur }             -> { rejeu } (etat, setup : texte ; qualite : A/B/C ; mots : liste ; vide : retiré)
// PATCH { id, etape, phrase }            -> { rejeu }
// PATCH { id, etape?, capture: url }     -> { rejeu } (sans etape : une étape neuve) ; 409 si plein
// PATCH { id, depuisCarnet: true }       -> { rejeu } (une étape par capture du trade dans le Carnet)
// DELETE ?id=…&bloc=…                    -> { rejeu } (retire une capture)
import { NextRequest, NextResponse } from 'next/server'
import { getUserId } from '@/lib/api-auth'
import { captureAcceptee } from '@/lib/etude-prix-pur'
import { ETAPES_MAX, etapeValide, idValide, titreSaisi } from '@/lib/rejeu-pur'
import {
  ajouterCapture, ecrirePhrase, ecrireTexte, lireRejeuMembre, ouvrirRejeu, partirDuCarnet, renommerRejeu, retirerCapture,
} from '@/lib/rejeu-serveur'

const SANS_CACHE = { 'Cache-Control': 'no-store' }
const introuvable = () => NextResponse.json({ error: 'Rejeu introuvable.' }, { status: 404 })
const idLu = (v: unknown) => (idValide(v) ? v : null)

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
  if (!id) return NextResponse.json({ error: 'Rejeu manquant.' }, { status: 400 })
  try {
    const rejeu = await lireRejeuMembre(userId, id)
    return rejeu ? NextResponse.json({ rejeu }, { headers: SANS_CACHE }) : introuvable()
  } catch (err) {
    console.error('[API /journal/rejeu GET]', err)
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 })
  }
}

export async function POST(req: NextRequest) {
  const userId = await getUserId(req)
  if (!userId) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  const corps = await corpsDe(req)
  const seanceId = idLu(corps?.seanceId)
  const tradeRef = idLu(corps?.tradeRef)
  if (!seanceId || !tradeRef) return NextResponse.json({ error: 'Trade manquant.' }, { status: 400 })
  try {
    const rejeu = await ouvrirRejeu(userId, seanceId, tradeRef)
    if (!rejeu) return NextResponse.json({ error: 'Trade introuvable.' }, { status: 404 })
    return NextResponse.json({ rejeu }, { headers: SANS_CACHE })
  } catch (err) {
    console.error('[API /journal/rejeu POST]', err)
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 })
  }
}

export async function PATCH(req: NextRequest) {
  const userId = await getUserId(req)
  if (!userId) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  const corps = await corpsDe(req)
  const id = idLu(corps?.id)
  if (!id || !corps) return NextResponse.json({ error: 'Rejeu manquant.' }, { status: 400 })
  const repondre = (r: unknown) => (r ? NextResponse.json({ rejeu: r }, { headers: SANS_CACHE }) : introuvable())
  const refuse = (m: string) => NextResponse.json({ error: m }, { status: 400 })
  try {
    if ('titre' in corps) {
      const titre = titreSaisi(corps.titre)
      if (!titre) return refuse('Le titre ne peut pas être vide.')
      return repondre(await renommerRejeu(userId, id, titre))
    }
    if (corps.depuisCarnet === true) return repondre(await partirDuCarnet(userId, id))
    if ('capture' in corps) {
      const etape = corps.etape === undefined || corps.etape === null ? null : corps.etape
      if (etape !== null && !etapeValide(etape)) return refuse('Étape inconnue.')
      if (!captureAcceptee(corps.capture, process.env.NEXT_PUBLIC_SUPABASE_URL ?? '', userId)) return refuse('Capture refusée.')
      const r = await ajouterCapture(userId, id, etape, corps.capture as string)
      if (r === 'plein') return NextResponse.json({ error: `Une capture par étape, ${ETAPES_MAX} étapes au plus.` }, { status: 409 })
      return repondre(r)
    }
    if ('phrase' in corps) {
      if (!etapeValide(corps.etape) || typeof corps.phrase !== 'string') return refuse('Étape inconnue.')
      const r = await ecrirePhrase(userId, id, corps.etape, corps.phrase)
      if (r === 'refuse') return refuse('Phrase refusée.')
      return repondre(r)
    }
    if (typeof corps.bloc === 'string' && 'valeur' in corps) {
      const r = await ecrireTexte(userId, id, corps.bloc, corps.valeur)
      if (r === 'refuse') return refuse('Texte refusé.')
      return repondre(r)
    }
    return refuse('Rien à enregistrer.')
  } catch (err) {
    console.error('[API /journal/rejeu PATCH]', err)
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 })
  }
}

export async function DELETE(req: NextRequest) {
  const userId = await getUserId(req)
  if (!userId) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  const id = idLu(req.nextUrl.searchParams.get('id'))
  const bloc = idLu(req.nextUrl.searchParams.get('bloc'))
  if (!id || !bloc) return NextResponse.json({ error: 'Rejeu ou capture manquant.' }, { status: 400 })
  try {
    const rejeu = await retirerCapture(userId, id, bloc)
    return rejeu ? NextResponse.json({ rejeu }, { headers: SANS_CACHE }) : introuvable()
  } catch (err) {
    console.error('[API /journal/rejeu DELETE]', err)
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 })
  }
}
