// La série de backtest d'un concept (07/12/2026, lot 2). Logique pure :
// src/lib/backtest-pur.ts ; base : src/lib/backtest-serveur.ts.
//
// GET ?id=…                                    -> { serie }
// GET ?tagId=…                                 -> { series } (ses séries sur ce concept)
// POST { tagId }                               -> { serie } 201
// PATCH { id, titre }                          -> { serie }
// PATCH { id, unites: ['5 min'] | ['5 min', '1 min'] } -> { serie }
// PATCH { id, bloc, texte }                    -> { serie } (notes, episode, video, comparaison ; vide : retiré)
// PATCH { id, jour, unite, champ, texte }      -> { serie } (champ : verdict | lien ; unite : 0 ou 1)
// PATCH { id, jour?, unite, capture: url }     -> { serie } (sans jour : une journée neuve) ; 409 si plein
// DELETE ?id=…&bloc=…                          -> { serie } (retire une capture)
import { NextRequest, NextResponse } from 'next/server'
import { getUserId } from '@/lib/api-auth'
import { captureAcceptee } from '@/lib/etude-prix-pur'
import { CAPTURES_MAX_JOUR, JOURS_MAX, jourValide, titreSaisi, uniteIndexValide, unitesSaisies } from '@/lib/backtest-pur'
import {
  ajouterCapture, creerSerie, ecrireJour, ecrireTexte, lireSerieMembre, reglerUnites, renommerSerie, retirerCapture, seriesDuConcept,
} from '@/lib/backtest-serveur'

const SANS_CACHE = { 'Cache-Control': 'no-store' }
const ID_VALIDE = /^[A-Za-z0-9-]{1,64}$/
const introuvable = () => NextResponse.json({ error: 'Série introuvable.' }, { status: 404 })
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
  const tagId = idLu(req.nextUrl.searchParams.get('tagId'))
  try {
    if (tagId) return NextResponse.json({ series: await seriesDuConcept(userId, tagId) }, { headers: SANS_CACHE })
    if (!id) return NextResponse.json({ error: 'Série manquante.' }, { status: 400 })
    const serie = await lireSerieMembre(userId, id)
    return serie ? NextResponse.json({ serie }, { headers: SANS_CACHE }) : introuvable()
  } catch (err) {
    console.error('[API /concepts/backtest GET]', err)
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 })
  }
}

export async function POST(req: NextRequest) {
  const userId = await getUserId(req)
  if (!userId) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  const tagId = idLu((await corpsDe(req))?.tagId)
  if (!tagId) return NextResponse.json({ error: 'Concept manquant.' }, { status: 400 })
  try {
    const serie = await creerSerie(userId, tagId)
    if (!serie) return NextResponse.json({ error: 'Concept introuvable.' }, { status: 404 })
    return NextResponse.json({ serie }, { status: 201, headers: SANS_CACHE })
  } catch (err) {
    console.error('[API /concepts/backtest POST]', err)
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 })
  }
}

export async function PATCH(req: NextRequest) {
  const userId = await getUserId(req)
  if (!userId) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  const corps = await corpsDe(req)
  const id = idLu(corps?.id)
  if (!id || !corps) return NextResponse.json({ error: 'Série manquante.' }, { status: 400 })
  const repondre = (s: unknown) => (s ? NextResponse.json({ serie: s }, { headers: SANS_CACHE }) : introuvable())
  const refuse = (m: string) => NextResponse.json({ error: m }, { status: 400 })
  try {
    if ('titre' in corps) {
      const titre = titreSaisi(corps.titre)
      if (!titre) return refuse('Le titre ne peut pas être vide.')
      return repondre(await renommerSerie(userId, id, titre))
    }
    if ('unites' in corps) {
      const unites = unitesSaisies(corps.unites)
      if (!unites) return refuse('Unité inconnue.')
      return repondre(await reglerUnites(userId, id, unites))
    }
    if ('capture' in corps) {
      if (!uniteIndexValide(corps.unite)) return refuse('Unité inconnue.')
      const jour = corps.jour === undefined || corps.jour === null ? null : corps.jour
      if (jour !== null && !jourValide(jour)) return refuse('Journée inconnue.')
      if (!captureAcceptee(corps.capture, process.env.NEXT_PUBLIC_SUPABASE_URL ?? '', userId)) return refuse('Capture refusée.')
      const r = await ajouterCapture(userId, id, jour, corps.unite, corps.capture as string)
      if (r === 'plein') {
        return NextResponse.json({ error: `${CAPTURES_MAX_JOUR} captures au plus par journée, ${JOURS_MAX} journées au plus.` }, { status: 409 })
      }
      return repondre(r)
    }
    if ('champ' in corps) {
      if (!jourValide(corps.jour) || !uniteIndexValide(corps.unite) || (corps.champ !== 'verdict' && corps.champ !== 'lien') || typeof corps.texte !== 'string') {
        return refuse('Journée, unité ou champ inconnu.')
      }
      const r = await ecrireJour(userId, id, corps.jour, corps.unite, corps.champ, corps.texte)
      if (r === 'refuse') return refuse('Texte ou lien refusé.')
      return repondre(r)
    }
    if (typeof corps.bloc === 'string' && typeof corps.texte === 'string') {
      const r = await ecrireTexte(userId, id, corps.bloc, corps.texte)
      if (r === 'refuse') return refuse('Texte ou lien refusé.')
      return repondre(r)
    }
    return refuse('Rien à enregistrer.')
  } catch (err) {
    console.error('[API /concepts/backtest PATCH]', err)
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 })
  }
}

export async function DELETE(req: NextRequest) {
  const userId = await getUserId(req)
  if (!userId) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  const id = idLu(req.nextUrl.searchParams.get('id'))
  const bloc = idLu(req.nextUrl.searchParams.get('bloc'))
  if (!id || !bloc) return NextResponse.json({ error: 'Série ou capture manquante.' }, { status: 400 })
  try {
    const serie = await retirerCapture(userId, id, bloc)
    return serie ? NextResponse.json({ serie }, { headers: SANS_CACHE }) : introuvable()
  } catch (err) {
    console.error('[API /concepts/backtest DELETE]', err)
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 })
  }
}
