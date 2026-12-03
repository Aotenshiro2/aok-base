// La garde des routes passkey du cockpit qui exigent une session (03/12/2026) :
// /api/cockpit/passkey/enregistrement/options, /enregistrement et /appareils.
//
// Qui passe : la session Supabase ET (cockpit_allowlist OU cockpit_niveaux au
// niveau 'animateur'). C'est le meme controle que la connexion par passkey et
// le lien par email (commit 4d43c6d du 30/11) : un compte animateur qui entre
// dans le cockpit par le lien peut enregistrer et retirer SES appareils.
//
// Ces routes ne lisent et n'ecrivent que les passkeys du compte de la session
// (aok_passkeys.profile_id = ce compte). Aucune table du cockpit n'est lue ni
// rendue : rien de ce que voit un animateur ne change.
//
// A n'utiliser QUE pour ces trois routes. Toute autre route du cockpit garde
// gardeCockpit (allowlist seule).

import { NextRequest, NextResponse } from 'next/server'
import { prisma } from '@/lib/db'
import { getUserId } from '@/lib/api-auth'
import { corsHeaders } from '@/lib/support-cors'
import type { Garde } from '@/lib/besoins/garde'

export async function gardePasskeyCockpit(req: NextRequest, methodes?: string): Promise<Garde> {
  const headers = corsHeaders(req, methodes)
  const userId = await getUserId(req)
  if (!userId) return { ok: false, reponse: NextResponse.json({ error: 'Unauthorized' }, { status: 401, headers }) }
  try {
    const r = await prisma.$queryRaw<{ ok: number }[]>`
      select 1 as ok from public.cockpit_allowlist where user_id = ${userId}::uuid
      union all
      select 1 as ok from public.cockpit_niveaux where user_id = ${userId}::uuid and niveau = 'animateur'
      limit 1`
    if (r.length === 0) return { ok: false, reponse: NextResponse.json({ error: 'Réservé au cockpit' }, { status: 403, headers }) }
  } catch {
    return { ok: false, reponse: NextResponse.json({ error: 'Base illisible : réessaie dans un instant.' }, { status: 503, headers }) }
  }
  return { ok: true, userId, headers }
}
