import { NextRequest, NextResponse } from 'next/server'
import { corsPreflight } from '@/lib/support-cors'
import { repondre } from '@/lib/besoins/garde'
import { gardePasskeyCockpit } from '@/lib/passkey-garde'
import { lireCorpsPasskey } from '@/lib/passkey-pur'
import { enregistrementCockpit } from '@/lib/passkey'

/**
 * POST /api/cockpit/passkey/enregistrement (30/11) : verifie et enregistre la
 * passkey de l'appareil courant, sur le compte de la session. Session Cockpit
 * exigee (Bearer + cockpit_allowlist ou niveau animateur, passkey-garde.ts).
 * Corps : { reponse, nom? } (resultat de startRegistration, nom de l'appareil).
 * 200 { ok: true, appareil: { id, nom } } | 400 | 401 | 403 | 409 'plein' | 'doublon' | 410 'expire' | 503.
 */

export const dynamic = 'force-dynamic'
export const maxDuration = 20

export function OPTIONS(req: NextRequest) {
  return corsPreflight(req)
}

export async function POST(req: NextRequest) {
  const g = await gardePasskeyCockpit(req)
  if (!g.ok) return g.reponse
  const corps = lireCorpsPasskey(await req.text().catch(() => ''))
  const r = await enregistrementCockpit(g.userId, corps, req.headers.get('user-agent'))
  return repondre(r, { ...g.headers, 'Cache-Control': 'no-store' })
}

export function GET() {
  return NextResponse.json({ error: 'POST' }, { status: 405 })
}
