import { NextRequest, NextResponse } from 'next/server'
import { getUserId } from '@/lib/api-auth'
import { corsHeaders, corsPreflight } from '@/lib/support-cors'
import { quotaDuMembre } from '@/lib/pilotage-niveau'
import { MESSAGE_LECTURES_EPUISEES, apresUneLecture, quotaDe } from '@/lib/pilotage-paliers'
import { compteAuQuota, lireCorpsCapture, reponseExtraireTrades } from '@/lib/extraire-trades-pur'
import { imageDuMembre, lireCaptureParIA } from '@/lib/extraire-trades-serveur'

// Une image lue par l'IA : quelques secondes, au-delà des 10 s par défaut par prudence.
export const maxDuration = 60

/**
 * POST /api/carnet/extraire-trades : « Captures TradingView en trades à noter »
 * (Carnet 1.13.0, contrat du 01/12/2026). Sœur de /api/carnet/lire-ordre :
 * même moteur, même compteur, rien n'est écrit, jamais vers Pilotage.
 *
 * UNE image par appel (le Carnet boucle) : { extensionNoteId, messageRef, url },
 * l'url étant celle rendue par /api/upload-image, dans le dossier du membre
 * (400 sinon ; le serveur relit la capture depuis sa propre base). Rend
 * { nature: 'graphique'|'releve'|'autre', trades: TradeLu[], remarque, quota } ;
 * trades vide hors graphique. Un graphique compte une lecture du palier, le
 * classement seul non (le quota rendu reste alors celui d'avant).
 * 401 ; 400 ; 413 (capture trop lourde) ; 429 { error, quota } quand les
 * lectures sont épuisées ; 502, 503, 504 si l'IA ou le stockage ne répond pas
 * (rien n'est compté).
 */

const METHODES = 'POST, OPTIONS'

export async function OPTIONS(req: NextRequest) {
  return corsPreflight(req, METHODES)
}

export async function POST(req: NextRequest) {
  const cors = corsHeaders(req, METHODES)
  const userId = await getUserId(req)
  if (!userId) return NextResponse.json({ error: 'Non connecté.' }, { status: 401, headers: cors })

  const corps = lireCorpsCapture(await req.json().catch(() => null), userId, process.env.NEXT_PUBLIC_SUPABASE_URL ?? '')
  if (!corps.ok) return NextResponse.json({ error: corps.erreur }, { status: 400, headers: cors })

  try {
    const etat = await quotaDuMembre(userId)
    if (!etat.autorise) return NextResponse.json({ error: MESSAGE_LECTURES_EPUISEES, quota: etat.quota }, { status: 429, headers: cors })
    const image = await imageDuMembre(userId, corps.fichier)
    if ('erreur' in image) {
      return NextResponse.json({ error: image.erreur, quota: etat.quota }, { status: image.statut, headers: cors })
    }
    const lu = await lireCaptureParIA(userId, image.media, image.data, corps.messageRef)
    if ('erreur' in lu) {
      return NextResponse.json(
        { error: lu.erreur, quota: etat.quota, ...(lu.indisponible ? { indisponible: true } : {}) },
        { status: lu.statut, headers: cors },
      )
    }
    const quota = compteAuQuota(lu.lecture.nature)
      ? quotaDe(apresUneLecture({ ...etat.entree, maintenant: new Date() }), etat.palier)
      : etat.quota
    console.log(`[carnet/extraire-trades] ${etat.palier}, ${lu.lecture.nature}, ${lu.lecture.trades.length} trade(s)`)
    return NextResponse.json(reponseExtraireTrades(lu.lecture, quota), { headers: cors })
  } catch (err) {
    console.error('[carnet/extraire-trades]', err instanceof Error ? err.message.split('\n')[0].slice(0, 160) : err)
    return NextResponse.json({ error: 'Lecture impossible pour le moment, réessaie.' }, { status: 500, headers: cors })
  }
}
