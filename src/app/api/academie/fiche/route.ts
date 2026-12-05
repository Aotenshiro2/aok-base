import { NextRequest, NextResponse } from 'next/server'
import { droitsAcademie } from '@/lib/academie/droits'
import { lireCatalogue, lireLeconParId } from '@/lib/academie/catalogue'
import { compterFicheServie, lireFicheDeLecon } from '@/lib/academie/fiche'
import {
  besoinDuCatalogue, choisirLecon, corsFiche, issueFiche, leconServable, lireDemandeFiche, origineImages,
  type LigneFiche,
} from '@/lib/academie/fiche-pur'
import { compteDuJeton, tronquer } from '@/lib/academie/http'
import { ouvertureLecon } from '@/lib/academie/pur'
import { resoudreNiveauIA } from '@/lib/ia-niveau'
import { verifierBudget } from '@/lib/ia-budget'
import { messageErreur } from '@/lib/liveclub/pur'

/**
 * GET /api/academie/fiche : la fiche de cours CACHEE d'une lecon, pour le
 * Carnet du Trader (05/12/2026). Table academie_fiches (migration
 * prisma/migrations-manual/20261205120000_academie_fiches.sql).
 *
 * Appel : GET ?module=<slug>&lecon=<slug>[&leconId=<uuid>]
 *   Authorization: Bearer <jeton Supabase du Carnet>
 *   X-Extension-Source: trading-notes-extension (informatif, pas exige)
 * leconId valide passe avant les slugs.
 *
 * Reponses :
 *   200 { fiche: { id, leconId, titre, contenu, images: [{ url, alt }], statut, majLe } }
 *       statut 'brouillon' | 'relue' (les brouillons sont servis) ; url absolues
 *       en https vers /api/academie/fiche/image, lisibles avec le meme Bearer ;
 *       les images du contenu Markdown pointent sur les memes url.
 *   204 (sans corps) demande illisible, lecon introuvable ou pas publiee, pas
 *       d'acces, aucune fiche, table absente : meme reponse, rien a deviner.
 *   401 { refus: 'jeton' }          pas de jeton, ou jeton refuse
 *   429 { refus: 'quota' }          budget IA du membre atteint (meme compteur que la capture)
 *   503 { refus: 'indisponible' }   base, Supabase Auth ou Stripe illisible
 *
 * Quota : verifie seulement quand une fiche existe et s'ouvre ; une fiche
 * servie en 200 compte une ligne AiUsage (compterFicheServie).
 */

export const maxDuration = 30

export function OPTIONS(req: NextRequest) {
  return new NextResponse(null, { status: 204, headers: corsFiche(req.headers.get('origin')) })
}

export async function GET(req: NextRequest) {
  const headers = { ...corsFiche(req.headers.get('origin')), 'Cache-Control': 'no-store' }
  const rien = () => new NextResponse(null, { status: 204, headers })
  const refus = (refus: string, status: number) => NextResponse.json({ refus }, { status, headers })

  // 1. Le compte.
  let userId: string | null
  try {
    userId = await compteDuJeton(req)
  } catch (err) {
    console.warn(`[academie/fiche] verification du jeton impossible : ${messageErreur(err)}`)
    return refus('indisponible', 503)
  }
  if (!userId) return refus('jeton', 401)

  // 2. La lecon : leconId d'abord, sinon slugs dans le catalogue visible.
  const demande = lireDemandeFiche(req.nextUrl.searchParams)
  if (!demande) return rien()

  let fiche: LigneFiche | null = null
  let leconOuverte = false
  try {
    const catalogue = besoinDuCatalogue(demande) ? await lireCatalogue() : null
    const leconId = choisirLecon(demande, catalogue)
    const lecon = leconId ? await lireLeconParId(leconId) : null
    if (!leconServable(lecon)) return rien()

    // 3. Le droit : meme regle que la lecon (apercu compris).
    const droits = await droitsAcademie(userId)
    const ouverture = ouvertureLecon(droits, lecon!)
    if (ouverture.acces === 'inconnu') {
      console.warn(`[academie/fiche] droit inconnu compte=${tronquer(userId)} lecon=${lecon!.id} (${droits.erreurs.join(', ')})`)
      return refus('indisponible', 503)
    }
    leconOuverte = ouverture.acces === 'ouvert'
    if (!leconOuverte) return rien()

    // 4. La fiche (table absente = aucune fiche).
    fiche = await lireFicheDeLecon(lecon!.id)
  } catch (err) {
    console.warn(`[academie/fiche] lecture impossible : ${messageErreur(err)}`)
    return refus('indisponible', 503)
  }
  if (!fiche) return rien()

  // 5. Le quota, AVANT de servir (meme compteur et meme limite que la capture IA).
  let quotaOk: boolean
  let niveau: string
  try {
    const acces = await resoudreNiveauIA(userId)
    niveau = acces.niveau
    quotaOk = (await verifierBudget(userId, acces.niveau, acces.email)).autorise
  } catch (err) {
    console.warn(`[academie/fiche] quota illisible : ${messageErreur(err)}`)
    return refus('indisponible', 503)
  }

  const issue = issueFiche({ leconOuverte, fiche, quotaOk, origine: origineImages(process.env) })
  if (issue.status === 204) return rien()
  if (issue.status === 429) {
    console.info(`[academie/fiche] quota compte=${tronquer(userId)} lecon=${fiche.lecon_id}`)
    return NextResponse.json(issue.corps, { status: 429, headers })
  }

  // 6. Compter la fiche servie (au mieux).
  try {
    await compterFicheServie(userId, niveau)
  } catch (err) {
    console.warn(`[academie/fiche] fiche servie NON comptee compte=${tronquer(userId)} : ${messageErreur(err)}`)
  }
  console.info(`[academie/fiche] servie compte=${tronquer(userId)} lecon=${fiche.lecon_id} statut=${issue.corps.fiche.statut}`)
  return NextResponse.json(issue.corps, { status: 200, headers })
}
