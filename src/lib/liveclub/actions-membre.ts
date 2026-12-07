// Ce qu'un membre peut faire sur SON abonnement depuis le bot (29/09) : lire
// sa situation, preparer une pause, un arret ou l'annulation d'un arret, et
// l'executer apres SON clic de confirmation.
//
// Ce module ne depend PAS de l'IA : le menu a boutons et l'agent Haiku
// passent tous les deux par ici. L'identite vient TOUJOURS du serveur (le
// telegram_id de l'update, puis son rattachement) : aucune fonction ne prend
// un identifiant de membre venu d'un texte.
//
// Aucun geste de promo, de remboursement ou de prix : ce sont des demandes
// pour l'equipe, que le bot lui transmet (fil Support, reponse ici).
//
// Les MONTANTS du membre (Brice, 30/09) : montantsDuMembre, pour l'outil
// mes_montants de l'agent. Lecture seule (apercu de facture, factures
// ouvertes), pour le payeur rattache a CE compte Telegram et lui seul.
//
// support@ ne reste que pour une panne du pont vers l'equipe lui-meme
// (TEXTE_EQUIPE_INDISPONIBLE, TEXTE_SECOURS_EQUIPE) : ce que le bot ou
// l'equipe par le fil Support savent faire ne renvoie plus vers un email
// (Brice, 30/09). (15/10, Brice) Une panne de lecture (PANNE : base ou Stripe
// illisible) donne aussi le bouton « Contacter l'equipe », plus l'adresse :
// si le pont lui-meme est en panne, c'est ce bouton qui donne support@.
//
// (06/10) Un compte NON rattache a un payeur peut avoir un acces offert
// (exemption, acces broker, acces manuel) : profilSansRattachement le
// reconnait avant tout parcours « non rattache », et la situation, les
// montants et les gestes lui repondent (rien a payer, rien a mettre en pause).

import {
  ErreurStripe, journaliserGesteLiveClub, type ContexteJournalLiveClub, type EntreeJournalLiveClub, type GesteJournal,
} from '@/lib/stripe-actions'
// (05/12, Brice) Le chemin dedie vers l'agent du cockpit, pour les gestes que le bot ne fait pas seul.
import {
  VOIE_AGENT_COCKPIT, texteRefusAuMembre, voieDeLaDemande, type MotifRefusCockpit, type PrixReference,
} from '@/lib/cockpit-gestes-membre-pur'
import { prisma } from '@/lib/db'
import { SUPPORT, URLS_ABONNEMENT, URL_PORTAIL_CARTE, texteAbonnement } from './config'
import { droitLiveClub, type Droit } from './droits'
import { rattachementActif, type Rattachement } from './rattacher'
import {
  abonnementsLiveClubDuClient, clientsStripeParEmail, lireAbonnement,
  pauser, programmerArret, annulerArret, apercuProchaineFacture, facturesOuvertesAbonnement,
  programmerChangementFormule, annulerChangementFormule, reprendreApresPause, RepriseImpossible,
  type AbonnementResume,
} from './stripe'
// (27/11) Le changement de formule (forfait de 3 mois vers mensuel ; le sens montant est coupe).
import {
  decisionAnnulationChangement, decisionChangement, faitsChangementPrevu, phraseChangementPrevu, refusPendantChangement,
  texteAnnulationFaite, texteChangementFait, texteConfirmationAnnulation, texteConfirmationChangement, versFormuleValide,
  type VersFormule,
} from './changement-formule-pur'
import {
  abonnementOuvreLeGroupe, accesSansAbonnement, calculerReprisePause, enRetardDePaiement, etatImpaye, faitsImpaye, faitsMontants,
  formaterDateFr, messageErreur, montantsDeLaPeriode, nbMoisPauseValide, parcoursSansRattachement, peutAvoirUnImpaye, phraseImpaye, statutDonneDroit,
  statutTermine, PHRASE_AUTRE_ADRESSE, ligneAdresses, normaliserEmail, SENS_CHANGEMENT,
  type AccesSansAbonnement, type EntreeImpaye, type EntreeMontants, type FaitsMontants,
} from './pur'
import type { ActionMembre } from './conversations'
import type { Bouton } from './telegram'
import { BOUTON_LOTS, TEXTES_LOTS_SITUATION } from './lots-pur'
import { BOUTON_INDICATEUR } from './indicateur-pur'
import { BOUTON_BESOIN } from './besoin-etape-pur'
// (01/11) La pause de l'abonnement + acces par depot broker.
import { pauseDepotPourAgentMembre } from './pause-depot'
import { ligneSituationPauseDepot } from './pause-depot-pur'
// (01/12) La reprise d'une pause par le membre lui-meme.
import {
  BOUTON_REPRENDRE, RAISON_PAS_DE_PAUSE, decisionReprise, estRefusDePaiement, repriseVisible, texteRepriseCarteRefusee, texteRepriseFaite,
} from './reprise-pause-pur'
// (05/12) Tous les abonnements du membre (identites reliees) et les doublons.
import { identitesRelieesDuMembre } from './identites-reliees'
import {
  MAX_EMAILS_RELIES, clientsEnPlus, sansDoublonDId, situationPlusieursAbonnements, vivantSansArret,
} from './doublons-abonnements-pur'
import { enregistrerEchangeSupport } from './support-pont'

/** Signature des gestes faits par un membre depuis le bot. */
export const ACTEUR_BOT_MEMBRE = 'bot:membre'

// ---------------------------------------------------------------------------
// Le payeur et ses abonnements
// ---------------------------------------------------------------------------

/**
 * Les clients Stripe du compte melanie qui sont ceux du payeur rattache, meme
 * lecture que droitLiveClub : le client rattache n'est garde que s'il vient
 * du compte melanie (importer_metricgram.py pose aussi des clients du compte
 * aoknowledge, inconnus de melanie), et on y ajoute les clients de son email
 * (l'abonnement peut vivre sur un autre cus_ du meme email). Union sans
 * doublon. Jette sur une panne Stripe.
 *
 * (05/12, Brice) `relies` : ce que ses IDENTITES RELIEES ajoutent
 * (identites-reliees.ts : rattachements retires compris, ses autres emails,
 * les clients de ses fiches). Cas du 30/11 : un forfait pris avec une autre
 * adresse a retire l'ancien rattachement, et le bot ne voyait plus le
 * mensuel. Base illisible : rien en plus, la lecture d'avant. Une panne
 * Stripe sur un email relie est sautee (le bot ne casse jamais).
 */
async function clientsDuPayeurDetailles(r: Rattachement): Promise<{ surs: string[]; relies: string[] }> {
  const surs = new Set<string>()
  if (r.client_stripe && (r.compte == null || r.compte === 'melanie')) surs.add(r.client_stripe)
  if (r.email) for (const c of await clientsStripeParEmail(r.email)) surs.add(c)
  const relies = new Set<string>()
  const plus = clientsEnPlus(r, await identitesRelieesDuMembre(r))
  for (const c of plus.clients) if (!surs.has(c)) relies.add(c)
  for (const e of plus.emails.slice(0, MAX_EMAILS_RELIES)) {
    try {
      for (const c of await clientsStripeParEmail(e)) if (!surs.has(c)) relies.add(c)
    } catch (err) {
      console.warn(`[liveclub/bot] clients d'une adresse reliee illisibles : ${messageErreur(err).slice(0, 120)}`)
    }
  }
  return { surs: [...surs], relies: [...relies] }
}

async function clientsDuPayeur(r: Rattachement): Promise<string[]> {
  const d = await clientsDuPayeurDetailles(r)
  return [...d.surs, ...d.relies]
}

/**
 * Les abonnements Live Club du payeur rattache ET de ses identites reliees
 * (tous statuts, sans doublon). Jette sur une panne Stripe des clients d'avant
 * le 05/12 ; un client relie illisible est saute.
 */
export async function abonnementsDuPayeur(r: Rattachement): Promise<AbonnementResume[]> {
  return (await abonnementsDuPayeurDetailles(r)).abonnements
}

/**
 * (05/12) La meme lecture, avec tous les clients du membre et ceux qui ne
 * viennent QUE de ses identites reliees (`relies`) : le bot remonte a
 * l'agent du cockpit un geste sur un abonnement porte par l'un d'eux.
 */
export async function abonnementsDuPayeurDetailles(r: Rattachement): Promise<{ abonnements: AbonnementResume[]; clients: string[]; relies: Set<string> }> {
  const d = await clientsDuPayeurDetailles(r)
  const tous: AbonnementResume[] = []
  for (const c of d.surs) tous.push(...await abonnementsLiveClubDuClient(c))
  for (const c of d.relies) {
    try {
      tous.push(...await abonnementsLiveClubDuClient(c))
    } catch (err) {
      console.warn(`[liveclub/bot] abonnements d'un client relie illisibles : ${messageErreur(err).slice(0, 120)}`)
    }
  }
  return { abonnements: sansDoublonDId(tous), clients: [...d.surs, ...d.relies], relies: new Set(d.relies) }
}

/**
 * (05/12, Brice) Une demande que le bot ne peut pas preparer remonte a
 * l'agent du cockpit (signalerAuCockpit) : journal 'refuse', alerte Agent
 * AOK, fil Support en attente d'un humain. Vrai si elle est transmise.
 */
async function signalerAuCockpitDepuisBot(
  telegramId: number,
  r: Rattachement,
  type: ActionMembre['type'],
  motif: MotifRefusCockpit,
  abonnements: readonly AbonnementResume[],
  o: { vers?: unknown; nbMois?: number; nbDoublons?: number; abonnementId?: string; precision?: string | null } = {},
): Promise<boolean> {
  const { signalerAuCockpit } = await import('@/lib/cockpit-gestes-membre')
  return signalerAuCockpit({
    telegramId, auteurTelegramId: telegramId, source: 'demande_membre', motif, nbDoublons: o.nbDoublons, precision: o.precision ?? null,
    action: { type, abonnementId: o.abonnementId ?? '', ...(versFormuleValide(o.vers) ? { vers: o.vers } : {}), ...(o.nbMois ? { nbMois: o.nbMois } : {}) },
  }, { abonnements, email: r.email, membreId: r.membre_id })
}

/**
 * (05/12, Brice) Une demande que le bot transmet lui-meme a l'equipe : une
 * note [système] au fil Support, qui passe en attente d'un humain (meme
 * chemin que « Contacter l'equipe » : alerte a Brice et Melanie s'il
 * n'attendait pas deja). Faux si rien n'est ecrit (l'appelant garde le
 * bouton). Ne jette pas.
 */
export async function transmettreAEquipe(telegramId: number, r: Pick<Rattachement, 'membre_id' | 'email'>, note: string): Promise<boolean> {
  const issue = await enregistrerEchangeSupport({
    telegramId, membreId: r.membre_id, email: r.email, role: 'systeme', texte: note, veutHumain: true,
  })
  return issue !== null
}

/** Le rattachement actif, ou null. Ne jette pas : une base illisible = pas de rattachement lu. */
export async function rattachementOuNull(telegramId: number): Promise<Rattachement | null | 'illisible'> {
  try {
    return await rattachementActif(telegramId)
  } catch (err) {
    console.warn(`[liveclub/bot] rattachement illisible pour u${telegramId} : ${messageErreur(err)}`)
    return 'illisible'
  }
}

export type ProfilSansRattachement =
  | { parcours: 'acces_offert'; droit: Droit; acces: AccesSansAbonnement }
  | { parcours: 'non_rattache'; droit: Droit }
  | { parcours: 'panne'; droit: Droit }

/**
 * Un compte SANS rattachement lisible (aucun, ou la base n'a pas repondu) :
 * son droit decide du parcours (Brice, 06/10, Nelly : exemption permanente,
 * reliee a aucun abonnement, a qui le bot demandait l'email de son paiement).
 * Ordre de lecture : le rattachement (deja lu par l'appelant), PUIS
 * droitLiveClub, qui lit l'exemption et l'acces broker par le telegram_id,
 * rattache ou non (l'acces manuel, lui, ne se lit que par le membre du
 * rattachement). Voir parcoursSansRattachement (pur.ts). Ne jette pas.
 */
export async function profilSansRattachement(telegramId: number, r: null | 'illisible'): Promise<ProfilSansRattachement> {
  const droit = await droitLiveClub(telegramId)
  const parcours = parcoursSansRattachement(r === null ? 'aucun' : 'illisible', droit)
  const acces = accesSansAbonnement(droit, { texteAbonnement: texteAbonnement(), lots: TEXTES_LOTS_SITUATION })
  if (parcours === 'acces_offert' && acces) return { parcours, droit, acces }
  if (parcours === 'non_rattache') return { parcours, droit }
  return { parcours: 'panne', droit }
}

// ---------------------------------------------------------------------------
// La situation, en francais parle (menu « Mon abonnement » et outil de l'agent)
// ---------------------------------------------------------------------------

function phraseAbonnement(a: AbonnementResume): string {
  const fin = a.finPeriode ? formaterDateFr(a.finPeriode) : null
  const reprise = a.pauseJusquau ? formaterDateFr(a.pauseJusquau) : null
  if (a.pauseEffective) {
    return `Ton abonnement est en pause${reprise ? ` jusqu'au ${reprise}` : ''}. Rien n'est prélevé pendant la pause, et il reprend tout seul${reprise ? ' ce jour-là' : ''}.`
  }
  if (a.pauseActive) {
    return `Une pause est prévue : ta période payée va jusqu'au ${fin ?? '?'}, tu gardes le groupe jusque-là. Ensuite rien n'est prélevé, et l'abonnement reprend tout seul${reprise ? ` le ${reprise}` : ''}.`
  }
  // Paiement en retard, factures lues (Brice, 30/09) : 5 jours de groupe
  // garde, puis le montant et le lien de la facture, puis au-dela de 30 jours
  // un nouvel abonnement. Avant l'arret programme : un abonnement en retard
  // ne garde plus le groupe « jusqu'a la fin de la periode ». Factures pas
  // lues : les anciennes phrases ci-dessous.
  const impaye = phraseImpaye(a, Date.now(), URL_PORTAIL_CARTE)
  if (impaye) return impaye
  if (a.arretPrevu && statutDonneDroit(a.statut)) {
    return `Ton abonnement s'arrête${fin ? ` le ${fin}` : ' à la fin de la période en cours'} : rien ne sera plus prélevé. Tu gardes le groupe jusque-là, et tu peux encore changer d'avis.`
  }
  if (a.statut === 'active' || a.statut === 'trialing') {
    // (27/11) Un changement de formule prevu : la formule visee et la date (regle 4).
    const changement = phraseChangementPrevu(a.formule, Date.now())
    if (changement) return `Ton abonnement Live Club est actif. ${changement}`
    return `Ton abonnement Live Club est actif.${fin ? ` Prochain renouvellement le ${fin}.` : ''}`
  }
  if (a.statut === 'past_due') {
    return `Ton dernier paiement n'est pas passé. Il va être retenté tout seul : vérifie ta carte, tu peux la changer sur ${URL_PORTAIL_CARTE}. Tu gardes le groupe pendant ce temps.`
  }
  // Resilie mais paye jusqu'a une date encore a venir (regle « ce qui est
  // paye est du ») : il est ACTIF jusque-la, pas « termine ».
  if (statutTermine(a.statut) && a.payeJusquau && Date.parse(a.payeJusquau) > Date.now()) {
    return `Ton abonnement est actif jusqu'au ${formaterDateFr(a.payeJusquau)} : ta dernière période est payée, tu gardes le groupe jusque-là. Il ne se renouvelle pas, et rien ne sera plus prélevé.`
  }
  // Terminé : la date la plus tardive entre la fin reelle et la fin payee.
  const finReelle = [a.termineLe, a.payeJusquau].filter((d): d is string => Boolean(d)).sort().pop()
  const termine = finReelle ? formaterDateFr(finReelle) : null
  return `Ton abonnement est terminé${termine ? ` depuis le ${termine}` : ''}.`
}

/**
 * L'abonnement a-t-il une phrase « en cours » ? Vivant chez Stripe, resilie
 * mais encore paye, ou en retard de paiement avec ses factures lues (un
 * unpaid reste en place chez Stripe : sa facture se regle, Brice 30/09).
 */
function abonnementEnCours(a: AbonnementResume): boolean {
  if (statutDonneDroit(a.statut) || abonnementOuvreLeGroupe(a)) return true
  const e = etatImpaye(a)
  return enRetardDePaiement(a.statut) && (e === 'grace' || e === 'suspendu' || e === 'fenetre_depassee')
}

/** Le statut d'un abonnement « en cours » dans les faits de l'agent. */
function statutDesFaits(a: AbonnementResume): string {
  if (a.pauseEffective) return 'en_pause'
  const e = etatImpaye(a)
  if (e === 'suspendu') return 'acces_suspendu_paiement_en_retard'
  if (e === 'fenetre_depassee') return 'paiement_non_regle_depuis_plus_de_30_jours'
  if (statutDonneDroit(a.statut)) return a.statut
  return a.statut === 'unpaid' ? 'paiement_en_retard' : 'resilie_mais_paye'
}

/**
 * (01/12) Le menu du membre porte-t-il « Reprendre » ? Vrai seulement pendant
 * une pause posee sur son seul abonnement vivant (repriseVisible). Lecture
 * Stripe ratee ou compte non rattache : false, le menu d'avant. Ne jette pas.
 */
export async function repriseVisibleDuMembre(r: Rattachement | null | 'illisible'): Promise<boolean> {
  if (!r || r === 'illisible') return false
  try {
    return repriseVisible(await abonnementsDuPayeur(r))
  } catch (err) {
    console.warn(`[liveclub/bot] abonnement illisible pour le menu : ${messageErreur(err)}`)
    return false
  }
}

export type Situation =
  | { etat: 'non_rattache' }
  | { etat: 'illisible' }
  | {
    etat: 'ok'; texte: string; faits: Record<string, unknown>
    /** Acces ouvert sans abonnement (exemption, broker, acces manuel) : l'agent recoit CONSIGNE_ACCES_OFFERT. */
    accesOffert?: true
  }

/**
 * La situation du membre qui ecrit, en phrases pretes a envoyer, plus les
 * faits bruts pour l'agent (dates, statut ; aucun identifiant Stripe).
 * (06/10) Sans rattachement lisible, le droit d'abord : un acces offert a sa
 * situation, une panne reste 'illisible', le reste 'non_rattache'.
 */
export async function situationDuMembre(telegramId: number): Promise<Situation> {
  const r = await rattachementOuNull(telegramId)
  if (r === 'illisible' || !r) {
    const p = await profilSansRattachement(telegramId, r)
    if (p.parcours === 'acces_offert') return { etat: 'ok', texte: p.acces.texte, faits: p.acces.faits, accesOffert: true }
    return p.parcours === 'panne' ? { etat: 'illisible' } : { etat: 'non_rattache' }
  }

  let abonnements: AbonnementResume[]
  try {
    abonnements = await abonnementsDuPayeur(r)
  } catch (err) {
    console.warn(`[liveclub/bot] Stripe illisible pour u${telegramId} : ${messageErreur(err)}`)
    return { etat: 'illisible' }
  }

  // (31/10, Brice) Une ligne discrete : les adresses email que le bot connait
  // pour lui (il peut en avoir plusieurs). Lecture ratee = pas de ligne.
  const adresses = await adressesDuMembre(r)
  const ligne = ligneAdresses(adresses)
  const vivants = abonnements.filter(abonnementEnCours)
  if (vivants.length) {
    // (01/11) Une pause par depot broker (pause-depot-pur.ts) : il garde le
    // groupe, la phrase le dit. Lecture ratee : la phrase d'une pause, seule.
    const parDepot = vivants.some(a => a.pauseActive) ? await pauseDepotPourAgentMembre(telegramId) : null
    // (05/12, Brice) Deux abonnements actifs ou plus : on le dit, avec la
    // formule, le prix et l'echeance de chacun, jamais « un seul ». Un seul :
    // les phrases d'avant, a l'identique.
    const plusieurs = situationPlusieursAbonnements(vivants)
    const corps = plusieurs
      ? [plusieurs.texte, ...vivants.filter(a => !vivantSansArret(a)).map(phraseAbonnement)].join('\n\n')
      : vivants.map(phraseAbonnement).join('\n\n')
    return {
      etat: 'ok',
      texte: `${corps}${parDepot ? `\n${ligneSituationPauseDepot(parDepot)}` : ''}${ligne ? `\n\n${ligne}` : ''}`,
      faits: {
        ...(plusieurs ? plusieurs.faits : {}),
        ...(adresses.length ? { adresses_email_reliees: adresses } : {}),
        ...(parDepot ? { pause_par_depot_broker: { garde_le_groupe: true, reprise_le: formaterDateFr(parDepot.repriseLe), broker: parDepot.partenaire } } : {}),
        abonnements: vivants.map(a => ({
          statut: statutDesFaits(a),
          fin_periode: a.finPeriode ? formaterDateFr(a.finPeriode) : null,
          actif_jusquau: statutDonneDroit(a.statut) ? null : a.payeJusquau ? formaterDateFr(a.payeJusquau) : null,
          arret_programme: a.arretPrevu,
          pause_prevue_ou_en_cours: a.pauseActive,
          reprise_apres_pause: a.pauseJusquau ? formaterDateFr(a.pauseJusquau) : null,
          // (27/11) Changement de formule prevu par le bot : vers quoi, quand.
          ...faitsChangementPrevu(a.formule, Date.now()),
          // Impaye (Brice, 30/09) : groupe garde jusqu'a, ou montant et lien a regler.
          ...faitsImpaye(a),
        })),
      },
    }
  }

  // Pas d'abonnement vivant : un autre droit (exemption, acces broker, acces
  // manuel) peut ouvrir le groupe. Memes textes que pour un compte non
  // rattache (accesSansAbonnement, pur.ts).
  const droit = await droitLiveClub(telegramId)
  const acces = accesSansAbonnement(droit, { texteAbonnement: texteAbonnement(), lots: TEXTES_LOTS_SITUATION })
  if (acces) return { etat: 'ok', texte: acces.texte, faits: acces.faits, accesOffert: true }
  const fin = droit.fin ? formaterDateFr(droit.fin) : null
  // Un 'oui' par abonnement sans abonnement vivant lu ici (lectures Stripe
  // decalees) : la phrase d'avant le 06/10.
  if (droit.statut === 'oui') {
    return {
      etat: 'ok',
      texte: `Ton accès au Live Club est ouvert${fin ? ` jusqu'au ${fin}` : ''}, sans abonnement à gérer ici. Une question ? L'équipe peut te répondre ici.`,
      faits: { acces: 'ouvert_sans_abonnement', jusquau: fin },
    }
  }
  if (droit.statut === 'inconnu') return { etat: 'illisible' }
  const dernier = abonnements[0]
  return {
    etat: 'ok',
    // (31/10) Aucun abonnement trouve : il a peut-etre paye avec une autre adresse.
    texte: `${dernier ? phraseAbonnement(dernier) : `Je ne trouve pas d'abonnement Live Club à ton nom. ${PHRASE_AUTRE_ADRESSE}`}`
      + `${ligne ? `\n\n${ligne}` : ''}\n\n${texteAbonnement()}`,
    faits: {
      acces: 'aucun', abonnement_termine: Boolean(dernier),
      ...(adresses.length ? { adresses_email_reliees: adresses } : {}),
      ...(dernier ? {} : { autre_adresse: "il a peut-être payé avec une autre adresse : il peut en avoir plusieurs ; s'il la donne, tu transmets à l'équipe (demander_un_humain), qui la vérifie et la relie" }),
    },
  }
}

/**
 * (31/10) Les adresses email que le bot connait pour ce membre : celle de son
 * rattachement, puis celles de sa fiche du cockpit (cockpit_membre_emails),
 * 5 au plus. Les siennes seulement (rattachement a son compte Telegram).
 * Ne jette pas : une lecture ratee rend ce qui est deja connu.
 */
async function adressesDuMembre(r: Rattachement): Promise<string[]> {
  const emails = new Set<string>()
  const principale = normaliserEmail(r.email)
  if (principale) emails.add(principale)
  if (r.membre_id) {
    try {
      const lignes = await prisma.$queryRaw<{ email: string }[]>`
        select email from public.cockpit_membre_emails
        where membre_id = ${r.membre_id}::uuid
        order by principal desc, email
        limit 5`
      for (const l of lignes) {
        const e = normaliserEmail(l.email)
        if (e) emails.add(e)
      }
    } catch (err) {
      console.warn(`[liveclub/bot] adresses du membre illisibles : ${messageErreur(err).slice(0, 120)}`)
    }
  }
  return [...emails].slice(0, 5)
}

// ---------------------------------------------------------------------------
// Les montants du membre (outil mes_montants, Brice 30/09)
// ---------------------------------------------------------------------------

export type Montants =
  | { etat: 'non_rattache' }
  | { etat: 'illisible' }
  /** (06/10) Sans rattachement, acces offert : rien a payer, et sa situation. */
  | { etat: 'acces_offert'; texte: string }
  | { etat: 'ok'; faits: FaitsMontants }

/**
 * Ce que paie le membre QUI ECRIT : pour chaque abonnement vivant, le tarif
 * apres remise et le prochain prelevement (apercu de la prochaine facture,
 * comme le rappel J-3) ; pour chaque abonnement en retard ou a la derniere
 * facture ouverte, ce qui reste a regler et le lien de paiement. L'identite
 * vient du rattachement du compte Telegram, jamais d'un texte. Un apercu
 * illisible donne « montant non disponible » (ou le prix des items s'il n'y
 * a aucune remise, voir montantsDeLaPeriode) ; une liste de factures
 * illisible, « montant non disponible » aussi. Lecture seule. Ne jette pas.
 */
export async function montantsDuMembre(telegramId: number): Promise<Montants> {
  const r = await rattachementOuNull(telegramId)
  if (r === 'illisible' || !r) {
    const p = await profilSansRattachement(telegramId, r)
    if (p.parcours === 'acces_offert') return { etat: 'acces_offert', texte: p.acces.texte }
    return p.parcours === 'panne' ? { etat: 'illisible' } : { etat: 'non_rattache' }
  }

  let abonnements: AbonnementResume[]
  try {
    abonnements = await abonnementsDuPayeur(r)
  } catch (err) {
    console.warn(`[liveclub/bot] Stripe illisible pour u${telegramId} : ${messageErreur(err)}`)
    return { etat: 'illisible' }
  }

  const vivants: EntreeMontants[] = []
  for (const a of abonnements.filter(x => statutDonneDroit(x.statut))) {
    let apercu: Record<string, unknown> | null = null
    try {
      apercu = await apercuProchaineFacture(a.id)
    } catch (err) {
      // Arret programme (pas de prochaine facture), cle sans ce droit, panne.
      console.warn(`[liveclub/bot] apercu de facture illisible pour u${telegramId} : ${messageErreur(err)}`)
    }
    vivants.push({ abonnement: a, apercu })
  }

  const impayes: EntreeImpaye[] = []
  for (const a of abonnements.filter(peutAvoirUnImpaye)) {
    try {
      impayes.push({ abonnement: a, factures: await facturesOuvertesAbonnement(a.id) })
    } catch (err) {
      console.warn(`[liveclub/bot] factures illisibles pour u${telegramId} : ${messageErreur(err)}`)
      impayes.push({ abonnement: a, factures: 'illisible' })
    }
  }
  return { etat: 'ok', faits: faitsMontants(vivants, impayes) }
}

// ---------------------------------------------------------------------------
// Preparer une action (sans rien executer)
// ---------------------------------------------------------------------------

export type Preparation =
  | {
    ok: true
    action: Omit<ActionMembre, 'expire'>
    resume: string
    /**
     * Arret seulement : une pause pourrait etre posee a la place (ni pause
     * deja prevue, ni paiement en retard, fin de periode connue). C'est la
     * condition pour proposer la pause avant l'arret (Brice, 30/09).
     */
    pausePossible?: boolean
  }
  | {
    ok: false
    raison: string
    /**
     * Le bot ne peut pas le faire, l'equipe si (Brice, 30/09 : transmettre
     * au lieu de renvoyer vers un email). L'agent previent l'equipe
     * (veutHumain) ; le menu a boutons joint « Contacter l'equipe ».
     */
    equipe?: true
    /**
     * (15/10) Lecture en panne (raison = PANNE) : le menu joint « Contacter
     * l'equipe », l'agent recoit la consigne d'un abonnement illisible.
     */
    panne?: true
    /**
     * (05/12) La demande est DEJA transmise a l'equipe (fil Support en attente
     * d'un humain, transmettreAEquipe) : le menu envoie la raison seule, sans
     * le bouton « Contacter l'equipe ».
     */
    transmise?: true
  }

const PANNE = `Je n'arrive pas à lire ton abonnement en ce moment. Réessaie dans un moment, ou appuie sur « Contacter l'équipe » : elle te répond ici.`
const NON_RATTACHE = `Je ne sais pas encore à quel abonnement ton compte Telegram est lié. Envoie-moi ici l'email de ton paiement : je t'envoie un code pour vérifier, et je te relie à ton abonnement.`

/**
 * Prepare une pause (1 a 6 mois), un arret ou l'annulation d'un arret sur
 * L'abonnement vivant du membre qui ecrit. Rien n'est execute : la phrase
 * `resume` part avec les boutons Confirmer / Annuler.
 *
 * (06/10) Sans rattachement, un acces offert (exemption, broker, acces
 * manuel) n'a rien a mettre en pause ni a arreter : on le lui dit, avant meme
 * de demander combien de mois.
 */
export async function preparerAction(
  telegramId: number,
  type: ActionMembre['type'],
  nbMois?: number,
  vers?: unknown,
): Promise<Preparation> {
  const r = await rattachementOuNull(telegramId)
  if (r === 'illisible' || !r) {
    const p = await profilSansRattachement(telegramId, r)
    if (p.parcours === 'acces_offert') return { ok: false, raison: p.acces.rienAGerer }
    return p.parcours === 'panne' ? { ok: false, raison: PANNE, panne: true } : { ok: false, raison: NON_RATTACHE }
  }
  if (type === 'pause' && !nbMoisPauseValide(nbMois)) {
    return { ok: false, raison: 'Une pause dure de 1 à 6 mois : dis-moi combien.' }
  }

  let abonnements: AbonnementResume[]
  let relies: Set<string>
  try {
    ({ abonnements, relies } = await abonnementsDuPayeurDetailles(r))
  } catch {
    return { ok: false, raison: PANNE, panne: true }
  }
  const vivants = abonnements.filter(a => statutDonneDroit(a.statut))
  if (vivants.length === 0) {
    const paye = abonnements.find(abonnementEnCours)
    if (paye?.payeJusquau) {
      return { ok: false, raison: `Ton abonnement est déjà arrêté : il reste actif jusqu'au ${formaterDateFr(paye.payeJusquau)}, puis il s'arrête, et rien ne sera plus prélevé. Rien à changer de ce côté.` }
    }
    return { ok: false, raison: `Je ne trouve pas d'abonnement Live Club en cours à ton nom, donc rien à changer.` }
  }
  // (05/12, Brice) La voie (cockpit-gestes-membre-pur.ts, voieDeLaDemande) :
  // - deux abonnements vivants sans arret programme (doublon), ou plusieurs
  //   vivants pour un geste ambigu : rien n'est fait, la demande remonte a
  //   l'agent du cockpit (journal, alerte, fil Support en attente) ;
  // - plusieurs vivants dont UN SEUL sans arret, pour une pause, un arret ou
  //   un changement : ce seul abonnement, par l'agent du cockpit ;
  // - un abonnement porte par une identite reliee : par l'agent du cockpit ;
  // - sinon le bot, comme avant.
  const voie = voieDeLaDemande(type, abonnements, relies)
  if (voie.voie === 'refus') {
    const transmise = await signalerAuCockpitDepuisBot(telegramId, r, type, voie.motif, abonnements, { vers, nbMois, nbDoublons: voie.nbDoublons })
    return { ok: false, equipe: true, raison: texteRefusAuMembre(voie.motif, { nbDoublons: voie.nbDoublons, transmise }), ...(transmise ? { transmise: true as const } : {}) }
  }
  const a = voie.cible ?? vivants[0]
  const fin = a.finPeriode ? formaterDateFr(a.finPeriode) : null
  const parCockpit = voie.voie === 'cockpit' ? { voie: VOIE_AGENT_COCKPIT, motifVoie: voie.motif } : {}
  const base = { abonnementId: a.id, clientStripe: a.clientStripe, ...parCockpit }
  const maintenant = Date.now()

  // (01/12) La reprise d'une pause par le membre (reprise-pause-pur.ts) : la
  // carte annonce la date et le montant du prochain prelevement, lus sur SON
  // abonnement (apercu de la prochaine facture, sinon le prix des items sans
  // remise). Les factures ouvertes sont lues ici : un impaye = l'equipe.
  if (type === 'reprise') {
    if (!a.pauseActive) return { ok: false, raison: RAISON_PAS_DE_PAUSE }
    let facturesOuvertes: number
    try {
      facturesOuvertes = (await facturesOuvertesAbonnement(a.id)).length
    } catch {
      return { ok: false, raison: PANNE, panne: true }
    }
    let apercu: Record<string, unknown> | null = null
    try {
      apercu = await apercuProchaineFacture(a.id)
    } catch (err) {
      console.warn(`[liveclub/bot] apercu de facture illisible (reprise) pour u${telegramId} : ${messageErreur(err)}`)
    }
    const d = decisionReprise(a, { facturesOuvertes, montant: montantsDeLaPeriode(a, apercu).prelevement, maintenantMs: maintenant })
    if (!d.ok) {
      if (d.panne) return { ok: false, raison: PANNE, panne: true }
      return d.equipe ? { ok: false, equipe: true, raison: d.raison } : { ok: false, raison: d.raison }
    }
    return { ok: true, action: { ...base, type: 'reprise' }, resume: d.resume }
  }

  // (27/11) Le changement de formule (changement-formule-pur.ts) : la regle
  // pure decide, le bouton dit la date d'effet (et le prix pour le mensuel).
  if (type === 'changement_formule') {
    if (!a.formule) return { ok: false, raison: PANNE, panne: true }
    // (05/12, Brice) Du mois vers le forfait de 3 mois : le prix de REFERENCE
    // lu en direct chez Stripe (lookup key, cockpit-gestes-membre-pur.ts),
    // sinon (07/12) le 267 EUR par defaut. Jamais le prix d'Adil ni un prix
    // Black Friday ; aucun prix n'est cree.
    let prixRef: PrixReference | null = null
    let absencePrix: string | null = null
    if (vers === 'forfait_3_mois' && a.formule.formule === 'mensuel') {
      try {
        const lu = await (await import('@/lib/cockpit-gestes-membre')).lirePrixReferenceForfait3Mois()
        prixRef = lu.prix
        absencePrix = lu.absence
      } catch {
        return { ok: false, raison: PANNE, panne: true }
      }
    }
    const d = decisionChangement(a.formule, vers, { maintenantMs: maintenant, prixForfait: prixRef?.id ?? null })
    // Sans prix de reference (267 EUR archive ou illisible) : rien, la demande
    // remonte a l'agent du cockpit (journal, alerte avec le motif, fil
    // Support), aucun lien ni prix de contournement.
    if (!d.ok && d.motif === 'sens_coupe') {
      const transmise = await signalerAuCockpitDepuisBot(telegramId, r, type, 'prix_reference_absent', abonnements, { vers, abonnementId: a.id, precision: absencePrix })
      return { ok: false, equipe: true, raison: texteRefusAuMembre('prix_reference_absent', { transmise }), ...(transmise ? { transmise: true as const } : {}) }
    }
    if (!d.ok) return d.motif === 'fin_inconnue' ? { ok: false, raison: PANNE, panne: true } : { ok: false, raison: d.raison }
    // Le sens montant passe TOUJOURS par l'agent du cockpit, avec le prix annonce sur la carte.
    const montant = d.vers === 'forfait_3_mois' && prixRef
      ? { voie: VOIE_AGENT_COCKPIT, motifVoie: voie.voie === 'cockpit' ? voie.motif : 'sens_montant', prixCible: prixRef.id }
      : {}
    return {
      ok: true,
      action: { ...base, ...montant, type: 'changement_formule', vers: d.vers },
      resume: texteConfirmationChangement(d, prixRef?.texte ?? null),
    }
  }
  if (type === 'annuler_changement') {
    if (!a.formule) return { ok: false, raison: PANNE, panne: true }
    const d = decisionAnnulationChangement(a.formule, maintenant)
    if (!d.ok) return { ok: false, raison: d.raison }
    return { ok: true, action: { ...base, type: 'annuler_changement', vers: d.vers }, resume: texteConfirmationAnnulation(d) }
  }
  // (27/11, regle 6) Pause ou arret pendant un changement prevu : annuler le changement d'abord.
  if ((type === 'pause' || type === 'arret') && a.formule) {
    const bloque = refusPendantChangement(a.formule, type, maintenant)
    if (bloque) return { ok: false, raison: bloque }
  }

  if (type === 'pause') {
    const n = nbMois as number
    if (a.pauseActive) {
      return { ok: false, equipe: true, raison: `Une pause est déjà prévue${a.pauseJusquau ? ` jusqu'au ${formaterDateFr(a.pauseJusquau)}` : ''}. Pour la changer, c'est l'équipe qui s'en occupe.` }
    }
    if (a.arretPrevu) {
      return { ok: false, raison: `Ton abonnement s'arrête déjà${fin ? ` le ${fin}` : ''}. Si tu préfères une pause, annule d'abord l'arrêt, puis demande la pause.` }
    }
    if (a.statut === 'past_due') {
      return { ok: false, equipe: true, raison: `Ton dernier paiement n'est pas passé, donc je ne peux pas poser de pause : c'est l'équipe qui va regarder.` }
    }
    if (!a.finPeriode) return { ok: false, raison: PANNE, panne: true }
    const reprise = formaterDateFr(calculerReprisePause(Math.floor(Date.parse(a.finPeriode) / 1000), n).toISOString())
    return {
      ok: true,
      action: { ...base, type: 'pause', nbMois: n },
      resume: `Tu confirmes une pause de ${n} mois ?\n\n`
        + `Ta période payée va jusqu'au ${fin} : tu gardes le groupe jusque-là. `
        + `Ensuite, rien n'est prélevé pendant ${n} mois, et ton abonnement reprend tout seul le ${reprise}. `
        + `Pendant la pause tu sors du groupe, et tu y reviens dès que le paiement repart.`,
    }
  }

  if (type === 'arret') {
    if (a.arretPrevu) {
      return { ok: false, raison: `L'arrêt est déjà programmé${fin ? ` pour le ${fin}` : ''}. Tu gardes le groupe jusque-là.` }
    }
    return {
      ok: true,
      action: { ...base, type: 'arret' },
      // Memes conditions que la branche pause ci-dessus (arretPrevu est
      // deja exclu) : on ne propose pas une pause que le bot refuserait.
      pausePossible: !a.pauseActive && a.statut !== 'past_due' && Boolean(a.finPeriode),
      resume: `Tu confirmes l'arrêt de ton abonnement ?\n\n`
        + `Plus rien ne sera prélevé. Tu gardes le groupe jusqu'au ${fin ?? 'bout de la période payée'}, puis tu en sors. `
        + `Tu peux changer d'avis jusqu'à cette date.`,
    }
  }

  // annuler_arret
  if (!a.arretPrevu) {
    return { ok: false, raison: `Aucun arrêt n'est prévu sur ton abonnement : il continue normalement.` }
  }
  return {
    ok: true,
    action: { ...base, type: 'annuler_arret' },
    resume: `Tu confirmes que tu restes ?\n\n`
      + `L'arrêt prévu${fin ? ` le ${fin}` : ''} est annulé, et ton abonnement continue normalement.`,
  }
}

// ---------------------------------------------------------------------------
// Executer, APRES le clic du membre et la consommation du nonce
// ---------------------------------------------------------------------------

const GESTE_PAR_ACTION: Record<ActionMembre['type'], GesteJournal> = {
  pause: 'pause',
  arret: 'arret',
  annuler_arret: 'arret_annule',
  // (27/11) Les deux sens du changement de formule et son annulation : un seul geste, details.etape.
  changement_formule: 'changement_formule',
  annuler_changement: 'changement_formule',
  // (01/12) La reprise d'une pause par le membre : geste 'reprise', regle 'demande_membre'.
  reprise: 'reprise',
}

/** (05/12) Qui fait le geste, et ce que le journal porte en plus (agent du cockpit). */
export type OptionsGesteMembre = {
  acteur: string
  /** Ajoute aux details de chaque ligne du journal (voie, demande_id, etat_stripe). */
  details?: Record<string, unknown>
  /** Sens montant : le prix de reference relu par l'agent du cockpit. */
  prixForfait?: string | null
}

/**
 * Execute une action dont le nonce vient d'etre consomme (voir
 * corpsGesteMembre plus bas). (05/12, Brice) Une action posee pour l'agent
 * du cockpit (action.voie) passe par son executeur, DANS LA MEME requete :
 * il relit Stripe, applique ses garde-fous, puis fait ce meme geste. Le
 * texte rendu n'est « c'est fait » qu'apres le geste.
 */
export async function executerActionMembre(
  telegramId: number,
  action: ActionMembre,
  updateId: number | null,
): Promise<{ texte: string; equipe: boolean; retourAuGroupe?: true }> {
  if (action.voie === VOIE_AGENT_COCKPIT) {
    const { executerDemandeGesteCockpit } = await import('@/lib/cockpit-gestes-membre')
    const issue = await executerDemandeGesteCockpit({ telegramId, auteurTelegramId: telegramId, source: 'clic_membre', action, updateId })
    return { texte: issue.texte, equipe: issue.equipe, ...(issue.retourAuGroupe ? { retourAuGroupe: true as const } : {}) }
  }
  const { texte, equipe, retourAuGroupe } = await executerGesteMembre(telegramId, action, updateId)
  return { texte, equipe, ...(retourAuGroupe ? { retourAuGroupe } : {}) }
}

/**
 * Le geste lui-meme, pour le bot (acteur bot:membre) ou pour l'agent du
 * cockpit (cockpit-gestes-membre.ts). `fait` : une ligne 'fait' a ete
 * journalisee, donc Stripe a fait le geste.
 */
export async function executerGesteMembre(
  telegramId: number,
  action: ActionMembre,
  updateId: number | null,
  o: OptionsGesteMembre = { acteur: ACTEUR_BOT_MEMBRE },
): Promise<{ texte: string; equipe: boolean; retourAuGroupe?: true; fait: boolean }> {
  let fait = false
  const journal = (e: EntreeJournalLiveClub, c: ContexteJournalLiveClub) => {
    if (e.resultat === 'fait') fait = true
    return journaliserGesteLiveClub(o.details ? { ...e, details: { ...o.details, ...(e.details ?? {}) } } : e, c)
  }
  const issue = await corpsGesteMembre(telegramId, action, updateId, o, journal)
  return { ...issue, fait }
}

/**
 * Execute une action dont le nonce vient d'etre consomme. Re-verifie avant
 * tout que l'abonnement vise appartient TOUJOURS au payeur rattache a ce
 * compte Telegram (le rattachement a pu changer depuis la proposition).
 * Journalise le geste (pause, arret, arret_annule) et renvoie la phrase pour
 * le membre, et (15/10) `equipe` : joindre le bouton « Contacter l'equipe »
 * (un echec que l'equipe peut regler, plus de renvoi vers support@). Ne
 * jette pas. (01/12) `retourAuGroupe` : une reprise faite, le bot lui redonne
 * son lien du groupe (proposerRetourAuGroupe, bot-membre.ts).
 */
async function corpsGesteMembre(
  telegramId: number,
  action: ActionMembre,
  updateId: number | null,
  o: OptionsGesteMembre,
  journal: (e: EntreeJournalLiveClub, c: ContexteJournalLiveClub) => Promise<unknown>,
): Promise<{ texte: string; equipe: boolean; retourAuGroupe?: true }> {
  const geste = GESTE_PAR_ACTION[action.type]
  const contexte = {
    telegramId, acteur: o.acteur, abonnementId: action.abonnementId, updateId,
  }

  const r = await rattachementOuNull(telegramId)
  if (r === 'illisible' || !r) {
    await journal(
      { geste, resultat: r ? 'echec' : 'refuse', regle: r ? 'rattachement_illisible' : 'non_rattache', details: {} },
      contexte,
    )
    return r ? { texte: PANNE, equipe: true } : { texte: NON_RATTACHE, equipe: false }
  }
  const membreId = r.membre_id

  try {
    const clients = await clientsDuPayeur(r)
    const abo = await lireAbonnement(action.abonnementId)
    if (!abo || !abo.clientStripe || !clients.includes(abo.clientStripe)) {
      await journal(
        { geste, resultat: 'refuse', regle: 'abonnement_pas_au_payeur', details: {} },
        { ...contexte, membreId },
      )
      return {
        texte: `Cet abonnement n'est plus lié à ton compte Telegram, donc je n'ai rien changé. Si besoin, appuie sur « Contacter l'équipe » : elle te répond ici.`,
        equipe: true,
      }
    }
  } catch (err) {
    await journal(
      { geste, resultat: 'echec', regle: 'stripe', details: { etape: 'verification', erreur: messageErreur(err) } },
      { ...contexte, membreId },
    )
    return { texte: PANNE, equipe: true }
  }

  try {
    if (action.type === 'pause') {
      const issue = await pauser(action.abonnementId, action.nbMois as number)
      await journal(
        {
          geste, resultat: 'fait', regle: 'demande_membre',
          details: { etape: 'pause_programmee', nb_mois: action.nbMois, paye_jusquau: issue.payeJusquau.slice(0, 10), reprise_le: issue.repriseLe.slice(0, 10) },
        },
        { ...contexte, membreId },
      )
      return {
        texte: `C'est fait. Ta pause de ${action.nbMois} mois est programmée.\n\n`
          + `Tu gardes le groupe jusqu'au ${formaterDateFr(issue.payeJusquau)}. `
          + `Ton abonnement reprend tout seul le ${formaterDateFr(issue.repriseLe)}, et on te prévient une semaine avant.`,
        equipe: false,
      }
    }
    if (action.type === 'arret') {
      const apres = await programmerArret(action.abonnementId)
      await journal(
        { geste, resultat: 'fait', regle: 'demande_membre', details: { fin: apres.finPeriode?.slice(0, 10) ?? null } },
        { ...contexte, membreId },
      )
      return {
        texte: `C'est fait. Ton abonnement s'arrête${apres.finPeriode ? ` le ${formaterDateFr(apres.finPeriode)}` : ' à la fin de la période payée'}, et plus rien ne sera prélevé.\n\n`
          + `Tu gardes le groupe jusque-là. Si tu changes d'avis avant, écris-moi, je peux annuler l'arrêt.`,
        equipe: false,
      }
    }
    // (27/11) Le changement de formule : la regle est rejouee sur l'abonnement relu (stripe.ts).
    if (action.type === 'changement_formule') {
      if (!versFormuleValide(action.vers)) throw new Error('formule visee absente de l action.')
      const issue = await programmerChangementFormule(action.abonnementId, action.vers as VersFormule, Date.now(), o.prixForfait ?? undefined)
      const effetLe = new Date(issue.effetSec * 1000).toISOString().slice(0, 10)
      await journal(
        {
          geste, resultat: 'fait', regle: 'demande_membre',
          details: { etape: 'programmation', sens: SENS_CHANGEMENT[issue.vers], effet_le: effetLe, calendrier: issue.schedule },
        },
        { ...contexte, membreId },
      )
      return { texte: texteChangementFait(issue), equipe: false }
    }
    if (action.type === 'annuler_changement') {
      const issue = await annulerChangementFormule(action.abonnementId)
      await journal(
        {
          geste, resultat: 'fait', regle: 'demande_membre',
          details: { etape: 'annulation', sens: SENS_CHANGEMENT[issue.vers], effet_le: new Date(issue.effetSec * 1000).toISOString().slice(0, 10), calendrier: issue.schedule },
        },
        { ...contexte, membreId },
      )
      return { texte: texteAnnulationFaite(issue), equipe: false }
    }
    // (01/12) La reprise : la regle est rejouee sur l'abonnement relu (stripe.ts, reprendreApresPause).
    if (action.type === 'reprise') {
      const issue = await reprendreApresPause(action.abonnementId)
      await journal(
        {
          geste, resultat: 'fait', regle: 'demande_membre',
          details: {
            etape: issue.mode,
            ...(issue.paye ? { montant_centimes: issue.paye.centimes, devise: issue.paye.devise } : {}),
            prochaine_echeance: issue.date?.slice(0, 10) ?? null,
          },
        },
        { ...contexte, membreId },
      )
      return { texte: texteRepriseFaite(issue), equipe: false, retourAuGroupe: true }
    }
    const apres = await annulerArret(action.abonnementId)
    await journal(
      { geste, resultat: 'fait', regle: 'demande_membre', details: { fin_periode: apres.finPeriode?.slice(0, 10) ?? null } },
      { ...contexte, membreId },
    )
    return {
      texte: `C'est fait, l'arrêt est annulé. Ton abonnement continue normalement${apres.finPeriode ? `, prochain renouvellement le ${formaterDateFr(apres.finPeriode)}` : ''}.`,
      equipe: false,
    }
  } catch (err) {
    // (01/12) Reprise : une carte refusee (402, card_error) laisse la pause en
    // place (error_if_incomplete) ; une relecture qui ne colle plus = l'equipe.
    if (action.type === 'reprise' && err instanceof ErreurStripe && estRefusDePaiement(err)) {
      await journal(
        { geste, resultat: 'refuse', regle: 'paiement_refuse', details: { etape: 'immediat', erreur: messageErreur(err) } },
        { ...contexte, membreId },
      )
      return { texte: texteRepriseCarteRefusee(URL_PORTAIL_CARTE), equipe: true }
    }
    if (action.type === 'reprise' && err instanceof RepriseImpossible) {
      await journal(
        { geste, resultat: 'refuse', regle: 'reprise_impossible', details: { erreur: messageErreur(err) } },
        { ...contexte, membreId },
      )
      return {
        texte: `Je ne peux pas reprendre ta pause d'ici, et rien n'a changé sur ton abonnement. Appuie sur « Contacter l'équipe » : elle s'en occupe et te répond ici.`,
        equipe: true,
      }
    }
    await journal(
      { geste, resultat: 'echec', regle: 'stripe', details: { etape: action.type, erreur: messageErreur(err) } },
      { ...contexte, membreId },
    )
    return {
      texte: `Ça n'a pas marché de notre côté, et rien n'a changé sur ton abonnement. Réessaie dans un moment, ou appuie sur « Contacter l'équipe » : elle te répond ici.`,
      equipe: true,
    }
  }
}

// ---------------------------------------------------------------------------
// Les claviers du menu sans IA. callback_data courts (<= 64 octets).
// ---------------------------------------------------------------------------

/**
 * (01/12) `reprise` : le membre est en pause (repriseVisibleDuMembre) et le
 * menu porte « Reprendre », a la place de « Mettre en pause ». Sans lui, le
 * menu d'avant, a l'identique.
 */
export function clavierMenu(o: { reprise?: boolean } = {}): Bouton[][] {
  return [
    [{ texte: 'Mon abonnement', data: 'm:abo' }],
    o.reprise
      ? [{ texte: BOUTON_REPRENDRE.texte, data: BOUTON_REPRENDRE.data }, { texte: 'Arrêter', data: 'm:arret' }]
      : [{ texte: 'Mettre en pause', data: 'm:pause' }, { texte: 'Arrêter', data: 'm:arret' }],
    [{ texte: 'Annuler un arrêt prévu', data: 'm:annuler' }],
    // (05/11) L'indicateur TradingView d'Alex (indicateur.ts) : le droit est relu au clic.
    [{ texte: BOUTON_INDICATEUR.texte, data: BOUTON_INDICATEUR.data }],
    // (06/11) Besoins des membres, lot 2 : l'etape « Il me manque quelque chose » (besoin-etape.ts).
    [{ texte: BOUTON_BESOIN.texte, data: BOUTON_BESOIN.data }],
    [{ texte: "Contacter l'équipe", data: 'm:equipe' }],
  ]
}

/** Sous un refus que seule l'equipe peut regler (Preparation.equipe) : le fil passe en « veut un humain ». */
export function clavierEquipe(): Bouton[][] {
  return [[{ texte: "Contacter l'équipe", data: 'm:equipe' }]]
}

/** « aoknowledge.com », « melaniechart.com » : le domaine d'une porte d'abonnement, pour un bouton. */
function domaine(url: string): string {
  try {
    return new URL(url).hostname.replace(/^www\./, '')
  } catch {
    return url
  }
}

/**
 * Menu d'un compte pas encore rattache : verifier son email (decision 4),
 * s'abonner par l'une des deux portes (decision 1), ou appeler l'equipe.
 */
export function clavierSansRattachement(): Bouton[][] {
  return [
    [{ texte: "J'ai payé : vérifier mon email", data: 'v:email' }],
    ...URLS_ABONNEMENT.map(url => [{ texte: `M'abonner sur ${domaine(url)}`, url }]),
    [{ texte: "Contacter l'équipe", data: 'm:equipe' }],
  ]
}

/**
 * Menu d'un compte a acces offert SANS rattachement (Brice, 06/10) : rien a
 * mettre en pause ni a arreter, donc sa situation et l'equipe. Jamais « J'ai
 * paye : verifier mon email ».
 */
export function clavierAccesOffert(o: { lotsEnPause?: boolean } = {}): Bouton[][] {
  return [
    // (31/10) Acces broker en pause pour ses lots : « J'ai tradé mes lots » d'abord.
    ...(o.lotsEnPause ? [[{ texte: BOUTON_LOTS.texte, data: BOUTON_LOTS.data }]] : []),
    [{ texte: 'Mon abonnement', data: 'm:abo' }],
    // (05/11) L'indicateur d'Alex : un acces offert est membre du Live Club (droit relu au clic).
    [{ texte: BOUTON_INDICATEUR.texte, data: BOUTON_INDICATEUR.data }],
    // (06/11) Besoins des membres, lot 2 : un acces offert peut aussi dire ce qui lui manque.
    [{ texte: BOUTON_BESOIN.texte, data: BOUTON_BESOIN.data }],
    [{ texte: "Contacter l'équipe", data: 'm:equipe' }],
  ]
}

export function clavierDureesPause(): Bouton[][] {
  return [
    [1, 2, 3].map(n => ({ texte: `${n} mois`, data: `p:${n}` })),
    [4, 5, 6].map(n => ({ texte: `${n} mois`, data: `p:${n}` })),
  ]
}

/**
 * Sous TEXTE_PAUSE_AVANT_ARRET (config.ts) : la pause (le choix des durees,
 * comme le bouton du menu) ou l'arret quand meme, qui passe directement a la
 * confirmation, sans reproposer la pause.
 */
export function clavierPauseAvantArret(): Bouton[][] {
  return [
    [{ texte: 'Plutôt une pause', data: 'm:pause' }],
    [{ texte: "J'arrête quand même", data: 'm:arret_ok' }],
  ]
}

export function clavierConfirmation(nonce: string): Bouton[][] {
  return [[{ texte: 'Oui, je confirme', data: `c:${nonce}` }, { texte: 'Non, laisse tomber', data: `x:${nonce}` }]]
}

/**
 * (22/10, Brice) Le texte du bouton « Contacter l'equipe » n'est plus un texte
 * fixe : il depend de l'etat du fil (texteEquipe, TEXTE_EQUIPE_DEJA_ECRIT,
 * TEXTE_EQUIPE_SANS_ECRIT, support-pont-pur.ts), et rien n'est envoye si
 * l'equipe est deja prevenue ou deja la (bot-membre.ts, boutonEquipe).
 */

/**
 * « Contacter l'equipe » quand le fil Support n'a pas pu passer en attente
 * (pont en panne, migration pas appliquee) : personne ne verrait le message
 * ici, donc on donne l'adresse de l'equipe au lieu de promettre une reponse.
 */
export const TEXTE_EQUIPE_INDISPONIBLE = `Je n'arrive pas à prévenir l'équipe d'ici pour le moment.\n\n`
  + `Écris-lui à ${SUPPORT}, avec l'email de ton paiement : elle te répond par email.`

/**
 * Ajoute a une reponse qui promet l'equipe, quand le fil Support n'a pas pu
 * passer en attente : le membre a toujours une porte qui marche.
 */
export const TEXTE_SECOURS_EQUIPE = `Si personne ne te répond ici, écris à ${SUPPORT} avec l'email de ton paiement.`

/**
 * Le fil attend un humain : le bot ne repond pas a sa place. (22/10) Le texte
 * vit dans support-pont-pur.ts (teste sans base) : au plus une fois par
 * periode d'attente, et pas a une annulation (bot-membre.ts, repondreEnAttente).
 */
export { TEXTE_ATTENTE_HUMAIN } from './support-pont-pur'

export const TEXTE_NON_RATTACHE = `Je ne sais pas encore qui tu es côté abonnement.\n\n`
  + `Tu as payé ? Envoie-moi ici l'email de ton paiement : je t'envoie un code à 6 chiffres pour vérifier, puis je te relie à ton abonnement.\n\n`
  + `Pas encore abonné ? ${texteAbonnement()}`

export const TEXTE_PANNE = PANNE
