import { NextRequest, NextResponse } from 'next/server'
import { codeNoelApresAchat } from '@/lib/coaching/codes-noel'
import { prisma } from '@/lib/db'
import {
  aAchatClub, alerterEquipeClub, capturerCommandePayPal, configPayPal, envoyerEmailClub, envoyerEmailModele, ErreurPayPal,
  lireCommandePayPal, offreEnBase, poserAccesClub, poserAchatRegroupe, reservationCoaching,
} from '@/lib/academie/club-paypal'
import {
  OFFRES_PAYPAL, estIdPayPal, etatCapture, lienModulePayPal, lireCommande, modeleEmailCoaching, modeleEmailModule, montantConforme,
  noteAcces, notePackRegroupe, referencePack, texteAlerteCoaching, texteAlerteEnAttente, texteAlerteNonNote, venteOuverteA,
  type CommandeLue,
} from '@/lib/academie/club-paypal-pur'
import { emailConfirme } from '@/lib/academie/achat'
import { roleAcademie } from '@/lib/academie/droits'
import { estAdmin } from '@/lib/academie/pur'
import { prixDuCompte } from '@/lib/academie/prix-membre'
import { compteDuJeton, corsAcademie, entetesAcademie, refusAcademie, tronquer } from '@/lib/academie/http'
import { SQL_IDENTITE } from '@/lib/academie/requetes'
import { messageErreur } from '@/lib/liveclub/pur'
import { formaterEuros, prenomDe } from '@/lib/mails-achat-pur'

/**
 * POST /api/club/paypal/capturer : appelee par le onApprove des boutons PayPal
 * de /club, juste apres l'accord de l'acheteur (29/10/2026). Route PUBLIQUE :
 * rien n'est cru du corps, la commande est relue chez PayPal (nos commandes
 * seulement : reference_id club-10, custom_id pose par nous, montant attendu)
 * puis capturee cote serveur. Idempotente : une commande deja capturee rend
 * la meme reponse, l'acces n'est pose qu'une fois (index
 * academie_acces_paypal_reference_idx) et l'email ne part qu'a sa creation.
 *
 * Capture COMPLETED : acces formation-complete (source paypal, a vie, cote
 * brice, renonciation = create_time de la commande), puis l'email d'acces.
 * Capture PENDING : rien n'est ouvert, l'equipe est prevenue sur Telegram
 * (pas de webhook PayPal dans ce lot) ; rappeler cette route une fois le
 * paiement confirme ouvre l'acces.
 *
 * 08/11/2026, le coaching de 8 h de /merci passe par la meme route : l'offre
 * est relue dans la commande (reference_id coaching-8h), jamais dans le corps.
 * Capture COMPLETED d'un coaching : l'achat est note dans academie_acces sur
 * l'offre coaching-8h (aucun contenu ouvert, aucune renonciation : il se
 * livre en seances), l'email de l'acheteur part (lien de reservation, ou
 * « Brice vous contacte sous 48 h ») et l'equipe recoit une alerte Telegram,
 * qui dit si l'acheteur a bien un achat du 10% Club. etat 'ouvert' veut alors
 * dire « paye et note ».
 *
 * 14/11/2026, un module vendu seul (Smart Money Technique, reference_id
 * module-smt) : l'acces est pose sur son offre (module-la-formation-complete,
 * qui ouvre le module), renonciation = create_time de la commande (la case est
 * exigee avant), puis l'email d'un achat de module (modeleEmailModule).
 * 15/11/2026, une partie vendue seule (reference_id module-smt-partie-1 ou
 * module-smt-partie-2) : meme chemin, l'acces pose sur l'offre de la partie
 * (elle n'ouvre que sa section), l'email au nom de la partie.
 *
 * 30/11/2026, la formation complete avec le pack coaching de 8 h (reference_id
 * formation-coaching-8h, offre formation-complete-coaching, 2 999 EUR en base) :
 * une seule ecriture pose l'acces sur formation-complete (a l'identique d'un
 * achat du Club : reference = commande, montant, renonciation, paiement) et le
 * pack sur coaching-8h (reference <commande>-COACHING, sans montant ni
 * paiement : le chiffre d'affaires n'est compte qu'une fois). Puis l'email du
 * Club, l'email du coaching (variante sans montant) et l'alerte du coaching
 * (avecFormation). Une commande publique creee avant l'ouverture
 * (OUVERTURE_FORMATION_COACHING) n'est pas capturee : 403 'ferme'.
 *
 * Corps : { order_id }, Bearer facultatif (seulement pour compte_lie).
 * 200 { ok, etat: 'ouvert', email, compte_lie, offre } | { ok, etat: 'en_attente', offre }
 * 400 'corps' | 404 'commande' | 402 'refuse' (INSTRUMENT_DECLINED : la page
 * relance les boutons, l'acheteur choisit un autre moyen) | 402 'echoue'
 * (capture DECLINED ou FAILED, definitif) | 409 'non_approuve' | 'annule' |
 * 'rembourse' | 'montant' | 503 'config' | 'indisponible' | 502 'paypal'
 */

export const dynamic = 'force-dynamic'
export const maxDuration = 30

export function OPTIONS(req: NextRequest) {
  return new NextResponse(null, { status: 204, headers: corsAcademie(req) })
}

export async function POST(req: NextRequest) {
  const headers = entetesAcademie(req)
  const refus = (erreur: string, status: number) => refusAcademie(erreur, status, headers)

  let corps: Record<string, unknown>
  try { corps = (await req.json()) as Record<string, unknown> } catch { return refus('corps', 400) }
  const orderId = corps && typeof corps === 'object' ? corps.order_id : null
  if (!estIdPayPal(orderId)) return refus('corps', 400)

  const config = configPayPal()
  if (!config) return refus('config', 503)

  // 1. La commande, relue chez PayPal.
  let brute: Record<string, unknown>
  try {
    brute = await lireCommandePayPal(config, orderId)
  } catch (err) {
    if (err instanceof ErreurPayPal && err.statut === 404) return refus('commande', 404)
    if (err instanceof ErreurPayPal && (err.statut === 401 || err.statut === 403)) return refus('config', 503)
    console.warn(`[club/paypal/capturer] commande illisible : ${err instanceof ErreurPayPal ? err.message : messageErreur(err)}`)
    return refus('indisponible', 503)
  }
  let lu = lireCommande(brute)
  if (!lu.ok) {
    console.warn(`[club/paypal/capturer] commande ${orderId} ignoree (${lu.raison})`)
    return refus('commande', 404)
  }

  // 2. Le montant : celui que la route commande a pose (1 EUR en essai, le prix sinon). Verifie AVANT de capturer.
  const offre = OFFRES_PAYPAL[lu.commande.offre]
  let prixBase: number | null = null
  if (!lu.commande.essai) {
    try { prixBase = (await offreEnBase(offre.slug))?.prix ?? null } catch (err) {
      console.warn(`[club/paypal/capturer] base illisible : ${messageErreur(err)}`)
      return refus('indisponible', 503)
    }
  } else {
    // Une commande se cree aussi dans le navigateur avec le seul client id
    // public (actions.order.create du SDK) : reference_id club-10-essai et
    // 1 EUR ne prouvent rien. L'essai n'est capture que pour un compte admin.
    const titulaireEssai = lu.commande.titulaire.userId ?? null
    let admin = false
    if (titulaireEssai) {
      try { admin = estAdmin(await roleAcademie(titulaireEssai)) } catch (err) {
        console.warn(`[club/paypal/capturer] role illisible : ${messageErreur(err)}`)
        return refus('indisponible', 503)
      }
    }
    if (!admin) {
      console.warn(`[club/paypal/capturer] commande ${lu.commande.orderId} : essai hors compte admin, non capturee`)
      return refus('montant', 409)
    }
  }
  // (20/11/2026) Une commande au tarif membre (reference_id referenceMembre) : le montant attendu est celui du tarif,
  // si le titulaire (un compte, jamais un email seul) est membre du Live Club et si la commande a ete CREEE dans la
  // fenetre du tarif (une commande du lundi 23 h 59 se capture encore apres). Sinon rien n'est capture : une commande
  // creee dans le navigateur avec ce reference_id ne prouve rien. Reverifie a chaque appel, capture deja faite comprise.
  let tarif: string | null = null
  if (lu.commande.membre) {
    const titulaireMembre = lu.commande.titulaire.userId ?? null
    if (!titulaireMembre || !lu.commande.creeLe || prixBase === null) {
      console.warn(`[club/paypal/capturer] commande ${lu.commande.orderId} : tarif membre sans compte, sans date ou sans prix courant, non capturee`)
      return refus('montant', 409)
    }
    try {
      const calcul = await prixDuCompte({ userId: titulaireMembre, offre: offre.slug, prixCourantEur: prixBase, quand: lu.commande.creeLe })
      if (!calcul.tarif) {
        if (calcul.incertain) return refus('indisponible', 503)
        console.warn(`[club/paypal/capturer] commande ${lu.commande.orderId} offre=${offre.cle} : tarif membre refuse (pas membre ou hors fenetre), non capturee`)
        return refus('montant', 409)
      }
      prixBase = calcul.prixEur
      tarif = calcul.tarif.slug
    } catch (err) {
      console.warn(`[club/paypal/capturer] tarif membre illisible : ${messageErreur(err)}`)
      return refus('indisponible', 503)
    }
  }
  if (!montantConforme(lu.commande, prixBase)) {
    console.warn(`[club/paypal/capturer] commande ${lu.commande.orderId} offre=${offre.cle} : montant inattendu (${lu.commande.centimes} centimes ${lu.commande.devise}${lu.commande.essai ? ', essai' : ''}), non capturee`)
    return refus('montant', 409)
  }

  // 3. La capture, si elle n'est pas deja faite.
  let captureeIci = false
  const avant = etatCapture(lu.commande)
  // (30/11/2026) Une offre datee (la formation avec le coaching, 01/12/2026 a 0 h) : une commande publique creee
  // avant l'ouverture (dans le navigateur, avec le seul client id) n'est pas capturee, rien n'est encaisse. L'essai
  // admin passe avant (verifie plus haut).
  if (avant === 'a_capturer' && !lu.commande.essai && !venteOuverteA(offre, lu.commande.creeLe ?? new Date())) {
    console.warn(`[club/paypal/capturer] commande ${lu.commande.orderId} offre=${offre.cle} creee avant l'ouverture de la vente, non capturee`)
    return refus('ferme', 403)
  }
  if (avant === 'a_capturer') {
    try {
      const apres = lireCommande(await capturerCommandePayPal(config, lu.commande.orderId, offre.cle))
      // Reponse de capture incomplete : on relit la commande.
      lu = apres.ok && apres.commande.capture ? apres : lireCommande(await lireCommandePayPal(config, lu.commande.orderId))
      captureeIci = true
    } catch (err) {
      if (err instanceof ErreurPayPal && err.issue === 'INSTRUMENT_DECLINED') return refus('refuse', 402)
      if (err instanceof ErreurPayPal && (err.issue === 'ORDER_NOT_APPROVED' || err.issue === 'PAYER_ACTION_REQUIRED')) return refus('non_approuve', 409)
      if (err instanceof ErreurPayPal && (err.statut === 401 || err.statut === 403)) return refus('config', 503)
      console.warn(`[club/paypal/capturer] capture ${orderId} impossible : ${err instanceof ErreurPayPal ? err.message : messageErreur(err)}`)
      return refus('paypal', 502)
    }
    if (!lu.ok) return refus('commande', 404)
  }
  const c: CommandeLue = lu.commande
  const etat = etatCapture(c)

  if (etat === 'non_approuvee' || etat === 'a_capturer') return refus('non_approuve', 409)
  if (etat === 'annulee') return refus('annule', 409)
  if (etat === 'refusee') return refus('echoue', 402)
  if (etat === 'remboursee') return refus('rembourse', 409)

  // Le titulaire : le compte de custom_id (son email confirme), sinon l'email de custom_id.
  let email: string | null = c.titulaire.email ?? null
  const userId = c.titulaire.userId ?? null
  if (userId) {
    try { email = await emailConfirme(userId) } catch (err) {
      console.warn(`[club/paypal/capturer] email du compte illisible : ${messageErreur(err)}`)
      return refus('indisponible', 503)
    }
  }

  if (etat === 'en_attente' || !c.capture || etat === 'inconnu') {
    console.warn(`[club/paypal/capturer] capture EN ATTENTE commande=${c.orderId} capture=${c.capture?.id ?? 'aucune'} statut=${c.capture?.statut ?? c.statut}${c.essai ? ' essai' : ''}`)
    // Une alerte par capture faite ici (pas a chaque relecture d'une commande en attente).
    if (captureeIci && c.capture) {
      await alerterEquipeClub(texteAlerteEnAttente({
        orderId: c.orderId, captureId: c.capture.id, centimes: c.centimes, essai: c.essai, email, offre: offre.cle,
      }))
    }
    return NextResponse.json({ ok: true, etat: 'en_attente', offre: offre.cle }, { headers })
  }

  // 4. Capture terminee : l'achat (l'acces du Club, la ligne du coaching), une seule fois.
  const captureId = c.capture.id
  const centimesPayes = c.capture.centimes ?? c.centimes
  const montantEur = centimesPayes / 100
  // Encaisse mais pas note : l'equipe le sait tout de suite (une fois, a la capture faite ici).
  const nonNote = async () => {
    if (captureeIci) {
      await alerterEquipeClub(texteAlerteNonNote({ orderId: c.orderId, captureId, centimes: centimesPayes, essai: c.essai, email, offre: offre.cle }))
    }
  }
  let r: { offreConnue: boolean; cree: boolean; creePack?: boolean }
  try {
    const commun = {
      userId, email, orderId: c.orderId, montantEur, captureId,
      // La case cochee avant la commande (Club) ; le coaching n'en a pas.
      renonciationLe: offre.renonciation ? c.creeLe ?? new Date() : null,
      note: noteAcces({
        orderId: c.orderId, captureId, centimes: centimesPayes, essai: c.essai,
        renonciationLe: c.creeLe, payeurEmail: c.payeurEmail, email, offre: offre.cle, tarif,
      }),
    }
    // (30/11/2026) La formation avec le coaching : l'acces sur formation-complete (a l'identique d'un achat du Club,
    // montant compris) et le pack sur coaching-8h (sans montant), en une ecriture. Sinon : une ligne sur l'offre.
    r = offre.regroupe
      ? await poserAchatRegroupe({
        ...commun, acces: offre.regroupe.acces, pack: offre.regroupe.pack, referencePack: referencePack(c.orderId),
        notePack: notePackRegroupe({ orderId: c.orderId, captureId, centimes: centimesPayes, essai: c.essai, offre: offre.cle }),
      })
      : await poserAccesClub({ ...commun, slug: offre.slug })
  } catch (err) {
    console.warn(`[club/paypal/capturer] PAYE mais achat NON note commande=${c.orderId} offre=${offre.cle} : ${messageErreur(err)}`)
    await nonNote()
    return refus('indisponible', 503)
  }
  if (!r.offreConnue) {
    console.warn(`[club/paypal/capturer] PAYE mais offre ${offre.slug} absente en base, commande=${c.orderId}`)
    await nonNote()
    return refus('indisponible', 503)
  }

  // Le Club, ou la formation de l'offre regroupee : l'email d'acces du Club, mot pour mot (montant paye compris).
  // null : pas envoye ici (rien de cree, ou une autre offre) ; false : l'envoi a echoue ou pas d'email.
  let emailClubEnvoye: boolean | null = null
  if (r.cree && (offre.cle === 'club' || offre.regroupe)) {
    emailClubEnvoye = false
    console.info(`[club/paypal/capturer] acces pose offre=${offre.cle} commande=${c.orderId} compte=${userId ? tronquer(userId) : 'email'} ${montantEur} EUR${c.essai ? ' essai' : ''}`)
    if (email) {
      const envoi = await envoyerEmailClub(email, c.essai, {
        montant: formaterEuros(centimesPayes),
        prenom: prenomDe(c.payeurPrenom),
      })
      emailClubEnvoye = envoi.ok
      if (!envoi.ok) console.warn(`[club/paypal/capturer] email d'acces NON envoye commande=${c.orderId} : ${envoi.erreur}`)
    } else {
      console.warn(`[club/paypal/capturer] acces pose sans email confirme (compte=${userId ? tronquer(userId) : '?'}) : pas d'email d'acces`)
    }
  }

  // Un module vendu seul (Smart Money Technique) : l'acces est pose, l'email d'un achat de module part.
  if (r.cree && offre.module) {
    console.info(`[club/paypal/capturer] module ouvert offre=${offre.cle} commande=${c.orderId} compte=${userId ? tronquer(userId) : 'email'} ${montantEur} EUR${c.essai ? ' essai' : ''}`)
    if (email) {
      const envoi = await envoyerEmailModele(email, modeleEmailModule({
        email, essai: c.essai, montant: formaterEuros(centimesPayes), prenom: prenomDe(c.payeurPrenom),
        titre: offre.module.titre, lien: lienModulePayPal(offre.module.slug),
      }))
      if (!envoi.ok) console.warn(`[club/paypal/capturer] email du module NON envoye commande=${c.orderId} : ${envoi.erreur}`)
    } else {
      console.warn(`[club/paypal/capturer] module ouvert sans email confirme (compte=${userId ? tronquer(userId) : '?'}) : pas d'email`)
    }
  }

  // Noel 2026 : le code personnel de la seance offerte (partie 2 achetee du 20/12 au 24/12, heure de Paris).
  // Un code par commande (idempotent), jamais bloquant, aucun mail (le membre le voit dans Mon coaching).
  if (offre.cle === 'smt-partie-2') {
    await codeNoelApresAchat({ source: 'paypal', reference: c.orderId, email, userId, essai: c.essai })
  }

  // Le coaching seul (r.cree), ou le pack de l'offre regroupee (r.creePack) : l'email du coaching, puis l'alerte.
  const coachingNote = offre.regroupe ? r.creePack === true : r.cree && offre.cle === 'coaching'
  if (coachingNote) {
    console.info(`[club/paypal/capturer] coaching note offre=${offre.cle} commande=${c.orderId} compte=${userId ? tronquer(userId) : 'email'} ${montantEur} EUR${c.essai ? ' essai' : ''}`)
    const reservation = reservationCoaching()
    let emailEnvoye = false
    if (email) {
      // Regroupee : le montant est deja dit par l'email de la formation ; celui du coaching prend sa variante
      // validee sans montant (« votre paiement est bien recu »), pour ne pas laisser croire a un second paiement.
      const envoi = await envoyerEmailModele(email, modeleEmailCoaching({
        email, essai: c.essai, montant: offre.regroupe ? null : formaterEuros(centimesPayes), prenom: prenomDe(c.payeurPrenom), reservation,
      }))
      emailEnvoye = envoi.ok
      if (!envoi.ok) console.warn(`[club/paypal/capturer] email du coaching NON envoye commande=${c.orderId} : ${envoi.erreur}`)
    } else {
      console.warn(`[club/paypal/capturer] coaching note sans email confirme (compte=${userId ? tronquer(userId) : '?'}) : pas d'email`)
    }
    let membreClub: boolean | null = offre.regroupe ? true : null
    if (!offre.regroupe) {
      try { membreClub = await aAchatClub({ userId, email }) } catch (err) {
        console.warn(`[club/paypal/capturer] achat du Club non verifie : ${messageErreur(err)}`)
      }
    }
    await alerterEquipeClub(texteAlerteCoaching({
      orderId: c.orderId, captureId, centimes: centimesPayes, essai: c.essai, email, payeurEmail: c.payeurEmail,
      membreClub, emailEnvoye: emailEnvoye && (!offre.regroupe || emailClubEnvoye !== false), reservation,
      avecFormation: !!offre.regroupe,
    }))
  }

  // Le compte connecte porte-t-il cet acces ? (meme regle que /api/academie/achat/confirmer)
  let compteLie = false
  try {
    const connecte = await compteDuJeton(req)
    if (connecte) {
      if (userId === connecte) compteLie = true
      else if (email) {
        const ident = (await prisma.$queryRawUnsafe<{ emails: string[] | null }[]>(SQL_IDENTITE, connecte))[0]
        compteLie = (ident?.emails ?? []).includes(email)
      }
    }
  } catch { /* compte illisible : la page proposera le lien de connexion */ }

  return NextResponse.json({ ok: true, etat: 'ouvert', email, compte_lie: compteLie, offre: offre.cle }, { headers })
}
