import { NextRequest, NextResponse } from 'next/server'
import {
  aAchatClub, configPayPal, creerCommande, ErreurPayPal, noterOrigineCommande, offreEnBase, ventePublique,
} from '@/lib/academie/club-paypal'
import { decisionCommande, offrePayPal, prixCommande, titulaireDe, utmCommande } from '@/lib/academie/club-paypal-pur'
import { roleAcademie } from '@/lib/academie/droits'
import { compteDuJeton, corsAcademie, entetesAcademie, refusAcademie, tronquer } from '@/lib/academie/http'
import { estAdmin } from '@/lib/academie/pur'
import { prixDuCompte, ventePartieDuCompte } from '@/lib/academie/prix-membre'
import {
  achatAVerifier, ERREUR_MEMBRE_INCONNU, ERREUR_PARTIE_RESERVEE, TEXTE_MEMBRE_INCONNU, TEXTE_PARTIE_RESERVEE,
} from '@/lib/academie/prix-membre-pur'
import { messageErreur } from '@/lib/liveclub/pur'

/**
 * POST /api/club/paypal/commande : la commande PayPal (Orders v2) du 10% Club,
 * appelee par le createOrder des boutons PayPal de /club (29/10/2026). Route
 * PUBLIQUE : on peut payer sans compte, l'acces s'attache alors a l'email tape.
 *
 * 08/11/2026 : la meme route vend le coaching de 8 h de /merci ({ offre:
 * 'coaching' }). Sans offre : le 10% Club, comme avant. Le coaching n'a pas
 * de case de renonciation (il se livre en seances, plus tard) et ne se vend
 * que si son offre est en base (migration 20261108235500), essai compris.
 *
 * 14/11/2026 : un module vendu seul, { offre: 'smt' } (Smart Money Technique,
 * offre module-la-formation-complete). Case de renonciation exigee (contenu
 * ouvert tout de suite), prix lu en base seulement (aucun defaut), vente
 * publique par SMT_PAYPAL_PUBLIC=1, fermee par defaut.
 *
 * 15/11/2026 : une partie de ce module vendue seule, { offre: 'smt-partie-1' }
 * ou 'smt-partie-2' (offres module-la-formation-complete-partie-1 et -2). Memes
 * regles que le module : case exigee, prix de l'offre en base seulement,
 * SMT_PARTIE_1_PAYPAL_PUBLIC et SMT_PARTIE_2_PAYPAL_PUBLIC, fermees par defaut.
 *
 * 20/11/2026 : tarif membre (Black Friday). { offre: 'smt-partie-2' } d'un
 * compte connecte membre du Live Club, dans la fenetre d'un tarif en base :
 * le prix du tarif (prixDuCompte, prix-membre.ts), reference_id
 * module-smt-partie-2-membre. Sans compte, non membre ou hors fenetre : le
 * prix courant, comme avant.
 *
 * 28/11/2026 (Brice) : 'smt-partie-1' et 'smt-partie-2' ne se vendent qu'a un
 * compte connecte membre du Live Club (ventePartie) : sinon 403
 * 'partie_reservee_membres' { message }. Le module entier ('smt') : a tous.
 * Aucun code promo (BF26) sur PayPal.
 *
 * 30/11/2026 (go de Brice) : la formation complete avec le pack coaching de
 * 8 h, { offre: 'formation-coaching' } (offre formation-complete-coaching,
 * 2 999 EUR en base, aucun defaut). Case de renonciation exigee. Vente
 * publique : FORMATION_COACHING_PAYPAL_PUBLIC=1 ET pas avant le 01/12/2026 a
 * 0 h, heure de Paris (ventePublique) ; l'essai admin a 1 EUR passe avant.
 *
 * 03/12/2026 : { utm?: { utm_source?, utm_medium?, utm_campaign?, utm_term?,
 * utm_content? } } : les UTM de la premiere visite, que le site n'envoie
 * qu'apres l'accord de mesure d'audience. Notes dans academie_commandes_origine
 * une fois la commande creee (jamais dans custom_id), relies a l'achat par
 * l'identifiant de la commande. Base qui refuse (migration pas appliquee) :
 * un avertissement, la commande part quand meme. Rien d'autre ne change :
 * montant, capture, acces et email sont ceux d'avant.
 *
 * Corps : { offre?, email?, renonciation: true (Club et module), essai?: true, utm? }.
 * Bearer facultatif : connecte, le compte part en custom_id (u:<uuid>, lu dans
 * le jeton, jamais dans le corps) et l'email du corps est ignore ; sinon
 * custom_id = e:<email> (sur /merci, l'email de l'achat du Club).
 * Le montant n'est jamais lu dans le corps : 1 EUR en essai, sinon le prix de
 * l'offre en base (1 999 a defaut pour le Club, aucun defaut pour le coaching
 * ni le module). Tant que la vente publique de l'offre est fermee
 * (CLUB_PAYPAL_PUBLIC, COACHING_PAYPAL_PUBLIC ou SMT_PAYPAL_PUBLIC differente
 * de 1), seule une demande essai d'un
 * compte admin (profiles.role, estAdmin) passe. Ouverte, l'essai reste admin.
 *
 * 200 { ok, order_id, offre }
 * 400 'corps' | 'offre' | 'renonciation' | 'email' | 401 'jeton' (essai sans compte)
 * 403 'ferme' | 'droit' | 'deja_formation' (formation-coaching, formation deja achetee) | 503 'config' | 'indisponible' | 502 'paypal'
 */

export const dynamic = 'force-dynamic'
export const maxDuration = 20

export function OPTIONS(req: NextRequest) {
  return new NextResponse(null, { status: 204, headers: corsAcademie(req) })
}

export async function POST(req: NextRequest) {
  const headers = entetesAcademie(req)
  const refus = (erreur: string, status: number) => refusAcademie(erreur, status, headers)

  let corps: Record<string, unknown>
  try { corps = (await req.json()) as Record<string, unknown> } catch { return refus('corps', 400) }
  if (!corps || typeof corps !== 'object') return refus('corps', 400)
  const offre = offrePayPal(corps.offre)
  if (!offre) return refus('offre', 400)
  if (offre.renonciation && corps.renonciation !== true) return refus('renonciation', 400)
  const essai = corps.essai === true
  const ouvert = ventePublique(offre.cle)
  if (!ouvert && !essai) return refus('ferme', 403)

  const config = configPayPal()
  if (!config) {
    console.warn('[club/paypal/commande] config absente (PAYPAL_CLIENT_ID ou PAYPAL_CLIENT_SECRET)')
    return refus('config', 503)
  }

  // Le compte du jeton. Vente ouverte, un jeton illisible n'empeche pas
  // d'acheter avec l'email tape ; l'essai, lui, exige un admin sur.
  let userId: string | null = null
  try {
    userId = await compteDuJeton(req)
  } catch (err) {
    if (essai) {
      console.warn(`[club/paypal/commande] jeton inverifiable (essai) : ${messageErreur(err)}`)
      return refus('indisponible', 503)
    }
    console.warn(`[club/paypal/commande] compte illisible, vente sans compte : ${messageErreur(err)}`)
  }

  let admin = false
  if (essai && userId) {
    try {
      admin = estAdmin(await roleAcademie(userId))
    } catch (err) {
      console.warn(`[club/paypal/commande] role illisible compte=${tronquer(userId)} : ${messageErreur(err)}`)
      return refus('indisponible', 503)
    }
  }
  const decision = decisionCommande({ ouvert, essai, connecte: !!userId, admin })
  if (decision === 'jeton') return refus('jeton', 401)
  if (decision === 'droit') {
    console.warn(`[club/paypal/commande] essai refuse (pas admin) compte=${userId ? tronquer(userId) : 'aucun'} offre=${offre.cle}`)
    return refus('droit', 403)
  }
  if (decision === 'ferme') return refus('ferme', 403)

  const titulaire = titulaireDe({ userId, email: corps.email })
  if (!titulaire) return refus('email', 400)

  // (30/11/2026, arbitrage de l'Orchestre Prix) La formation avec 8 h de coaching ne se vend pas a qui a deja la
  // formation : achat actif de formation-complete, par le compte et ses emails verifies, ou par l'email tape et les
  // comptes qui le portent (aAchatClub). 403 'deja_formation' ; la page propose alors le pack de 8 h seul (offre
  // coaching, 1 000 EUR). Base illisible : 503, jamais une commande au hasard. L'essai admin passe.
  if (offre.cle === 'formation-coaching' && !essai) {
    let deja: boolean
    try {
      deja = await aAchatClub({ userId: titulaire.userId ?? null, email: titulaire.email ?? null })
    } catch (err) {
      console.warn(`[club/paypal/commande] formation deja achetee ? illisible offre=${offre.cle} : ${messageErreur(err)}`)
      return refus('indisponible', 503)
    }
    if (deja) {
      console.info(`[club/paypal/commande] formation deja achetee, commande refusee offre=${offre.cle} compte=${userId ? tronquer(userId) : 'email'}`)
      return refus('deja_formation', 403)
    }
  }

  // (28/11/2026, Brice) Une PARTIE de Smart Money Technique ne se vend qu'a un compte connecte membre du Live Club
  // (ventePartie) : sinon 403 'partie_reservee_membres'. Live Club illisible : 503 'membre_inconnu'. Jamais de code promo
  // ici (BF26 ne vaut que dans les sessions Stripe Checkout).
  const vente = await ventePartieDuCompte(userId, offre.slug)
  if (vente.decision === 'reservee') {
    console.info(`[club/paypal/commande] partie reservee aux membres offre=${offre.cle} compte=${userId ? tronquer(userId) : 'email'}`)
    return refusAcademie(ERREUR_PARTIE_RESERVEE, 403, headers, { message: TEXTE_PARTIE_RESERVEE })
  }
  if (vente.decision === 'inconnu') {
    console.warn(`[club/paypal/commande] statut membre inconnu, partie suspendue offre=${offre.cle}`)
    return refusAcademie(ERREUR_MEMBRE_INCONNU, 503, headers, { message: TEXTE_MEMBRE_INCONNU, reessayer: true })
  }

  // L'offre en base : son prix hors essai ; pour une offre sans prix a defaut
  // (coaching), sa presence meme, essai compris (l'achat y sera note).
  let ligne: { prix: number | null } | null | undefined
  if (!essai || offre.prixDefautEur === null) {
    try {
      ligne = await offreEnBase(offre.slug)
    } catch (err) {
      console.warn(`[club/paypal/commande] base illisible : ${messageErreur(err)}`)
      return refus('indisponible', 503)
    }
    if (!essai && !ligne?.prix && offre.prixDefautEur !== null) {
      console.warn(`[club/paypal/commande] prix absent en base, ${offre.prixDefautEur} EUR par defaut (offre ${offre.slug})`)
    }
  }
  const prix = prixCommande({ offre, essai, ligne })
  if (!prix.ok) {
    console.warn(`[club/paypal/commande] offre ${offre.slug} absente en base ou sans prix : rien ne se vend (migration a appliquer ?)`)
    return refus('config', 503)
  }
  let montantEur = prix.montantEur

  // (20/11/2026) Le tarif membre (prix-membre-pur.ts, le seul calcul) : un compte connecte membre du Live Club, dans
  // la fenetre d'un tarif de l'offre en base, paie le prix du tarif ; la commande porte alors referenceMembre, que la
  // capture reverifie. Base ou droits illisibles : le prix courant (PayPal affiche le montant avant l'accord).
  let membre = false
  if (!essai && offre.referenceMembre && userId) {
    try {
      const calcul = await prixDuCompte({ userId, offre: offre.slug, prixCourantEur: montantEur, droits: vente.droits ?? undefined })
      // (27/11/2026, correctif des bonus membres) Tarif possible, statut du compte inconnu : pas de commande au prix
      // plein. 503 'membre_inconnu' (les boutons PayPal relancent sur une erreur, puis la page dit de reessayer).
      if (achatAVerifier(calcul)) {
        console.warn(`[club/paypal/commande] statut membre inconnu, commande suspendue offre=${offre.cle}`)
        return refusAcademie(ERREUR_MEMBRE_INCONNU, 503, headers, { message: TEXTE_MEMBRE_INCONNU, reessayer: true })
      }
      if (calcul.tarif) {
        montantEur = calcul.prixEur
        membre = true
      }
    } catch (err) {
      console.warn(`[club/paypal/commande] tarif membre illisible, prix courant offre=${offre.cle} : ${messageErreur(err)}`)
    }
  }

  try {
    const orderId = await creerCommande(config, { titulaire, montantEur, essai, offre, membre })
    const utm = utmCommande(corps.utm)
    console.info(`[club/paypal/commande] commande creee ${orderId} offre=${offre.cle}${membre ? ' tarif membre' : ''} compte=${userId ? tronquer(userId) : 'email'} ${montantEur} EUR${essai ? ' essai' : ''}${utm?.utm_campaign ? ` campagne=${utm.utm_campaign}` : ''}`)
    // (03/12/2026) L'origine marketing, apres la commande : une base qui refuse n'empeche jamais de payer.
    if (utm) {
      try {
        await noterOrigineCommande({ orderId, offre: offre.cle, essai, utm })
      } catch (err) {
        console.warn(`[club/paypal/commande] origine non notee ${orderId} (migration 20261203230000 appliquee ?) : ${messageErreur(err)}`)
      }
    }
    return NextResponse.json({ ok: true, order_id: orderId, offre: offre.cle }, { headers })
  } catch (err) {
    if (err instanceof ErreurPayPal && (err.statut === 401 || err.statut === 403)) {
      console.warn(`[club/paypal/commande] identifiants PayPal refuses (${err.statut} ${err.issue})`)
      return refus('config', 503)
    }
    console.warn(`[club/paypal/commande] PayPal a refuse la commande : ${err instanceof ErreurPayPal ? err.message : messageErreur(err)}`)
    return refus('paypal', 502)
  }
}
