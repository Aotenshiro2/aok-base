// Textes fixes du bot des membres du Live Club, poses par le SERVEUR et jamais
// laisses au choix du modele (textes valides par Brice, 05/12/2026) :
// - la premiere ligne de l'accueil donne son nom, « Bubble » (08/12), sans
//   annoncer une IA (Brice, 05/12 : « on n'annonce pas qu'il est une IA pour
//   l'instant, tant qu'on ne l'a pas upgrade reellement ». La relecture de
//   l'Avocat recommandait l'annonce ; elle est reportee a l'evolution du bot
//   en assistant, en connaissance de cause. La variante est gardee prete :
//   ligneIdentiteAccueilIA) ;
// - l'accueil dit combien de temps les messages sont gardes (RGPD), avec le
//   lien de la politique de confidentialite du site ;
// - l'avertissement sur le risque, en fin de reponse quand le message du
//   membre touche au trading reel, au plus une fois tous les 30 jours par
//   membre. Pas de colonne dediee : la memoire est la conversation deja
//   gardee (fil Support du cockpit, complet et date, et historique court de
//   cockpit_liveclub_conversations).
// Fonctions PURES, aucune base : scripts/verifier-mentions-bot.mjs.

import { NOM_BOT_CIEL_DANS_UNE_PHRASE } from '../reprise/config'

/** Premiere ligne de l'accueil prive (/start), seule sur sa ligne. */
export function ligneIdentiteAccueil(prenom?: string): string {
  return `Salut${prenom ? ` ${prenom.slice(0, 40)}` : ''} ! Je suis ${NOM_BOT_CIEL_DANS_UNE_PHRASE}.`
}

/**
 * (07/12/2026, decision B5 de Brice) L'annonce de l'IA, ton leger, des que
 * l'agent des eleves est allume (AGENT_ELEVES_ACTIF=1) : premiere ligne de
 * l'accueil prive, et premier message du bot a un membre rattache (avant les
 * regles a accepter). Eteint : l'accueil d'avant (ligneIdentiteAccueil).
 * Jamais le modele exact (PHRASE_ACCUEIL_DONNEES dit « un modele d'Anthropic »).
 * (08/12/2026, Brice) Elle s'ouvre par « Moi c'est Bubble, l'IA d'AOKnowledge ».
 * La marque ne change pas : les annonces deja envoyees restent reconnues.
 */
export const ANNONCE_IA = "Moi c'est Bubble, l'IA d'AOKnowledge. Si tu ne le savais pas déjà, je suis une IA conversationnelle : "
  + 'tu peux me parler normalement, je ne suis pas un menu de réponses toutes faites.'

/** Le bout de l'annonce qui la reconnait dans le fil (avec ou sans prenom). */
export const MARQUE_ANNONCE_IA = 'je suis une IA conversationnelle'

/**
 * L'annonce a-t-elle deja ete dite a ce membre ? Les messages du fil Support
 * (le bot y trace ses messages, accueil du /start compris). Pur.
 */
export function annonceDejaFaite(messages: readonly unknown[]): boolean {
  return messages.some(m => {
    const c = (m as { content?: unknown } | null)?.content
    return typeof c === 'string' && c.includes(MARQUE_ANNONCE_IA)
  })
}

/** (07/12, Brice) Ce que le bot fait d'un graphique, dans l'accueil : il le regarde avec l'eleve, sans analyser a sa place. */
export const PHRASE_GRAPHIQUE = "je regarde ton graphique avec toi, sans faire l'analyse à ta place."

/** Delai pendant lequel la question qui suit une image revoit cette image. */
export const MS_IMAGE_SUIVANTE = 30 * 60_000

type PieceFil = { file_id: string; type: string; mime: string | null; taille: number | null }

/**
 * (07/12) L'image que la question du membre doit revoir : celle de son message
 * JUSTE AVANT (le dernier message du membre au fil est la question elle-meme,
 * deja tracee ; s'il porte deja une image, c'est elle), envoyee depuis moins
 * de MS_IMAGE_SUIVANTE. Une seule question de suite : apres, le message
 * d'avant est un texte. Pur.
 */
export function imageDuMessagePrecedent(messages: readonly unknown[], maintenant: Date, maxMs: number = MS_IMAGE_SUIVANTE): PieceFil | null {
  const membre = messages.filter(m => (m as { role?: unknown } | null)?.role === 'membre') as {
    content?: unknown; at?: unknown; piece?: Partial<PieceFil> | null
  }[]
  let i = membre.length - 1
  const estImageFil = (p: Partial<PieceFil> | null | undefined): p is PieceFil =>
    !!p && typeof p.file_id === 'string' && (p.type === 'photo' || /^image\/(jpeg|png|webp)$/.test(String(p.mime ?? '')))
  if (i >= 0 && !estImageFil(membre[i].piece)) i--
  if (i < 0) return null
  const m = membre[i]
  if (!estImageFil(m.piece)) return null
  const at = typeof m.at === 'string' ? Date.parse(m.at) : NaN
  if (!Number.isFinite(at) || maintenant.getTime() - at > maxMs || at > maintenant.getTime() + 60_000) return null
  return { file_id: m.piece.file_id, type: m.piece.type, mime: m.piece.mime ?? null, taille: m.piece.taille ?? null }
}

/** L'annonce de l'IA avec le prenom (« Salut Nelly ! Moi c'est Bubble... »), seule sur sa ligne. */
export function ligneAnnonceIA(prenom?: string): string {
  const p = prenom?.replace(/\s+/g, ' ').trim().slice(0, 40)
  return p ? `Salut ${p} ! ${ANNONCE_IA}` : ANNONCE_IA
}

/** La premiere ligne de l'accueil prive : l'annonce de l'IA si l'agent des eleves est allume, sinon celle d'avant. */
export function premiereLigneAccueil(prenom: string | undefined, agentElevesActif: boolean): string {
  return agentElevesActif ? ligneAnnonceIA(prenom) : ligneIdentiteAccueil(prenom)
}

/**
 * VARIANTE GARDEE PRETE, non branchee : la premiere ligne qui annonce une IA,
 * pour le jour ou le bot evolue en assistant (meme moment que le message
 * epingle du groupe). Pour la brancher : l'appeler dans texteAccueil
 * (bot-membre.ts) a la place de ligneIdentiteAccueil.
 */
export function ligneIdentiteAccueilIA(prenom?: string): string {
  return `Salut${prenom ? ` ${prenom.slice(0, 40)}` : ''} ! Je suis l'assistant du Live Club : une IA, pas un humain.`
}

/**
 * Derniere phrase de l'accueil prive : qui lit, combien de temps c'est garde, ou sont ses droits.
 * Brice, 06/12 : « mon cerveau est un modele d'Anthropic », ca humanise et reste fidele ;
 * la tuyauterie (modele precis, outils, prestataires, branchements) reste interne.
 */
export const PHRASE_ACCUEIL_DONNEES = "À savoir : mon cerveau est un modèle d'Anthropic, c'est lui qui lit tes messages pour te répondre, et l'équipe du Live Club peut les lire aussi pour prendre le relais si besoin. "
  + "Ils sont gardés par AOKnowledge tant que le Live Club existe, pour suivre ta demande. Tu peux demander leur effacement à tout moment à support@aoknowledge.com. "
  + 'Le détail et tes droits : aoknowledge.com/politique-de-confidentialite.'

/** L'avertissement sur le risque, mot pour mot. */
export const TEXTE_AVERTISSEMENT_RISQUE = 'Le trading comporte un risque de perte en capital : ne trade jamais une somme que tu ne peux pas perdre.'

/** Delai minimal entre deux avertissements pour un meme membre. */
export const JOURS_ENTRE_AVERTISSEMENTS = 30

/** Ce qui reconnait l'avertissement dans un message deja envoye (texte normalise). */
const CLE_AVERTISSEMENT = 'risque de perte en capital'

/** Minuscules, sans accents, apostrophes droites. */
function normaliser(texte: string): string {
  return texte.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[’`]/g, "'")
}

/**
 * Le trading reel : prendre un trade, le risque, la taille, un compte de
 * trading, un depot, un broker ou une prop firm. « Compte » seul ne suffit
 * pas : dans ce bot, c'est presque toujours le compte de l'academie ou le
 * compte Telegram.
 */
const MOTIFS_TRADING_REEL: readonly RegExp[] = [
  /\b(prendre|prends|prend|pris|prise|ouvrir|ouvre|ouvert|passer|passe|placer|place|lancer|entrer|rentrer|couper|coupe|cloturer|fermer|ferme)\s+(un|une|des|mon|ma|mes|le|la|les|ce|cette|en)?\s*(trade|position|ordre)s?\b/,
  /\b(risquer|risquez|risquee?s?)\b/,
  /\btailles?\s+(de|du|des|d')\s*(position|lot|trade|compte)/,
  /\b(lots?|lot size|levier|leverage|money management|stop ?loss|stop-loss|take profit)\b/,
  /\bcomptes?\s+(reel|reels|live|de trading|trading|broker|funded|finance|prop|challenge)\b/,
  /\b(brokers?|courtiers?|prop ?firms?)\b/,
  /\b(depot|depots|deposer|depose|deposit)\b/,
  /\b(capital|argent reel|en reel|pertes?|margin call)\b/,
]

/** Le message du membre touche-t-il au trading reel ? */
export function toucheAuTradingReel(texte: string): boolean {
  const t = normaliser(texte ?? '')
  return MOTIFS_TRADING_REEL.some(m => m.test(t))
}

/**
 * L'avertissement est-il deja parti dans les `jours` derniers jours ? Lit
 * des messages conserves ({ role, content, at }) : ceux du membre (role
 * 'user') ne comptent pas, un message sans date lisible non plus (il ne
 * bloque pas l'avertissement pour toujours).
 */
export function avertissementRecent(messages: readonly unknown[], maintenant: Date, jours = JOURS_ENTRE_AVERTISSEMENTS): boolean {
  const depuis = maintenant.getTime() - jours * 86_400_000
  return messages.some(m => {
    const x = m as { role?: unknown; content?: unknown; at?: unknown } | null
    if (!x || typeof x.content !== 'string' || x.role === 'user') return false
    if (!normaliser(x.content).includes(CLE_AVERTISSEMENT)) return false
    const at = typeof x.at === 'string' ? Date.parse(x.at) : Number.NaN
    return !Number.isNaN(at) && at >= depuis
  })
}

/**
 * La reponse a envoyer : celle de l'agent, suivie de l'avertissement sur le
 * risque si le message du membre touche au trading reel, que la reponse ne le
 * contient pas deja et qu'il n'est pas parti depuis 30 jours.
 */
export function avecAvertissementRisque(
  reponse: string,
  o: { question: string; dejaVus: readonly unknown[]; maintenant: Date },
): string {
  if (!reponse.trim()) return reponse
  if (!toucheAuTradingReel(o.question)) return reponse
  if (normaliser(reponse).includes(CLE_AVERTISSEMENT)) return reponse
  if (avertissementRecent(o.dejaVus, o.maintenant)) return reponse
  return `${reponse.trimEnd()}\n\n${TEXTE_AVERTISSEMENT_RISQUE}`
}
