// (10/12, Brice, option B) L'HUMOUR DE BUBBLE : une pointe d'humour quand le
// membre plaisante ou sort du sujet, avec au plus un GIF par jour. Module PUR
// (aucune base, aucun reseau) : le catalogue ferme des GIF, l'interrupteur, le
// garde-fou des themes sensibles et le quota du jour. Rejoue par
// scripts/verifier-bubble-humour.mjs.
//
// Interrupteur : BUBBLE_HUMOUR=1 seulement. Absente ou autre valeur : coupe,
// le prompt, les outils et l'envoi restent ceux d'avant, a l'identique.
//
// Garde-fous (non negociables) : jamais d'humour ni de GIF sur un paiement,
// une facture, une resiliation, un arret, une pause, un remboursement, une
// donnee personnelle ou un effacement, ni avec un membre en difficulte (perte,
// compte perdu, stress, colere, plainte), ni dans une reponse qui appelle un
// outil proposer_* ou demander_un_humain. Le serveur le verifie lui-meme
// (mots-cles du membre, outils appeles dans l'echange, quota), quoi que le
// modele decide. Le texte part toujours en premier, le GIF apres.
//
// Quota : au plus un GIF par membre et par jour de Paris. La memoire est
// l'historique court deja garde (cockpit_liveclub_conversations.messages) :
// le dernier message du bot porte dernierGifLe, recopie d'echange en echange
// par ajouterEchange (conversations.ts), donc rien ne se perd quand
// l'historique est coupe a 20 messages. Aucune migration.

/** Nom de l'outil de l'agent. */
export const NOM_OUTIL_GIF = 'envoyer_gif'

export const AMBIANCES_GIF = ['bravo', 'patience', 'on_y_croit', 'oups', 'cafe', 'fusee', 'rire', 'salut'] as const
export type AmbianceGif = (typeof AMBIANCES_GIF)[number]

export type GifCatalogue = { url: string; alt: string }

/**
 * Le catalogue FERME : ambiance -> GIF. Le modele ne choisit qu'une ambiance,
 * jamais une adresse.
 *
 * A VALIDER : les adresses ci-dessous sont des exemples plausibles, NON
 * verifiees. Brice choisit lui-meme les GIF (un par ambiance) avant toute mise
 * en ligne ; remplacer chaque url par le lien direct .gif ou .mp4 retenu.
 */
export const CATALOGUE_GIFS: Readonly<Record<AmbianceGif, GifCatalogue>> = {
  // A VALIDER
  bravo: { url: 'https://media.giphy.com/media/l3q2XhfQ8oCkm1Ts4/giphy.gif', alt: 'Une salle qui applaudit' },
  // A VALIDER
  patience: { url: 'https://media.giphy.com/media/tXL4FHPSnVJ0A/giphy.gif', alt: "Quelqu'un qui attend en tapotant des doigts" },
  // A VALIDER
  on_y_croit: { url: 'https://media.giphy.com/media/3o7TKF1fSIs1R19B8k/giphy.gif', alt: 'Un pouce levé, on y croit' },
  // A VALIDER
  oups: { url: 'https://media.giphy.com/media/xT9IgzoKnwFNmISR8I/giphy.gif', alt: 'Un petit oups gêné' },
  // A VALIDER
  cafe: { url: 'https://media.giphy.com/media/3oKIPnAiaMCws8nOsE/giphy.gif', alt: 'Une tasse de café fumante' },
  // A VALIDER
  fusee: { url: 'https://media.giphy.com/media/l41lUjUgLLwWrz20w/giphy.gif', alt: 'Une fusée qui décolle' },
  // A VALIDER
  rire: { url: 'https://media.giphy.com/media/10JhviFuU2gWD6/giphy.gif', alt: 'Un fou rire' },
  // A VALIDER
  salut: { url: 'https://media.giphy.com/media/ASd0Ukj0y3qMM/giphy.gif', alt: 'Un salut de la main' },
}

export function estAmbiance(x: unknown): x is AmbianceGif {
  return typeof x === 'string' && (AMBIANCES_GIF as readonly string[]).includes(x)
}

/** L'interrupteur : BUBBLE_HUMOUR=1 seulement (absente, 0 ou autre = coupe). */
export function humourActif(env: Record<string, string | undefined> = process.env): boolean {
  return env.BUBBLE_HUMOUR?.trim() === '1'
}

function normaliser(texte: string): string {
  return texte.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/['’]/g, ' ')
}

/**
 * Les themes sensibles, sur un texte normalise (minuscules, sans accents).
 * Volontairement large : un faux positif coute un GIF, un faux negatif une
 * blague sur une facture ou une perte.
 */
const THEMES_SENSIBLES: readonly RegExp[] = [
  // Argent, abonnement, arret, pause (la pause cafe ou dejeuner n'en est pas une)
  /paie|paye|payer|paiement|facture|prelev|carte bancaire|\bcb\b|\biban\b|virement|rembours|abonnement|abonne|resili|desabonn|\bannul|\barret|arreter|\bstop\b|pause(?! (cafe|dej|midi|clope))|reprise|\bprix\b|tarif|\bcode\b|promo|remise|\beuros?\b|€|\bdois\b|\bdette/,
  // Donnees personnelles, effacement
  /donnees|rgpd|effac|supprim|oubli|mon compte|mes infos|e-?mail|telephone/,
  // Difficulte : perte, compte perdu, stress, colere, plainte
  /\bperdu|\bperte|\bperds?\b|crame|liquide|margin call|challenge rate|rate mon|echou|\bechec|stress|angoiss|\bpeur\b|panique|deprim|triste|epuise|\bmarre\b|ras le bol|colere|enerve|vener|furieux|plainte|reclam|arnaque|escro|scandal|honte|\bnul\b|decu|decevant|inadmissible|inacceptable|probleme|\bbug|marche pas|fonctionne pas|urgent|avocat|suicid|en finir|mourir/,
]

/** Vrai = le texte touche un theme sensible : ni humour ni GIF. */
export function themeSensible(texte: string): boolean {
  const t = normaliser(texte ?? '')
  return THEMES_SENSIBLES.some(re => re.test(t))
}

/**
 * Les outils dont l'appel, dans l'echange, ferme la porte au GIF : toute
 * proposition (proposer_*), l'equipe, l'abonnement, les montants, et les
 * parcours sensibles (code cite, pause par depot, nos messages, lots, indicateur).
 */
const OUTILS_SENSIBLES: ReadonlySet<string> = new Set([
  'demander_un_humain', 'mon_abonnement', 'mes_montants', 'lien_avec_code_cite', 'pause_par_depot',
  'ne_plus_contacter', 'reprendre_nos_messages', 'lots_trades', 'indicateur_alex',
])

export function estOutilSensible(nom: string): boolean {
  return nom.startsWith('proposer_') || OUTILS_SENSIBLES.has(nom)
}

/** Le jour de Paris (AAAA-MM-JJ) d'une date. */
export function jourDeParis(d: Date): string {
  return new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Paris', year: 'numeric', month: '2-digit', day: '2-digit' }).format(d)
}

/** Un message garde, vu par le quota (forme de MessageConserve, avec ses champs du 10/12). */
export type MessageAvecGif = { role: string; content: string; at?: string; gif?: string; dernierGifLe?: string }

/** La date du dernier GIF envoye a ce membre (ISO), lue dans l'historique garde ; null = aucun. */
export function dernierGifLe(historique: readonly MessageAvecGif[]): string | null {
  let dernier: string | null = null
  for (const m of historique) {
    const d = typeof m.dernierGifLe === 'string' ? m.dernierGifLe : null
    if (d && !Number.isNaN(Date.parse(d)) && (!dernier || Date.parse(d) > Date.parse(dernier))) dernier = d
  }
  return dernier
}

/** Vrai = un GIF est deja parti aujourd'hui (jour de Paris) pour ce membre. */
export function gifDejaAujourdhui(historique: readonly MessageAvecGif[], maintenant: Date): boolean {
  const d = dernierGifLe(historique)
  return d !== null && jourDeParis(new Date(d)) === jourDeParis(maintenant)
}

/** Le dernier message du membre avant celui-ci (contexte du garde-fou). */
function dernierMessageMembre(historique: readonly MessageAvecGif[]): string {
  for (let i = historique.length - 1; i >= 0; i--) if (historique[i].role === 'user') return historique[i].content
  return ''
}

export const CONSIGNE_GIF_ACCEPTE = "C'est noté : le GIF partira juste après ton texte. Écris maintenant ta réponse complète au membre, comme d'habitude, sans annoncer ni décrire le GIF."

export type RaisonRefusGif = 'coupe' | 'ambiance' | 'prudence' | 'theme' | 'outil' | 'quota' | 'deja'

export type DecisionGif =
  | { ok: true; gif: { ambiance: AmbianceGif } & GifCatalogue; contenu: Record<string, unknown> }
  | { ok: false; raison: RaisonRefusGif; contenu: Record<string, unknown> }

/**
 * La decision du serveur sur un appel a envoyer_gif. Refus = le resultat dit
 * au modele de repondre sans GIF et sans en parler.
 */
export function decisionGif(o: {
  actif: boolean
  entree: unknown
  question: string
  historique: readonly MessageAvecGif[]
  /** Outils deja appeles dans cet echange (avant celui-ci). */
  outilsAppeles: readonly string[]
  /** Message du membre juge suspect (injection) : rien de plus que la reponse. */
  prudence: boolean
  /** Un GIF deja retenu dans cet echange. */
  dejaRetenu: boolean
  maintenant: Date
}): DecisionGif {
  const refus = (raison: RaisonRefusGif, pourquoi: string): DecisionGif => ({
    ok: false, raison, contenu: { refus: pourquoi, consigne: 'Pas de GIF ici : réponds sans GIF et sans en parler.' },
  })
  if (!o.actif) return { ok: false, raison: 'coupe', contenu: { erreur: 'Outil inconnu.' } }
  const ambiance = (o.entree as { ambiance?: unknown } | null)?.ambiance
  if (!estAmbiance(ambiance)) return refus('ambiance', `Ambiance inconnue : choisis parmi ${AMBIANCES_GIF.join(', ')}.`)
  if (o.prudence) return refus('prudence', 'Message à traiter avec prudence.')
  if (o.dejaRetenu) return refus('deja', 'Un seul GIF par réponse.')
  if (themeSensible(o.question) || themeSensible(dernierMessageMembre(o.historique))) {
    return refus('theme', "Sujet sensible (argent, abonnement, données, ou un membre en difficulté) : pas d'humour ici, reste sérieux.")
  }
  if (o.outilsAppeles.some(estOutilSensible)) return refus('outil', "Cette réponse touche son abonnement ou l'équipe : pas d'humour ici.")
  if (gifDejaAujourdhui(o.historique, o.maintenant)) return refus('quota', "Déjà un GIF aujourd'hui pour ce membre.")
  return { ok: true, gif: { ambiance, ...CATALOGUE_GIFS[ambiance] }, contenu: { ok: true, consigne: CONSIGNE_GIF_ACCEPTE } }
}

/**
 * Le dernier filet, sur la reponse finale : le GIF retenu part seulement si
 * aucun outil sensible n'a ete appele dans l'echange, si l'equipe n'est pas
 * prevenue et si le texte envoye ne touche pas lui-meme un theme sensible.
 */
export function gifPeutPartir(o: { texte: string; outilsAppeles: readonly string[]; veutHumain: boolean }): boolean {
  return !o.veutHumain && !o.outilsAppeles.some(estOutilSensible) && !!o.texte.trim() && !themeSensible(o.texte)
}

/**
 * La consigne d'humour, ajoutee au prompt (bloc system apres le prompt en
 * cache) quand l'interrupteur est a 1 seulement.
 */
export const CONSIGNE_HUMOUR = `L'humour (règle de Brice, 10/12). Quand le membre plaisante, te taquine, partage une bonne nouvelle (un bon trade, un objectif atteint, une victoire sur sa discipline) ou sort du sujet pour discuter, tu peux répondre avec une pointe d'humour : une punchline courte et bienveillante, jamais moqueuse envers lui, à la façon d'un bot de Discord complice. L'humour accompagne ta vraie réponse, il ne la remplace jamais : tu réponds d'abord à ce qu'il dit ou demande. Tu peux alors joindre un GIF avec ${NOM_OUTIL_GIF} (une ambiance du catalogue) : il part juste après ton texte, tu écris donc toujours ta réponse en entier, sans annoncer ni décrire le GIF. Un GIF de temps en temps, pas à chaque message ; si le serveur le refuse, tu n'insistes pas et tu n'en parles pas.
Jamais d'humour ni de GIF quand il est question d'un paiement, d'une facture, d'un prélèvement, de son abonnement, d'une pause, d'un arrêt ou d'une résiliation, d'un remboursement, de ses données ou de leur effacement ; ni avec un membre en difficulté (une perte, un compte perdu, du stress, de la colère, une plainte) ; ni dans une réponse où tu appelles un outil proposer_ ou demander_un_humain. Sur un bon trade, tu félicites sans commenter le trade, le montant ni l'argent gagné, et jamais de conseil déguisé en blague. Si le membre redevient sérieux, tu redeviens sérieux tout de suite : jamais deux réponses humoristiques d'affilée dans ce cas.`

/** L'outil de l'agent (expose seulement si l'interrupteur est a 1). Forme d'Anthropic.Tool. */
export const OUTIL_ENVOYER_GIF = {
  name: NOM_OUTIL_GIF,
  description: "Joint un GIF juste après ta réponse texte, pour accompagner une pointe d'humour (règle de l'humour). Une ambiance du catalogue seulement : bravo (une réussite, un bon trade), patience (attendre le bon setup, un live qui arrive), on_y_croit (encourager), oups (une petite maladresse sans gravité), cafe (le réveil, la pause du matin), fusee (un élan, une motivation), rire (il fait une blague), salut (bonjour, bonne soirée). Jamais sur un sujet sensible ni avec un outil proposer_ ou demander_un_humain. Le serveur peut refuser : réponds alors sans GIF.",
  input_schema: {
    type: 'object' as const,
    properties: { ambiance: { type: 'string', enum: [...AMBIANCES_GIF] } },
    required: ['ambiance'],
    additionalProperties: false,
  },
}
