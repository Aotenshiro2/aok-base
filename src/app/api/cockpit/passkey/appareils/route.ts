import { NextRequest } from 'next/server'
import { corsPreflight } from '@/lib/support-cors'
import { repondre } from '@/lib/besoins/garde'
import { gardePasskeyCockpit } from '@/lib/passkey-garde'
import { lireCorps } from '@/lib/emails-confirmation-pur'
import { listerAppareils, retirerAppareil } from '@/lib/passkey'

/**
 * Les appareils (passkeys) du compte connecte (30/11). Session Cockpit exigee
 * (Bearer + cockpit_allowlist ou niveau animateur, passkey-garde.ts). Jamais les appareils d'un autre compte.
 *   GET                 200 { ok: true, appareils: [{ id, nom, ajoute_le, utilise_le }] }
 *   DELETE { id }       200 { ok: true } | 400 | 404 (pas sur ce compte)
 */

export const dynamic = 'force-dynamic'
export const maxDuration = 20

const METHODES = 'GET, DELETE, OPTIONS'

export function OPTIONS(req: NextRequest) {
  return corsPreflight(req, METHODES)
}

export async function GET(req: NextRequest) {
  const g = await gardePasskeyCockpit(req, METHODES)
  if (!g.ok) return g.reponse
  return repondre(await listerAppareils(g.userId), { ...g.headers, 'Cache-Control': 'no-store' })
}

export async function DELETE(req: NextRequest) {
  const g = await gardePasskeyCockpit(req, METHODES)
  if (!g.ok) return g.reponse
  const corps = lireCorps(await req.text().catch(() => ''))
  return repondre(await retirerAppareil(g.userId, corps?.id), { ...g.headers, 'Cache-Control': 'no-store' })
}
