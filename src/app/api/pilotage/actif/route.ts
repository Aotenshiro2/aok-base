import { NextRequest, NextResponse } from 'next/server'
import { prisma } from '@/lib/db'
import { getUserId } from '@/lib/api-auth'
import { corsHeaders, corsPreflight } from '@/lib/support-cors'
import { ecrireActivite } from '@/lib/activite-jour'

/**
 * POST /api/pilotage/actif (Bearer, CORS de Pilotage), SANS CORPS : « ce compte
 * a ouvert Pilotage aujourd'hui » (07/12/2026, demande du Cockpit, go de Brice).
 *
 * Un jour ouvert = une fois (décision du 11/11) : une ligne "ActiviteJour"
 * (app 'pilotage', appareil 'web', consultees = 1), upsert sur (membre, app,
 * appareil, jour), donc idempotente. Le jour est fixé ICI (Europe/Paris), jamais
 * lu du navigateur. Aucune donnée de Pilotage ne passe : ni trades, ni montants,
 * ni rien du localStorage. aok_activite_par_jour lit déjà "ActiviteJour" : le jour
 * remonte dans aok_points_jours au prochain rafraîchissement.
 *
 * Réponse : { ok: true, jour: 'AAAA-MM-JJ' }.
 */

export const dynamic = 'force-dynamic'
export const maxDuration = 10

const METHODES = 'POST, OPTIONS'

function jourDeParis(maintenant = new Date()): string {
  return new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Paris', year: 'numeric', month: '2-digit', day: '2-digit' }).format(maintenant)
}

export async function OPTIONS(req: NextRequest) {
  return corsPreflight(req, METHODES)
}

export async function POST(req: NextRequest) {
  const cors = corsHeaders(req, METHODES)
  const userId = await getUserId(req)
  if (!userId) return NextResponse.json({ error: 'Non connecté.' }, { status: 401, headers: cors })
  try {
    const jour = jourDeParis()
    await ecrireActivite(prisma, userId, 'pilotage', 'web', [
      { jour, ecrits: 0, mentor: 0, trades: 0, jugements: 0, consultees: 1 },
    ])
    return NextResponse.json({ ok: true, jour }, { headers: { ...cors, 'Cache-Control': 'no-store' } })
  } catch (err) {
    console.error('[pilotage/actif]', err)
    return NextResponse.json({ error: 'Signal non enregistré.' }, { status: 503, headers: cors })
  }
}
