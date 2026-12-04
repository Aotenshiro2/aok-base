import { NextRequest, NextResponse } from 'next/server'
import { getUserId } from '@/lib/api-auth'
import { corsHeaders, corsPreflight } from '@/lib/support-cors'
import { lireReglage, poserReglage } from '@/lib/partage-imports'
import { lireCorpsReglage } from '@/lib/partage-imports-pur'

export const dynamic = 'force-dynamic'

/**
 * GET et PUT /api/pilotage/documents/partage/reglage (04/12/2026) : le reglage
 * « toujours confier » du membre (table PartageImportReglage). Actif, la passe
 * de nuit confie d'elle-meme un fichier en file qui reste non reconnu ; Pilotage
 * confie sans case ni question. GET rend { toujours } (false par defaut) ;
 * PUT { toujours } le pose et le rend.
 */

const METHODES = 'GET, PUT, OPTIONS'

export async function OPTIONS(req: NextRequest) {
  return corsPreflight(req, METHODES)
}

export async function GET(req: NextRequest) {
  const cors = corsHeaders(req, METHODES)
  const userId = await getUserId(req)
  if (!userId) return NextResponse.json({ error: 'Non connecté.' }, { status: 401, headers: cors })
  try {
    return NextResponse.json({ toujours: await lireReglage(userId) }, { headers: { ...cors, 'Cache-Control': 'private, no-store' } })
  } catch (err) {
    console.error('[pilotage/documents/partage/reglage GET]', err)
    return NextResponse.json({ error: 'Indisponible pour le moment, réessaie.' }, { status: 500, headers: cors })
  }
}

export async function PUT(req: NextRequest) {
  const cors = corsHeaders(req, METHODES)
  const userId = await getUserId(req)
  if (!userId) return NextResponse.json({ error: 'Non connecté.' }, { status: 401, headers: cors })
  const corps = lireCorpsReglage(await req.json().catch(() => null))
  if ('erreur' in corps) return NextResponse.json({ error: corps.erreur }, { status: 400, headers: cors })
  try {
    return NextResponse.json({ toujours: await poserReglage(userId, corps.toujours) }, { headers: cors })
  } catch (err) {
    console.error('[pilotage/documents/partage/reglage PUT]', err)
    return NextResponse.json({ error: 'Indisponible pour le moment, réessaie.' }, { status: 500, headers: cors })
  }
}
