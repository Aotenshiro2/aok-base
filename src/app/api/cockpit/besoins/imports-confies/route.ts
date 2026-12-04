import { NextRequest, NextResponse } from 'next/server'
import { corsPreflight } from '@/lib/support-cors'
import { gardeCockpit } from '@/lib/besoins/garde'
import { listerPartagesEquipe } from '@/lib/partage-imports'

export const dynamic = 'force-dynamic'

const METHODES = 'GET, OPTIONS'

/**
 * GET /api/cockpit/besoins/imports-confies (04/12/2026) : les fichiers que des
 * membres ont confies depuis Pilotage et dont l'accord tient (ni resolu, ni
 * echu, ni retire), les plus recents d'abord. Rend { fichiers: [{ id, nom,
 * extension, type, taille, nature, attente, precision, auto, accordLe,
 * jusquAu, deposeLe, ouvertures, derniereOuverture }] }. Aucun membre nomme,
 * aucun contenu. Ouvrir : POST .../imports-confies/:id/ouvrir.
 * Garde : Bearer Supabase + cockpit_allowlist (401, 403, 503).
 */

export function OPTIONS(req: NextRequest) {
  return corsPreflight(req, METHODES)
}

export async function GET(req: NextRequest) {
  const g = await gardeCockpit(req, METHODES)
  if (!g.ok) return g.reponse
  try {
    return NextResponse.json({ fichiers: await listerPartagesEquipe() }, { headers: { ...g.headers, 'Cache-Control': 'private, no-store' } })
  } catch (err) {
    console.error('[cockpit/besoins/imports-confies]', err)
    return NextResponse.json({ error: 'Base illisible : réessaie dans un instant.' }, { status: 503, headers: g.headers })
  }
}
