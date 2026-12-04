import { NextRequest, NextResponse } from 'next/server'
import { timingSafeEqual } from 'node:crypto'
import { passeDeNuit } from '@/lib/partage-imports'

/**
 * GET /api/cron/pilotage-documents : la passe de nuit des documents de
 * Pilotage (04/12/2026), lancee par le cron Vercel (vercel.json, 01:30 UTC,
 * soit 02:30 ou 03:30 a Paris ; sur le plan Hobby un cron part dans son heure).
 * 1. Les accords echus tombent.
 * 2. Les fichiers en file (file = 'attente'), par membre, les plus anciens
 *    d'abord, lus avec le meme lecteur que POST /documents/lire tant que son
 *    compteur de lectures le permet ; la lecture est gardee (file = 'lu').
 *    Un fichier qui reste non reconnu : confie si le reglage « toujours
 *    confier » est actif, sinon un signal pilotage.import_releve_non_reconnu.
 * 3. Les fichiers confies relus sans IA : lus maintenant = resolus, accord
 *    tombe, mail court au membre.
 * Bornee dans le temps : ce qui reste attend la nuit suivante.
 *
 * Garde : Authorization: Bearer <CRON_SECRET>, comme /api/cron/liveclub.
 * Reponse : des nombres seulement.
 */

export const maxDuration = 300
export const dynamic = 'force-dynamic'

/** La file s'arrete a 200 s, la relecture des fichiers confies a 260 s : marge avant les 300 s. */
const BUDGET_FILE_MS = 200_000
const BUDGET_TOTAL_MS = 260_000

function autorise(req: NextRequest): boolean {
  const secret = process.env.CRON_SECRET?.trim()
  if (!secret) {
    console.warn('[cron/pilotage-documents] CRON_SECRET absent du projet journal : passage refuse.')
    return false
  }
  const recu = Buffer.from(req.headers.get('authorization') ?? '')
  const attendu = Buffer.from(`Bearer ${secret}`)
  return recu.length === attendu.length && timingSafeEqual(recu, attendu)
}

export async function GET(req: NextRequest) {
  if (!autorise(req)) return NextResponse.json({ ok: false, erreur: 'Unauthorized' }, { status: 401 })
  const debut = Date.now()
  try {
    const bilan = await passeDeNuit({ finFile: debut + BUDGET_FILE_MS, fin: debut + BUDGET_TOTAL_MS })
    console.log(`[cron/pilotage-documents] ${JSON.stringify(bilan)}`)
    return NextResponse.json({ ok: true, ...bilan })
  } catch (err) {
    console.error('[cron/pilotage-documents]', err)
    return NextResponse.json({ ok: false, erreur: 'passe interrompue' }, { status: 502 })
  }
}
