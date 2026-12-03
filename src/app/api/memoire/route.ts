import { NextRequest, NextResponse } from 'next/server'
import { getUserId } from '@/lib/api-auth'
import { corsHeaders, corsPreflight } from '@/lib/support-cors'
import { prisma } from '@/lib/db'
import { faitLu, lireApp, lireCorps, planRemplacement, TAILLE_MAX_OCTETS, valeurEnBase, type FaitLu } from '@/lib/memoire-membre-pur'

/**
 * Mémoire commune du compte AOK (accueil par dialogue de Pilotage, lot 2,
 * 04/12/2026) : les FAITS validés par le membre, rangés par app, jamais la
 * conversation. Bearer, CORS des apps AOK, toujours borné au userId du jeton.
 *
 * GET    ?app=pilotage → { app, faits: [{ cle, libelle, valeur, source, majLe }] }.
 * PUT    { app, source, faits: [{ cle, libelle, valeur }] } → { app, faits }.
 *        Remplace en bloc les faits de l'app (les clés absentes partent, les
 *        faits inchangés gardent leur date). 413 au-delà de 16 Ko ou 40 faits.
 * DELETE ?app=pilotage → { efface: nombre } : les faits de cette app
 *        seulement, jamais le compte ni les autres apps.
 */

export const dynamic = 'force-dynamic'
export const maxDuration = 20

const METHODES = 'GET, PUT, DELETE, OPTIONS'
const SANS_CACHE = { 'Cache-Control': 'private, no-store' }

export async function OPTIONS(req: NextRequest) {
  return corsPreflight(req, METHODES)
}

async function lireFaits(userId: string, app: string): Promise<FaitLu[]> {
  const lignes = await prisma.memoireMembre.findMany({
    where: { userId, app },
    select: { cle: true, valeur: true, source: true, majLe: true },
    orderBy: { creeLe: 'asc' },
  })
  return lignes.map(faitLu).filter((f): f is FaitLu => f !== null)
}

export async function GET(req: NextRequest) {
  const cors = corsHeaders(req, METHODES)
  const userId = await getUserId(req)
  if (!userId) return NextResponse.json({ error: 'Non connecté.' }, { status: 401, headers: cors })
  const app = lireApp(req.nextUrl.searchParams.get('app'))
  if (!app) return NextResponse.json({ error: 'App inconnue.' }, { status: 400, headers: cors })
  try {
    return NextResponse.json({ app, faits: await lireFaits(userId, app) }, { headers: { ...cors, ...SANS_CACHE } })
  } catch (err) {
    console.error('[memoire GET]', err)
    return NextResponse.json({ error: 'Mémoire illisible pour le moment, réessaie.' }, { status: 503, headers: cors })
  }
}

export async function PUT(req: NextRequest) {
  const cors = corsHeaders(req, METHODES)
  const userId = await getUserId(req)
  if (!userId) return NextResponse.json({ error: 'Non connecté.' }, { status: 401, headers: cors })

  const annonce = Number(req.headers.get('content-length') ?? 0)
  if (annonce > TAILLE_MAX_OCTETS) {
    return NextResponse.json({ error: 'Trop de faits à garder (16 Ko au plus).' }, { status: 413, headers: cors })
  }
  let corps: unknown
  try {
    corps = await req.json()
  } catch {
    return NextResponse.json({ error: 'Corps JSON attendu.' }, { status: 400, headers: cors })
  }
  const lu = lireCorps(corps)
  if (!lu.ok) return NextResponse.json({ error: lu.erreur }, { status: lu.statut, headers: cors })
  const { app, source, faits } = lu.corps

  try {
    const gardes = await prisma.memoireMembre.findMany({
      where: { userId, app },
      select: { cle: true, valeur: true, source: true, majLe: true },
    })
    const { aSupprimer, aEcrire } = planRemplacement(gardes, faits)
    const majLe = new Date()
    await prisma.$transaction([
      prisma.memoireMembre.deleteMany({ where: { userId, app, cle: { in: aSupprimer } } }),
      ...aEcrire.map(f =>
        prisma.memoireMembre.upsert({
          where: { userId_app_cle: { userId, app, cle: f.cle } },
          create: { userId, app, cle: f.cle, valeur: valeurEnBase(f), source, majLe },
          update: { valeur: valeurEnBase(f), source, majLe },
        }),
      ),
    ])
    return NextResponse.json({ app, faits: await lireFaits(userId, app) }, { headers: { ...cors, ...SANS_CACHE } })
  } catch (err) {
    console.error('[memoire PUT]', err)
    return NextResponse.json({ error: 'Mémoire impossible à garder pour le moment, réessaie.' }, { status: 503, headers: cors })
  }
}

export async function DELETE(req: NextRequest) {
  const cors = corsHeaders(req, METHODES)
  const userId = await getUserId(req)
  if (!userId) return NextResponse.json({ error: 'Non connecté.' }, { status: 401, headers: cors })
  const app = lireApp(req.nextUrl.searchParams.get('app'))
  if (!app) return NextResponse.json({ error: 'App inconnue.' }, { status: 400, headers: cors })
  try {
    const { count } = await prisma.memoireMembre.deleteMany({ where: { userId, app } })
    return NextResponse.json({ efface: count }, { headers: { ...cors, ...SANS_CACHE } })
  } catch (err) {
    console.error('[memoire DELETE]', err)
    return NextResponse.json({ error: 'Effacement impossible pour le moment, réessaie.' }, { status: 503, headers: cors })
  }
}
