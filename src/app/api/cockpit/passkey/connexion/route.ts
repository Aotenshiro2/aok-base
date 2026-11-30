import { NextRequest, NextResponse } from 'next/server'
import { corsHeaders, corsPreflight } from '@/lib/support-cors'
import { lireCorpsPasskey } from '@/lib/passkey-pur'
import { connexionCockpit } from '@/lib/passkey'

/**
 * POST /api/cockpit/passkey/connexion (30/11) : la verification d'une
 * connexion par passkey au cockpit. Route PUBLIQUE (chemin exact dans
 * middleware.ts) : la garde est ici et dans passkey-pur.ts.
 *
 * Corps : { reponse } (le resultat de startAuthentication).
 * Le challenge est consomme (une fois), la cle retrouvee, la signature
 * verifiee, PUIS le compte relu : toujours dans cockpit_allowlist. Le serveur
 * genere alors le jeton Supabase comme le lien magique (generateLink
 * 'recovery', aucun email, jamais de compte cree) et rend son token_hash. Le
 * cockpit appelle verifyOtp({ token_hash, type }).
 *
 * Reponses :
 *   200 { ok: true, token_hash, type: 'recovery' }
 *   400 'lecture'       reponse illisible
 *   404 'inconnue'      cle inconnue : appareil pas enregistre
 *   410 'expire'        challenge expire, inconnu ou deja utilise
 *   401 'signature'     signature refusee
 *   403 'refuse'        compte sorti de l'allowlist
 *   429 'limite'        trop d'echecs pour ce compte dans l'heure
 *   502 'generation'    Supabase n'a pas rendu de jeton
 *   503 'config' | 'indisponible' | 'coupe'
 * Jamais le challenge ni le token_hash dans un log. Cache-Control: no-store.
 */

export const dynamic = 'force-dynamic'
export const maxDuration = 20

export function OPTIONS(req: NextRequest) {
  return corsPreflight(req)
}

export async function POST(req: NextRequest) {
  const headers: Record<string, string> = { ...corsHeaders(req), 'Cache-Control': 'no-store' }
  const corps = lireCorpsPasskey(await req.text().catch(() => ''))
  const r = await connexionCockpit(corps?.reponse)
  return NextResponse.json(r.corps, { status: r.status, headers })
}
