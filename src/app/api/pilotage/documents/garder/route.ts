import { NextRequest, NextResponse } from 'next/server'
import { getUserId } from '@/lib/api-auth'
import { corsHeaders, corsPreflight } from '@/lib/support-cors'
import { natureDuDocument } from '@/lib/documents-pilotage'
import { garderDocument } from '@/lib/documents-serveur'
import { palierDuMembre } from '@/lib/pilotage-niveau'
import { messageCoffrePlein } from '@/lib/pilotage-paliers'

export const maxDuration = 30

/**
 * POST /api/pilotage/documents/garder (04/12/2026, file d'attente et fichiers
 * a confier) : l'original part au coffre SANS lecture, et aucune lecture
 * n'est comptee.
 *
 * Corps : { nom, type, data (base64), enFile? } ; enFile vaut true par defaut
 * et marque file = 'attente' (lu les nuits suivantes, les plus anciens
 * d'abord, tant que le compteur du membre le permet). enFile: false : garde
 * sans file, pour etre confie a l'equipe (import des trades de Pilotage).
 * Memes controles que `lire` : session, 4,5 Mo de corps, place du coffre du
 * palier (413 au-dela, avec le message du coffre plein).
 * Rend { document: { id, nom, taille, type } }.
 */

const METHODES = 'POST, OPTIONS'
const TAILLE_MAX = 4_400_000

export async function OPTIONS(req: NextRequest) {
  return corsPreflight(req, METHODES)
}

export async function POST(req: NextRequest) {
  const cors = corsHeaders(req, METHODES)
  const userId = await getUserId(req)
  if (!userId) return NextResponse.json({ error: 'Non connecté.' }, { status: 401, headers: cors })

  const body = await req.json().catch(() => null)
  if (!body || typeof body !== 'object' || Array.isArray(body)) {
    return NextResponse.json({ error: 'Requête illisible.' }, { status: 400, headers: cors })
  }
  const nom = typeof body.nom === 'string' && body.nom.trim() ? body.nom.trim().slice(0, 200) : 'document'
  const type = typeof body.type === 'string' ? body.type.slice(0, 100) : ''
  const data = typeof body.data === 'string' ? body.data.replace(/^data:[^,]{0,100},/, '').replace(/\s+/g, '') : ''
  if (!data) return NextResponse.json({ error: 'Document manquant.' }, { status: 400, headers: cors })
  if (data.length > TAILLE_MAX) {
    return NextResponse.json(
      { error: 'Document trop lourd (4,5 Mo au plus) : envoie-le en plusieurs fichiers, ou page par page.' },
      { status: 413, headers: cors },
    )
  }
  const octets = Buffer.from(data, 'base64')
  if (octets.length === 0) return NextResponse.json({ error: 'Document vide ou mal encodé.' }, { status: 400, headers: cors })
  const enFile = body.enFile !== false

  try {
    const nature = natureDuDocument(nom, type, octets)
    const { palier } = await palierDuMembre(userId)
    const coffre = await garderDocument(userId, { nom, mime: nature.mime, octets, lecture: null, file: enFile ? 'attente' : null }, palier)
    if ('erreur' in coffre) {
      return NextResponse.json({ error: coffre.erreur }, { status: coffre.erreur === messageCoffrePlein(palier) ? 413 : 503, headers: cors })
    }
    return NextResponse.json({ document: coffre.document }, { headers: cors })
  } catch (err) {
    console.error('[pilotage/documents/garder]', err)
    return NextResponse.json({ error: 'Le coffre est indisponible pour le moment, réessaie.' }, { status: 500, headers: cors })
  }
}
