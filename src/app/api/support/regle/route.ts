import { NextRequest, NextResponse } from 'next/server'
import { getUserId } from '@/lib/api-auth'
import { corsHeaders, corsPreflight } from '@/lib/support-cors'
import { repriseActive } from '@/lib/reprise/config'
import { fermerDemandeSite } from '@/lib/reprise/fermeture'

/**
 * POST /api/support/regle — (07/12, reprise lot 3, T6) « Ma demande est
 * réglée, je n'ai plus besoin d'un humain » : la personne ferme sa demande
 * (D7 : elle seule la ferme). Proprietaire du fil seulement, fils du site
 * seulement (Telegram : le bouton du bot). Derriere REPRISE_ACTIVE : eteint,
 * 404 comme si la route n'existait pas.
 *
 * Corps : { threadId }. Reponse : { ok, etat } ; deja fermee : ok false,
 * raison 'deja_fermee' (le widget cache le bouton, rien d'autre).
 */
export function OPTIONS(req: NextRequest) {
  return corsPreflight(req)
}

export async function POST(req: NextRequest) {
  const cors = corsHeaders(req)
  if (!repriseActive()) return NextResponse.json({ error: 'Not found' }, { status: 404, headers: cors })
  const userId = await getUserId(req)
  if (!userId) return NextResponse.json({ error: 'Unauthorized' }, { status: 401, headers: cors })
  const body = await req.json().catch(() => ({}))
  const threadId = typeof body.threadId === 'string' ? body.threadId.slice(0, 64) : null
  if (!threadId) return NextResponse.json({ error: 'threadId requis' }, { status: 400, headers: cors })
  const issue = await fermerDemandeSite(threadId, userId)
  if (issue.ok) return NextResponse.json({ ok: true, etat: issue.etat }, { headers: cors })
  const status = issue.raison === 'introuvable' ? 404 : issue.raison === 'deja_fermee' ? 200 : 500
  return NextResponse.json({ ok: false, raison: issue.raison, etat: issue.etat ?? null }, { status, headers: cors })
}
