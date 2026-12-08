// (30/11/2026, go de Brice) LE NIVEAU D'UN COMPTE SUR AGENT AOK (Telegram).
//
// Ferme par defaut :
//   - un compte de cockpit_allowlist garde le cerveau COMPLET (agent-cockpit.ts) ;
//   - un compte du niveau animateur (cockpit_niveaux) et PAS dans l'allowlist
//     parle a l'AGENT ANIMATEUR (agent-espace.ts : 7 outils dont un brouillon de post, aucun SQL, aucun
//     chiffre global, aucune action) ;
//   - tout autre compte de cockpit_telegram_comptes est refuse comme un inconnu.
// Aucune base ici : la regle seule, pour etre essayee sans reseau.

export type NiveauAgentTelegram = 'complet' | 'animateur'

/** Le niveau d'un compte d'apres ses deux appartenances. null = refuse. */
export function niveauAgentTelegram(l: { allowlist: boolean; animateur: boolean }): NiveauAgentTelegram | null {
  if (l.allowlist === true) return 'complet'
  if (l.animateur === true) return 'animateur'
  return null
}

/** Un clic sur un bouton d'Agent AOK depuis l'espace animateur : aucune action dans cet espace (sauf sa carte de reponse a un fil). */
export const TEXTE_CLIC_ANIMATEUR = 'Aucune action depuis ton espace.'

/** Ce que l'agent animateur ne traite pas (image, fichier, video) : dit en clair, jamais le silence. */
export const TEXTE_NON_TEXTE_ANIMATEUR =
  'Depuis ton espace, je lis les messages écrits et les vocaux, pas les images ni les fichiers. Écris-moi ta question ou envoie un vocal.'

/** /start ou /reset dans l'espace animateur. */
export const TEXTE_ACCUEIL_ANIMATEUR =
  'Agent AOK prêt. Demande-moi tes lives du mois, tes gains, un membre, les ventes récentes, le calendrier de l’académie, ou un brouillon de post dans ta voix (« écris-moi un post Mindset sur… »). Pour répondre à un membre après une alerte du support : « fil 1a2b3c4d : ta réponse ». /reset efface la conversation.'

/**
 * (01/12, Brice) LA REPONSE D'UN ANIMATEUR A UN FIL DU SUPPORT, depuis Agent AOK.
 * Il recoit l'alerte « un membre demande un humain » (alerterEquipeTelegram) et
 * ecrit « fil 1a2b3c4d : sa reponse ». Lu ici, sans modele : le serveur compose
 * la carte (controlerReponseMembre), son clic envoie (executerReponseMembre).
 * null = pas une reponse a un fil, le message va a l'agent animateur.
 */
export function lireReponseAuFil(texte: string): { fil: string; texte: string } | null {
  const m = /^\s*fil\s*[#-]?\s*([0-9a-f]{8})\s*:\s*([\s\S]*\S)\s*$/i.exec(texte)
  if (!m) return null
  return { fil: `fil ${m[1].toLowerCase()}`, texte: m[2].trim() }
}

/** Le seul type de carte qu'un compte animateur peut confirmer. */
export const TYPE_CARTE_ANIMATEUR = 'reponse_membre'

/** Une carte attend deja dans sa conversation : on ne la remplace jamais. */
export const TEXTE_CARTE_OCCUPEE_ANIMATEUR =
  'Une réponse attend déjà ta confirmation plus haut : envoie-la ou annule-la d’abord.'

/** Les 16 derniers messages, meme borne que la fenetre du web (agent-espace). */
export const MAX_HISTORIQUE_ANIMATEUR = 16

/**
 * L'historique stocke (cockpit_agent_conversations.messages) ramene a des
 * messages texte role/content, alternes, commencant par user. Les lignes
 * etrangeres (systeme, cartes) sont ignorees ; deux messages de suite du meme
 * role sont fusionnes.
 */
export function historiqueAnimateur(stocke: unknown, max: number = MAX_HISTORIQUE_ANIMATEUR): { role: 'user' | 'assistant'; content: string }[] {
  const lignes = Array.isArray(stocke) ? stocke : []
  const sortie: { role: 'user' | 'assistant'; content: string }[] = []
  for (const l of lignes) {
    if (!l || typeof l !== 'object') continue
    const role = (l as { role?: unknown }).role
    const content = (l as { content?: unknown }).content
    if ((role !== 'user' && role !== 'assistant') || typeof content !== 'string' || !content.trim()) continue
    const dernier = sortie[sortie.length - 1]
    if (dernier && dernier.role === role) dernier.content = `${dernier.content}\n\n${content}`
    else sortie.push({ role, content })
  }
  const bornee = sortie.slice(-max)
  while (bornee.length && bornee[0].role !== 'user') bornee.shift()
  return bornee
}
