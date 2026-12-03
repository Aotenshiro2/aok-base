import { NextRequest, NextResponse } from 'next/server'
import { corsPreflight } from '@/lib/support-cors'
import { repondre } from '@/lib/besoins/garde'
import { gardePasskeyCockpit } from '@/lib/passkey-garde'
import { ipDuClient } from '@/lib/academie/pur'
import { optionsEnregistrementCockpit } from '@/lib/passkey'

/**
 * POST /api/cockpit/passkey/enregistrement/options (30/11) : un challenge pour
 * enregistrer l'appareil courant. Session Cockpit exigee (Bearer + cockpit_allowlist ou niveau animateur, passkey-garde.ts).
 * 200 { ok: true, options } | 401 | 403 | 409 'plein' | 429 'limite' | 503.
 */

export const dynamic = 'force-dynamic'
export const maxDuration = 20

export function OPTIONS(req: NextRequest) {
  return corsPreflight(req)
}

export async function POST(req: NextRequest) {
  const g = await gardePasskeyCockpit(req)
  if (!g.ok) return g.reponse
  const ip = ipDuClient(req.headers.get('x-forwarded-for'), req.headers.get('x-real-ip'))
  const r = await optionsEnregistrementCockpit(g.userId, ip)
  return repondre(r, { ...g.headers, 'Cache-Control': 'no-store' })
}

export function GET() {
  return NextResponse.json({ error: 'POST' }, { status: 405 })
}
