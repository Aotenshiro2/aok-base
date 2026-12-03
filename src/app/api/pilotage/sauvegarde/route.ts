import { NextRequest, NextResponse } from 'next/server'
import { getUserId } from '@/lib/api-auth'
import { corsHeaders, corsPreflight } from '@/lib/support-cors'
import { prisma } from '@/lib/db'
import { decisionEcriture, lireCorps, TAILLE_MAX_OCTETS } from '@/lib/pilotage-sauvegarde-pur'

/**
 * « Ton profil te suit » (Pilotage, 03/12/2026, option A) : toutes les données
 * de Pilotage d'un membre en UN bloc JSON sur son compte (Bearer, CORS de
 * Pilotage). Toujours borné au userId du jeton.
 *
 * GET    → { donnees, majLe } ; { donnees: null, majLe: null } s'il n'y a rien.
 * PUT    { donnees: { [cle aok-*]: string }, majLe: ISO } → { majLe, tailleOctets }.
 *        413 au-delà de 1 Mo ; 409 { donnees, majLe } si le serveur a un bloc
 *        plus récent (le plus récent gagne : le client reprend celui-là).
 * DELETE → { efface: boolean } : la sauvegarde Pilotage du membre seulement,
 *        jamais le compte.
 */

export const dynamic = 'force-dynamic'
export const maxDuration = 20

const METHODES = 'GET, PUT, DELETE, OPTIONS'
const SANS_CACHE = { 'Cache-Control': 'private, no-store' }

export async function OPTIONS(req: NextRequest) {
  return corsPreflight(req, METHODES)
}

export async function GET(req: NextRequest) {
  const cors = corsHeaders(req, METHODES)
  const userId = await getUserId(req)
  if (!userId) return NextResponse.json({ error: 'Non connecté.' }, { status: 401, headers: cors })
  try {
    const ligne = await prisma.pilotageSauvegarde.findUnique({
      where: { userId },
      select: { donnees: true, majLe: true },
    })
    return NextResponse.json(
      ligne ? { donnees: ligne.donnees, majLe: ligne.majLe.toISOString() } : { donnees: null, majLe: null },
      { headers: { ...cors, ...SANS_CACHE } },
    )
  } catch (err) {
    console.error('[pilotage/sauvegarde GET]', err)
    return NextResponse.json({ error: 'Sauvegarde illisible pour le moment, réessaie.' }, { status: 503, headers: cors })
  }
}

export async function PUT(req: NextRequest) {
  const cors = corsHeaders(req, METHODES)
  const userId = await getUserId(req)
  if (!userId) return NextResponse.json({ error: 'Non connecté.' }, { status: 401, headers: cors })

  // Garde-fou avant de lire le corps : l'en-tête annonce déjà plus de 1 Mo
  // (marge pour l'enveloppe { donnees, majLe }).
  const annonce = Number(req.headers.get('content-length') ?? 0)
  if (annonce > TAILLE_MAX_OCTETS + 4096) {
    return NextResponse.json({ error: 'Sauvegarde trop lourde (1 Mo au plus).' }, { status: 413, headers: cors })
  }
  let corps: unknown
  try {
    corps = await req.json()
  } catch {
    return NextResponse.json({ error: 'Corps JSON attendu.' }, { status: 400, headers: cors })
  }
  const lu = lireCorps(corps)
  if (!lu.ok) return NextResponse.json({ error: lu.erreur }, { status: lu.statut, headers: cors })
  const { donnees, majLe, tailleOctets } = lu.corps

  try {
    const actuelle = await prisma.pilotageSauvegarde.findUnique({
      where: { userId },
      select: { donnees: true, majLe: true },
    })
    if (decisionEcriture(actuelle?.majLe ?? null, majLe) === 'conflit' && actuelle) {
      return NextResponse.json(
        { error: 'Ton compte a une sauvegarde plus récente.', donnees: actuelle.donnees, majLe: actuelle.majLe.toISOString() },
        { status: 409, headers: { ...cors, ...SANS_CACHE } },
      )
    }
    await prisma.pilotageSauvegarde.upsert({
      where: { userId },
      create: { userId, donnees, majLe, tailleOctets },
      update: { donnees, majLe, tailleOctets },
    })
    return NextResponse.json({ majLe: majLe.toISOString(), tailleOctets }, { headers: { ...cors, ...SANS_CACHE } })
  } catch (err) {
    console.error('[pilotage/sauvegarde PUT]', err)
    return NextResponse.json({ error: 'Sauvegarde impossible pour le moment, réessaie.' }, { status: 503, headers: cors })
  }
}

export async function DELETE(req: NextRequest) {
  const cors = corsHeaders(req, METHODES)
  const userId = await getUserId(req)
  if (!userId) return NextResponse.json({ error: 'Non connecté.' }, { status: 401, headers: cors })
  try {
    const { count } = await prisma.pilotageSauvegarde.deleteMany({ where: { userId } })
    return NextResponse.json({ efface: count > 0 }, { headers: { ...cors, ...SANS_CACHE } })
  } catch (err) {
    console.error('[pilotage/sauvegarde DELETE]', err)
    return NextResponse.json({ error: 'Effacement impossible pour le moment, réessaie.' }, { status: 503, headers: cors })
  }
}
