import { NextRequest, NextResponse } from 'next/server'
import { corsPreflight } from '@/lib/support-cors'
import { gardeCockpit } from '@/lib/besoins/garde'
import { ouvrirPourEquipe } from '@/lib/partage-imports'

export const dynamic = 'force-dynamic'

const METHODES = 'POST, OPTIONS'
const RE_ID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

/**
 * POST /api/cockpit/besoins/imports-confies/:id/ouvrir (04/12/2026) : l'equipe
 * ouvre un fichier confie. Seulement tant que l'accord tient (404 sinon).
 * L'ouverture est tracee (PartageImportOuverture : qui, quand) AVANT que le
 * lien soit rendu ; un lien signe d'une heure, regenere a chaque clic.
 * Rend { url, expireDans }. Garde : Bearer Supabase + cockpit_allowlist.
 */

export function OPTIONS(req: NextRequest) {
  return corsPreflight(req, METHODES)
}

export async function POST(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const g = await gardeCockpit(req, METHODES)
  if (!g.ok) return g.reponse
  const { id } = await params
  if (!RE_ID.test(id)) return NextResponse.json({ error: 'Fichier introuvable.' }, { status: 404, headers: g.headers })
  try {
    const r = await ouvrirPourEquipe(id, g.userId)
    if ('absent' in r) return NextResponse.json({ error: "Fichier introuvable, ou l'accord du membre est tombé." }, { status: 404, headers: g.headers })
    if ('erreur' in r) return NextResponse.json({ error: r.erreur }, { status: 502, headers: g.headers })
    return NextResponse.json(r, { headers: { ...g.headers, 'Cache-Control': 'private, no-store' } })
  } catch (err) {
    console.error('[cockpit/besoins/imports-confies/ouvrir]', err)
    return NextResponse.json({ error: 'Base illisible : réessaie dans un instant.' }, { status: 503, headers: g.headers })
  }
}
