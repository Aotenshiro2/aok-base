import { NextRequest, NextResponse } from 'next/server'
import { droitsAcademie } from '@/lib/academie/droits'
import { lireLeconParId } from '@/lib/academie/catalogue'
import { lireFicheParId, lireImageFiche } from '@/lib/academie/fiche'
import { cleAutorisee, corsFiche, estUuid, leconServable, typeImage, type LigneFiche } from '@/lib/academie/fiche-pur'
import { compteDuJeton, tronquer } from '@/lib/academie/http'
import { ouvertureLecon } from '@/lib/academie/pur'
import { messageErreur } from '@/lib/liveclub/pur'

/**
 * GET /api/academie/fiche/image?id=<ficheId>&cle=<cle> : une image de la
 * fiche de cours cachee (05/12/2026). Les url absolues rendues par
 * GET /api/academie/fiche pointent ici.
 *
 * Meme Bearer et meme regle que la fiche : la lecon de la fiche est publiee et
 * s'ouvre pour ce compte, la cle figure dans images de la fiche. Les octets
 * viennent du bucket prive academie-ressources (BUCKET_IMAGES_FICHE), sous
 * fiches/<leconId>/<nom>.webp (scripts/ecrire-fiche-cours.mjs).
 *
 * Reponses (aucun corps hors 200, le Carnet saute sans bruit) :
 *   200 octets, Content-Type image/png | image/jpeg | image/webp
 *   401 pas de jeton, ou jeton refuse
 *   404 demande illisible, fiche ou lecon absente, pas d'acces, cle hors liste, fichier absent
 *   503 base, Auth, Stripe ou Storage illisible, ou cle de service absente
 * Ne compte pas dans le quota.
 */

export const maxDuration = 30

export function OPTIONS(req: NextRequest) {
  return new NextResponse(null, { status: 204, headers: corsFiche(req.headers.get('origin')) })
}

export async function GET(req: NextRequest) {
  const cors = corsFiche(req.headers.get('origin'))
  const vide = (status: number) => new NextResponse(null, { status, headers: { ...cors, 'Cache-Control': 'no-store' } })

  let userId: string | null
  try {
    userId = await compteDuJeton(req)
  } catch (err) {
    console.warn(`[academie/fiche/image] verification du jeton impossible : ${messageErreur(err)}`)
    return vide(503)
  }
  if (!userId) return vide(401)

  const id = req.nextUrl.searchParams.get('id') ?? ''
  const cle = req.nextUrl.searchParams.get('cle') ?? ''
  if (!estUuid(id)) return vide(404)

  let fiche: LigneFiche | null
  try {
    fiche = await lireFicheParId(id)
    if (!fiche || !cleAutorisee(fiche.images, cle)) return vide(404)
    const lecon = await lireLeconParId(fiche.lecon_id)
    if (!leconServable(lecon)) return vide(404)
    const droits = await droitsAcademie(userId)
    const ouverture = ouvertureLecon(droits, lecon!)
    if (ouverture.acces === 'inconnu') return vide(503)
    if (ouverture.acces !== 'ouvert') return vide(404)
  } catch (err) {
    console.warn(`[academie/fiche/image] lecture impossible : ${messageErreur(err)}`)
    return vide(503)
  }

  const type = typeImage(cle)
  if (!type) return vide(404)
  const image = await lireImageFiche(cle)
  if (!image.ok) {
    if (image.erreur === 'introuvable') {
      console.warn(`[academie/fiche/image] fichier absent fiche=${id} compte=${tronquer(userId)}`)
      return vide(404)
    }
    console.warn(`[academie/fiche/image] Storage ${image.erreur} fiche=${id}`)
    return vide(503)
  }

  return new NextResponse(image.octets, {
    status: 200,
    headers: {
      ...cors,
      'Content-Type': type,
      'Content-Length': String(image.octets.byteLength),
      // Personnelle (derriere le jeton) : le navigateur seulement, 10 minutes.
      'Cache-Control': 'private, max-age=600',
      'X-Content-Type-Options': 'nosniff',
    },
  })
}
