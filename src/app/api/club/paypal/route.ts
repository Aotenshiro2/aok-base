import { NextRequest, NextResponse } from 'next/server'
import { aAchatClub, clientIdPayPal, configPayPal, offreEnBase, ventePublique } from '@/lib/academie/club-paypal'
import { offrePayPal } from '@/lib/academie/club-paypal-pur'
import { compteDuJeton, corsAcademie, entetesAcademie, refusAcademie } from '@/lib/academie/http'
import { messageErreur } from '@/lib/liveclub/pur'

/**
 * GET /api/club/paypal : ce que la page /club demande avant de charger le JS
 * SDK de PayPal (29/10/2026). Route PUBLIQUE (middleware.ts).
 *
 * ?offre=coaching (08/11/2026) : la meme question pour le coaching de 8 h de
 * /merci. Sans parametre : le 10% Club, comme avant. ?offre=smt (14/11/2026) :
 * le module Smart Money Technique, sur sa page de l'academie.
 * ?offre=smt-partie-1 ou smt-partie-2 (15/11/2026) : une partie de ce module
 * vendue seule, sur la meme page.
 *
 * 200 { ok, client_id, ouvert, offre } : client_id est public (il est dans
 *     l'adresse du SDK) ; ouvert = la vente publique de l'offre (CLUB_PAYPAL_PUBLIC,
 *     COACHING_PAYPAL_PUBLIC, SMT_PAYPAL_PUBLIC, SMT_PARTIE_1_PAYPAL_PUBLIC ou
 *     SMT_PARTIE_2_PAYPAL_PUBLIC vaut 1 ; sinon seul l'essai admin passe) ;
 *     offre = l'offre comprise (une cle de OFFRES_PAYPAL). Les
 *     pages du coaching et du module exigent leur offre en retour : un journal
 *     plus ancien, qui ne la connait pas, ne leur fait jamais vendre le Club a
 *     sa place.
 *     ?offre=formation-coaching avec Authorization: Bearer (30/11/2026) : en
 *     plus, deja_formation (le compte a deja la formation, aAchatClub) quand on
 *     le sait.
 *     (03/12/2026) prix_eur : le prix de l'offre en base (academie_offres.prix_eur),
 *     celui que la commande facturera hors essai et hors tarif membre ; le site
 *     l'affiche a la place de son chiffre de premier rendu. Absent si la base
 *     ne le donne pas (offre absente, prix vide, base illisible).
 * 400 'offre' : offre inconnue. 503 'config' : PAYPAL_CLIENT_ID ou PAYPAL_CLIENT_SECRET absent.
 */

export const dynamic = 'force-dynamic'

const METHODES = 'GET, OPTIONS'

export function OPTIONS(req: NextRequest) {
  return new NextResponse(null, { status: 204, headers: corsAcademie(req, METHODES) })
}

export async function GET(req: NextRequest) {
  const headers = entetesAcademie(req, METHODES)
  const offre = offrePayPal(req.nextUrl.searchParams.get('offre') ?? undefined)
  if (!offre) return refusAcademie('offre', 400, headers)
  const clientId = clientIdPayPal()
  if (!configPayPal() || !clientId) {
    console.warn('[club/paypal] config absente (PAYPAL_CLIENT_ID ou PAYPAL_CLIENT_SECRET)')
    return refusAcademie('config', 503, headers)
  }
  const prixEur = await prixEnBase(offre.slug)
  const corps = {
    ok: true, client_id: clientId, ouvert: ventePublique(offre.cle), offre: offre.cle,
    ...(prixEur !== null ? { prix_eur: prixEur } : {}),
  }
  // (30/11/2026) formation-coaching avec le jeton d'un compte : deja_formation dit a la carte a 2 999 EUR de
  // proposer le pack de 8 h seul (la commande le refuserait, 'deja_formation'). Sans jeton, jeton refuse ou
  // base illisible : la reponse d'avant, sans le champ.
  if (offre.cle === 'formation-coaching' && req.headers.get('authorization')) {
    const deja = await dejaFormationDuJeton(req)
    if (deja !== null) return NextResponse.json({ ...corps, deja_formation: deja }, { headers })
  }
  return NextResponse.json(corps, { headers })
}

/** (03/12/2026) Le prix de l'offre en base, ou null (absente, sans prix, base illisible : la reponse d'avant). */
async function prixEnBase(slug: string): Promise<number | null> {
  try {
    return (await offreEnBase(slug))?.prix ?? null
  } catch (err) {
    console.warn(`[club/paypal] prix illisible offre=${slug} : ${messageErreur(err)}`)
    return null
  }
}

/** Le compte du jeton a-t-il deja la formation (aAchatClub) ? null si on ne sait pas. */
async function dejaFormationDuJeton(req: NextRequest): Promise<boolean | null> {
  try {
    const userId = await compteDuJeton(req)
    return userId ? await aAchatClub({ userId, email: null }) : null
  } catch (err) {
    console.warn(`[club/paypal] formation deja achetee ? illisible : ${messageErreur(err)}`)
    return null
  }
}
