import { NextRequest, NextResponse } from 'next/server'
import { corsHeaders, corsPreflight } from '@/lib/support-cors'
import { ipDuClient } from '@/lib/academie/pur'
import { optionsConnexionCockpit } from '@/lib/passkey'

/**
 * POST /api/cockpit/passkey/connexion/options (30/11) : un challenge de
 * connexion par passkey au cockpit. Route PUBLIQUE (chemin exact dans
 * middleware.ts) : la cadence par IP et au total est ici (passkey-pur.ts).
 *
 * Reponses :
 *   200 { ok: true, options }   a passer a startAuthentication({ optionsJSON })
 *   429 'limite'
 *   503 'config' | 'indisponible' | 'coupe' (COCKPIT_PASSKEY=off) : le cockpit garde le lien par email
 * Le challenge vit 5 minutes et ne sert qu'une fois. Jamais l'IP ni le challenge dans un log.
 */

export const dynamic = 'force-dynamic'
export const maxDuration = 20

export function OPTIONS(req: NextRequest) {
  return corsPreflight(req)
}

export async function POST(req: NextRequest) {
  const headers: Record<string, string> = { ...corsHeaders(req), 'Cache-Control': 'no-store' }
  const ip = ipDuClient(req.headers.get('x-forwarded-for'), req.headers.get('x-real-ip'))
  const r = await optionsConnexionCockpit(ip)
  return NextResponse.json(r.corps, { status: r.status, headers })
}
