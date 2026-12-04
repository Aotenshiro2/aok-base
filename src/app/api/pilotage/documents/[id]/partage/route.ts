import { NextRequest, NextResponse } from 'next/server'
import { getUserId } from '@/lib/api-auth'
import { corsHeaders, corsPreflight } from '@/lib/support-cors'
import { poserPartage, retirerPartage } from '@/lib/partage-imports'
import { lireCorpsPartage } from '@/lib/partage-imports-pur'

/**
 * POST /api/pilotage/documents/:id/partage (04/12/2026, imports non reconnus
 * confies a l'equipe) : le membre confie UN document de son coffre (pas de
 * copie). Corps { nature?, attente?, precision? } (valeurs fermees, 280
 * caracteres sans caractere de controle). Rend { partage: { jusquAu } } :
 * l'accord tombe au plus tard dans 90 jours, plus tot si le format se lit ou
 * si le membre le retire. La carte Cockpit > Besoins « Pilotage : imports non
 * reconnus confies » est creee ou alimentee tout de suite, sans seuil.
 *
 * DELETE : retire l'accord (204). Le document d'un autre membre : 404.
 */

const METHODES = 'POST, DELETE, OPTIONS'
const RE_ID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

export async function OPTIONS(req: NextRequest) {
  return corsPreflight(req, METHODES)
}

export async function POST(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const cors = corsHeaders(req, METHODES)
  const userId = await getUserId(req)
  if (!userId) return NextResponse.json({ error: 'Non connecté.' }, { status: 401, headers: cors })
  const { id } = await params
  if (!RE_ID.test(id)) return NextResponse.json({ error: 'Document introuvable.' }, { status: 404, headers: cors })
  const texte = await req.text().catch(() => '')
  if (texte.length > 4096) return NextResponse.json({ error: 'Corps trop long.' }, { status: 400, headers: cors })
  let brut: unknown = {}
  if (texte.trim()) {
    try {
      brut = JSON.parse(texte)
    } catch {
      return NextResponse.json({ error: 'Requête illisible.' }, { status: 400, headers: cors })
    }
  }
  const corps = lireCorpsPartage(brut)
  if ('erreur' in corps) return NextResponse.json({ error: corps.erreur }, { status: 400, headers: cors })
  try {
    const r = await poserPartage(userId, id, corps)
    if (!r) return NextResponse.json({ error: 'Document introuvable.' }, { status: 404, headers: cors })
    return NextResponse.json({ partage: { jusquAu: r.jusquAu } }, { headers: cors })
  } catch (err) {
    console.error('[pilotage/documents/partage POST]', err)
    return NextResponse.json({ error: 'Indisponible pour le moment, réessaie.' }, { status: 500, headers: cors })
  }
}

export async function DELETE(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const cors = corsHeaders(req, METHODES)
  const userId = await getUserId(req)
  if (!userId) return NextResponse.json({ error: 'Non connecté.' }, { status: 401, headers: cors })
  const { id } = await params
  if (!RE_ID.test(id)) return NextResponse.json({ error: 'Document introuvable.' }, { status: 404, headers: cors })
  try {
    // Pas d'accord (deja retire, tombe) : 204 aussi, le resultat voulu est atteint.
    await retirerPartage(userId, id)
    return new NextResponse(null, { status: 204, headers: cors })
  } catch (err) {
    console.error('[pilotage/documents/partage DELETE]', err)
    return NextResponse.json({ error: 'Indisponible pour le moment, réessaie.' }, { status: 500, headers: cors })
  }
}
