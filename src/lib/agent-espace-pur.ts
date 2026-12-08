// (08/12/2026, go de Brice) LE BROUILLON DE POST DE L'AGENT BRIDE (espace animateur).
// Partie PURE : aucune base, aucun reseau, aucun alias d'import, pour etre verifiee par
// scripts/verifier-agent-espace.mjs.
//
// Adrien (niveau animateur, cockpit_niveaux) demande a Agent AOK « ecris-moi un post Mindset sur X ».
// L'outil rediger_post passe par le MEME generateur que l'ecran Generation du Cockpit
// (genererPost, src/lib/generation.ts), avec ces bornes :
//   - la personne qui ecrit est TOUJOURS Adrien : le modele ne la choisit pas (pas de champ
//     personne dans le schema), et demandeRedactionEspace l'ecrase quoi qu'il envoie ;
//   - jamais en apercu « voir comme » : une generation payante au nom d'un autre ne part pas ;
//   - un brouillon par question, seulement s'il reste le temps de l'ecrire puis de le recopier,
//     et MAX_REDACTIONS_PAR_JOUR sur 24 h glissantes (agent-espace-redaction.ts).
// Rien n'est publie, envoye ni programme : le texte revient dans la conversation, et la generation
// est rangee dans cockpit_generations (cree_par = le compte), donc dans ses brouillons du Cockpit.

export const OUTIL_REDIGER_POST = 'rediger_post'

/** Le canal par defaut : un post Mindset du Live Club (Brice, 08/12). */
export const CANAL_DEFAUT_REDACTION = 'Live club / Mindset'

/** La seule voix de ce mode : la fiche de style d'Adrien. */
export const PERSONNE_REDACTION = 'adrien'

/** Recopie de OBJECTIFS (generation-pur.ts, qui importe par alias et ne se charge pas hors Next). */
export const OBJECTIFS_REDACTION = [
  'enseigner', 'creer_du_lien', 'rassurer', 'convertir', 'retenir', 'acquerir', 'recadrer', 'celebrer', 'animer',
] as const

/** Brouillons par question, au plus (un brouillon prend 25 a 50 s). */
export const MAX_REDACTIONS_PAR_QUESTION = 1
/** Brouillons sur 24 h glissantes pour un compte, depuis l'agent (Telegram et fenetre du Cockpit). */
export const MAX_REDACTIONS_PAR_JOUR = 10
/** Ce qu'un brouillon peut prendre, et ce qu'il faut garder ensuite pour le recopier (memes valeurs que l'agent complet). */
export const DUREE_REDACTION_MS = 50_000
export const MARGE_RECOPIE_MS = 30_000

export const TEXTE_REDACTION_APERCU =
  "Rédiger un brouillon n'est pas disponible dans l'aperçu « voir comme » : il s'écrirait au nom d'un autre. Dis-le en une phrase."
export const TEXTE_REDACTION_INDISPONIBLE = "Rédiger un brouillon n'est pas disponible ici. Dis-le en une phrase."
export const TEXTE_REDACTION_UNE_PAR_QUESTION =
  'Un brouillon par message. Rends celui qui est fait, puis dis en une ligne de redemander le suivant dans un nouveau message.'
export const TEXTE_REDACTION_PLUS_LE_TEMPS =
  'Pas lancé : plus assez de temps dans ce message pour écrire un brouillon. Dis en une ligne de redemander le post dans un nouveau message.'
export const TEXTE_REDACTION_PLAFOND =
  `Plafond atteint : ${MAX_REDACTIONS_PAR_JOUR} brouillons sur les dernières 24 heures depuis l'agent. Dis qu'il peut continuer depuis l'onglet Création du Cockpit, ou réessayer demain.`

export const OUTIL_REDIGER_POST_DEF = {
  name: OUTIL_REDIGER_POST,
  description:
    "Écrit un BROUILLON de post dans la voix de l'animateur qui te parle (la fiche de style d'Adrien), avec le générateur de l'onglet Création du Cockpit. Par défaut un post « Live club / Mindset ». Rien n'est publié, envoyé ni programmé : le brouillon revient ici, il le copie-colle lui-même, et il est rangé dans ses brouillons du Cockpit. Un brouillon par message.",
  input_schema: {
    type: 'object' as const,
    properties: {
      sujet: { type: 'string', description: "Le sujet ou l'idée du post, avec ses mots à lui." },
      canal: {
        type: 'string',
        description: "Le canal cible tel qu'il est nommé dans la base : « Live club / Mindset » (défaut), « Live club / Explication charts. », « Skool (communauté) », « Newsletter (Kit) », ou un réseau social en clair. Vide = Live club / Mindset.",
      },
      objectif: { type: 'string', enum: [...OBJECTIFS_REDACTION], description: 'Vide = enseigner.' },
      consigne: { type: 'string', description: 'Une précision de forme ou de ton (longueur, angle, à éviter), facultative.' },
    },
    required: ['sujet'],
  },
}

const texte = (x: unknown, max: number): string | null => {
  if (typeof x !== 'string') return null
  const t = x.trim().slice(0, max)
  return t || null
}

/**
 * La demande brute passee a lireDemandeGeneration. La personne est FORCEE a Adrien : un champ
 * personne envoye par le modele est ignore. La consigne (sans brouillon parent, la generation
 * n'accepte de consigne que pour une retouche) rejoint l'idee. Ni image, ni parent, ni image_de.
 */
export function demandeRedactionEspace(entree: unknown): Record<string, unknown> {
  const e = (entree && typeof entree === 'object' ? entree : {}) as Record<string, unknown>
  const sujet = texte(e.sujet, 4000) ?? texte(e.idee, 4000)
  const consigne = texte(e.consigne, 1500)
  const canal = texte(e.canal, 120) ?? CANAL_DEFAUT_REDACTION
  const objectif = typeof e.objectif === 'string' && (OBJECTIFS_REDACTION as readonly string[]).includes(e.objectif.trim())
    ? e.objectif.trim()
    : 'enseigner'
  return {
    personne: PERSONNE_REDACTION,
    canal,
    objectif,
    sens: 'idee',
    idee: sujet ? (consigne ? `${sujet}\n\nConsigne de l'auteur : ${consigne}` : sujet) : null,
    reponses: { sujet: sujet ? sujet.slice(0, 400) : null },
  }
}

/**
 * Le refus de rediger_post AVANT toute generation, ou null si elle peut partir.
 * Ordre : apercu (jamais au nom d'un autre), outil non branche, un par question, le temps.
 */
export function refusRedaction(o: { apercu: string | null; branche: boolean; dejaLancees: number; restantMs: number }): string | null {
  if (o.apercu) return TEXTE_REDACTION_APERCU
  if (!o.branche) return TEXTE_REDACTION_INDISPONIBLE
  if (o.dejaLancees >= MAX_REDACTIONS_PAR_QUESTION) return TEXTE_REDACTION_UNE_PAR_QUESTION
  if (o.restantMs < DUREE_REDACTION_MS + MARGE_RECOPIE_MS) return TEXTE_REDACTION_PLUS_LE_TEMPS
  return null
}
