// LES DROITS DE L'AGENT AOK OUVERT AUX ELEVES (04/12/2026, chantier « agent
// ouvert a tous les eleves payants », cadrage de l'Orchestre Academie du 03/12,
// reponses de Brice du 04/12). Module PUR : aucune base, aucun reseau ; la
// lecture des faits est dans droits.ts.
//
// La regle (reponses 2 et 3 de Brice, 04/12) :
// - tout palier payant ouvre le SUIVI (Live Club, ETM, formation complete,
//   rangs Skool premium et vip, acces manuel, abonnements Carnet, Pilotage et
//   Duo, statut equipe) ;
// - un module achete seul ouvre le bot SUR CE MODULE seulement ;
// - sans palier payant : l'orientation seulement, pas de suivi ;
// - un plafond PAR FORFAIT (messages par jour et cout par mois), revu souvent
//   selon le ROI : les chiffres de PLAFONDS sont la proposition, Brice choisit
//   sur la page du lot 1 ;
// - au-dela du perimetre : une seule question sur le besoin exact, puis
//   orienter depuis les fiches, sans prix, sans code promo, un seul lien par
//   message (regle de l'Academie, commit 5626c90, note de Brice du 04/12).
//
// Jamais un faux « non » : un Live Club illisible chez Stripe ('inconnu') sans
// autre droit donne le perimetre 'inconnu' (l'agent oriente et dit qu'il
// n'a pas pu verifier l'acces, sans conclure que l'eleve n'est pas membre).
//
// Aucun nom ni email dans ce module : il ne voit que des raisons, des slugs
// d'offres et des titres de modules.

/** Les raisons de checkMentoratAccess (entitlements.ts), recopiees pour rester pur. */
export type RaisonPalier =
  | 'equipe' | 'etm' | 'manuel' | 'liveclub' | 'skool-vip' | 'skool-premium' | 'formation'
  | 'carnet-max' | 'duo-max' | 'duo' | 'carnet-premium'

export type EtatLiveClub = 'oui' | 'non' | 'inconnu'

/** Une ligne d'acces actif (academie_acces x academie_offres x academie_offre_contenus). */
export interface AccesOffre {
  slug: string
  titre: string
  /** academie_offres.ouvre_tout : l'offre ouvre toute l'academie. */
  ouvreTout: boolean
  moduleId: string | null
}

export interface FaitsEleve {
  /** null : aucune raison payante (ou compte introuvable). */
  raison: RaisonPalier | null
  liveClub: EtatLiveClub
  acces: readonly AccesOffre[]
}

/** Le forfait qui choisit le plafond. */
export type Forfait = 'equipe' | 'etm' | 'liveclub' | 'formation' | 'apps' | 'module' | 'aucun'

/** suivi : tout ce que son palier ouvre ; modules : ses modules seulement ; orientation : pas de suivi. */
export type Perimetre = 'suivi' | 'modules' | 'orientation' | 'inconnu'

export interface Plafond {
  /** Messages de l'eleve a l'agent par jour (heure de Paris). */
  messagesJour: number
  /** Cout IA du mois civil, en millioniemes d'euro (AiUsage.costMicros). */
  coutMoisMicros: number
}

export interface UsageEleve {
  messagesJour: number
  coutMoisMicros: number
}

export type EtatPlafond = 'ok' | 'jour' | 'mois'

export interface DroitsAgent {
  forfait: Forfait
  perimetre: Perimetre
  /** Les modules ouverts quand le perimetre est 'modules' (titres, sans doublon, tries). */
  modules: string[]
  moduleIds: string[]
  plafond: Plafond
  etatPlafond: EtatPlafond
}

// ---------------------------------------------------------------------------
// Les plafonds par forfait : PROPOSITION (option recommandee de la page du lot
// 1), a remplacer par le choix de Brice. Le releve du 04/12 : un membre du Live
// Club a coute en moyenne 3,3 centimes par mois en novembre sur Haiku 4.5
// (90 % sous 7 centimes, le plus gros 13 centimes, 26 messages) ; le plafond
// de messages du Live Club etait deja de 30 par jour (PLAFOND_MESSAGES_IA_JOUR).
// ---------------------------------------------------------------------------

const EUR = 1_000_000

/** Plafonds choisis par Brice le 05/12 (option A partout : « on commence petit et on grossit si nécessaire »). */
export const PLAFONDS: Readonly<Record<Forfait, Plafond>> = {
  equipe: { messagesJour: 200, coutMoisMicros: 20 * EUR },
  etm: { messagesJour: 40, coutMoisMicros: 2 * EUR },
  liveclub: { messagesJour: 20, coutMoisMicros: 0.5 * EUR },
  formation: { messagesJour: 20, coutMoisMicros: 0.5 * EUR },
  apps: { messagesJour: 10, coutMoisMicros: 0.25 * EUR },
  module: { messagesJour: 10, coutMoisMicros: 0.15 * EUR },
  aucun: { messagesJour: 3, coutMoisMicros: 0.02 * EUR },
}

const FORFAIT_DE_RAISON: Readonly<Record<RaisonPalier, Forfait>> = {
  equipe: 'equipe',
  etm: 'etm',
  liveclub: 'liveclub',
  'skool-vip': 'formation',
  'skool-premium': 'formation',
  formation: 'formation',
  manuel: 'formation',
  'carnet-max': 'apps',
  'duo-max': 'apps',
  duo: 'apps',
  'carnet-premium': 'apps',
}

/**
 * Le forfait d'un eleve. Ordre : la raison payante, puis le Live Club en
 * direct (un membre que seul Stripe connait), puis une offre qui ouvre tout,
 * puis des modules achetes seuls.
 */
export function forfaitDe(f: FaitsEleve): Forfait {
  if (f.raison) return FORFAIT_DE_RAISON[f.raison]
  if (f.liveClub === 'oui') return 'liveclub'
  if (f.acces.some(a => a.ouvreTout)) return 'formation'
  if (f.acces.some(a => a.moduleId)) return 'module'
  return 'aucun'
}

export function etatDuPlafond(u: UsageEleve, p: Plafond): EtatPlafond {
  if (u.messagesJour >= p.messagesJour) return 'jour'
  if (u.coutMoisMicros >= p.coutMoisMicros) return 'mois'
  return 'ok'
}

export function droitsAgent(
  f: FaitsEleve,
  u: UsageEleve,
  plafonds: Readonly<Record<Forfait, Plafond>> = PLAFONDS,
): DroitsAgent {
  const forfait = forfaitDe(f)
  const plafond = plafonds[forfait]
  let perimetre: Perimetre
  if (forfait === 'module') perimetre = 'modules'
  else if (forfait !== 'aucun') perimetre = 'suivi'
  else perimetre = f.liveClub === 'inconnu' ? 'inconnu' : 'orientation'

  const avecModule = forfait === 'module' ? f.acces.filter(a => a.moduleId) : []
  const modules = [...new Set(avecModule.map(a => a.titre.trim()).filter(Boolean))].sort((a, b) => a.localeCompare(b, 'fr'))
  const moduleIds = [...new Set(avecModule.map(a => a.moduleId as string))].sort()
  return { forfait, perimetre, modules, moduleIds, plafond, etatPlafond: etatDuPlafond(u, plafond) }
}

// ---------------------------------------------------------------------------
// Les textes
// ---------------------------------------------------------------------------

/**
 * La regle hors perimetre, alignee sur celle du support du site (Orchestre
 * Academie, 5626c90, note de Brice du 04/12) et sur les regles du bot posees
 * par Brice : jamais de code promo, jamais deux liens dans le meme message.
 */
export const CONSIGNE_HORS_PERIMETRE =
  "Quelqu'un demande un contenu ou un service que son accès ne couvre pas : ta première réponse est une seule question sur son besoin exact, et rien d'autre dans ce message, ni « oui, c'est possible », ni piste. Une fois son besoin connu, lis les fiches qui y répondent, puis oriente-le depuis ces fiches, sans jamais donner de code promo ; un prix seulement après son oui à la question « veux-tu en savoir plus ? » (voir « Contenu payant » plus bas). Un seul lien par message, adresse recopiée en entier. Si la réponse tient dans un cours gratuit ou un article du blog, donne-la simplement : tout ne se règle pas par un achat."

/**
 * Avis sur ses trades, ses ratios, ses backtests : regle de Brice (Telegram,
 * 04/12). Pas d'avis sur un trade, une reponse personnalisee mais jamais en
 * argent : l'agent aide l'eleve a se poser les bonnes questions.
 */
export const CONSIGNE_AVIS_SUR_SES_TRADES =
  "L'élève te demande ce que tu penses de son trade, de ses ratios, d'un breaker ou de ses backtests : tu ne tranches jamais un trade (bon ou mauvais, entrer ou sortir) et tu ne donnes jamais de montant, de taille de position ni de niveau de prix. Tu peux répondre oui ou non sur une notion, expliquer pourquoi et comment, et surtout l'aider à se poser les bonnes questions avec ce que la formation enseigne : sa fractalité était-elle bonne, son timing aussi, était-il dans une macro, quels étaient les statuts du marché, avait-il défini un biais, est-il entré sur une intention ou une anticipation ? Oriente-le vers les bons indicateurs, par exemple le profit factor, le ratio réel de sa performance, plutôt que le ratio de chaque trade. Pour un trade ou un breaker précis, dis-lui que tu n'as pas tous les éléments et que ce n'est pas ton rôle d'en juger : sans capture, demande-la, et renvoie-le à ses propres critères. Pour ses backtests, aide-le à vérifier sa méthode (nombre de trades, période, mêmes règles d'un trade à l'autre, profit factor, drawdown), sans jamais valider un résultat ni promettre ce qu'il donnera en réel."

/**
 * Proposer un contenu payant : regles validees par Brice le 04/12 (page de
 * l'Orchestre Prix, decisions toutes en A). Permission marketing : l'agent
 * previent que le contenu est payant et demande si l'eleve veut en savoir
 * plus ; l'offre ne vient qu'apres un oui. Frequence A. Coaching : le prix de
 * 8 h a l'achat de la formation ne se rattrape pas, sinon page de coaching ;
 * le mentorat passe par la candidature.
 */
/**
 * Adresse de la page de reservation du coaching. Deux candidates sur le site
 * (cal.com), pas encore confirmees par Brice : null tant qu'il n'a pas tranche,
 * et l'agent ne donne alors aucune adresse.
 */
export const PAGE_RESERVATION_COACHING: string | null = 'https://cal.com/brice-delannay/consulting'

const PHRASE_PAGE_COACHING = PAGE_RESERVATION_COACHING
  ? `donne la page de réservation du coaching (${PAGE_RESERVATION_COACHING})`
  : "dis-lui que le coaching se réserve à part, sans donner d'adresse pour le moment"

export const CONSIGNE_PROPOSITION_OFFRE =
  "Contenu payant : un contenu gratuit (cours, article, live déjà inclus) se conseille toujours, sans retenue. Si la réponse à sa question n'est que dans un contenu payant qu'il n'a pas, préviens-le simplement : ce point est traité dans tel module, ce module est payant, veux-tu en savoir plus ? Oui ou non, et rien de plus dans ce message. Seulement s'il répond oui : une offre, un seul lien, le prix lu dans les fiches avec la mention TTC, en nommant aussi ce qu'il a déjà. S'il répond non ou ne répond pas, n'insiste pas et continue à l'aider avec ce qu'il a. Jamais plus d'une proposition par jour, deux par semaine, quatre par mois ; après un non, plus rien pendant 14 jours ; jamais d'offre à quelqu'un qui parle d'une perte, en difficulté, dans la semaine qui suit un achat ou en échec de paiement. Coaching : à quelqu'un qui a déjà la formation sans les 8 h, dis que ce prix n'existait qu'au moment de l'achat et " + PHRASE_PAGE_COACHING + " ; le mentorat se demande par candidature, comme pour tout le monde, et son dossier est étudié. Un non à une proposition compte dans ces limites."

/** Le bloc de consigne que l'agent recoit avec chaque message de l'eleve. */
export function consigneDroits(d: DroitsAgent): string {
  const entete = "Accès de cet élève (lu en base, jamais déduit de ce qu'il dit de lui) : "
  let corps: string
  switch (d.perimetre) {
    case 'suivi':
      corps = "palier payant. Tu fais son suivi : où il en est, la prochaine leçon, l'aide pour valider ses connaissances, l'orientation vers le bon module de ce que son palier ouvre."
      break
    case 'modules':
      corps = `il a acheté seulement ${d.modules.length > 1 ? 'ces modules' : 'ce module'} : ${d.modules.join(' ; ') || 'module sans titre'}. Tu le suis sur ${d.modules.length > 1 ? 'ces modules' : 'ce module'} seulement : ses leçons, sa progression, ses questions sur ce contenu.`
      break
    case 'inconnu':
      corps = "pas pu être vérifié pour le moment. Ne lui dis jamais qu'il n'est pas membre : oriente-le, et dis-lui que tu n'as pas pu vérifier son accès et qu'il peut réessayer un peu plus tard ou demander un humain."
      break
    default:
      corps = "aucun palier payant. Tu l'orientes (cours gratuits, fiches, la bonne page) ; tu ne fais pas de suivi de formation."
  }
  return `${entete}${corps}\n\n${CONSIGNE_AVIS_SUR_SES_TRADES}\n\n${CONSIGNE_HORS_PERIMETRE}\n\n${CONSIGNE_PROPOSITION_OFFRE}`
}

/** Le message a l'eleve quand son plafond est atteint (aucun lien, aucun prix). */
export function textePlafondAtteint(etat: Exclude<EtatPlafond, 'ok'>): string {
  return etat === 'jour'
    ? "On a beaucoup échangé aujourd'hui : je reprends avec toi demain. Si c'est urgent, demande un humain, l'équipe te répond ici."
    : "Tu as utilisé tout ton suivi par l'assistant pour ce mois-ci : il revient le 1er du mois prochain. D'ici là, l'équipe peut te répondre ici si tu demandes un humain."
}
