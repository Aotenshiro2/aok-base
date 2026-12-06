// (05/12, Brice : « ameliore le bot pour que Alex puisse lui donner ce genre
// d'infos ») La REPONSE d'un relais d'accueil a ses relances, en texte libre.
// Regles pures : aucune base, aucun reseau, aucun import de valeur
// (scripts/verifier-relais-reponse.mjs les charge telles quelles).
//
// Cas du 04/12 : le relais a repondu en texte au sujet d'un membre de sa
// relance « silence ». Son fil Support attendait deja un humain pour autre
// chose : il n'a recu que la phrase d'attente fixe, rien n'a ete note, la
// relance est restee ouverte.
//
// Desormais (relais-reponse.ts, appele par le bot AVANT le parcours du texte
// libre et donc avant la phrase d'attente) :
// - le bot reconnait de quel membre parle le relais (son prenom, son nom
//   Telegram ou son @ ; a defaut, une seule relance ouverte), sinon il demande
//   lequel avec des boutons, il ne devine pas ;
// - il note l'information sur le membre (cockpit_membre_notes, rubrique
//   « relais », le relais auteur en tete du texte) ;
// - il ferme la relance (contacte, a repondu, veut arreter, paiement) ou la
//   laisse ouverte, la note datee faisant foi (ne repond pas, absent, texte
//   libre) ;
// - « veut arreter » et « paiement » sont signales a l'equipe, SANS AUCUN
//   GESTE : la parole d'un relais ne touche jamais a l'abonnement, a l'acces
//   ni au statut du membre ;
// - il repond « Noté » en redisant ce qu'il a retenu.
// Un message sans rapport avec une relance garde le parcours d'avant.

/** Une relance ENVOYEE au relais et encore ouverte (pas de « C'est fait », pas marquee traitee), quel que soit son age. */
export type RelanceOuverte = {
  episodeId: number
  membreId: string
  motif: string
  /** Nom de la fiche (cockpit_membres). */
  nom: string | null
  nomTelegram: string | null
  pseudo: string | null
  /** ISO. */
  envoyeLe: string
}

export type CategorieInfoRelais = 'contacte' | 'a_repondu' | 'ne_repond_pas' | 'veut_arreter' | 'absent' | 'paiement' | 'libre'

export type DecisionReponseRelais =
  | { type: 'sans_rapport' }
  | { type: 'noter'; relance: RelanceOuverte; categorie: CategorieInfoRelais }
  | { type: 'choisir'; relances: RelanceOuverte[]; categorie: CategorieInfoRelais }

/** Minuscules, sans accents, apostrophes droites, espaces simples. */
export function normaliserTexteRelais(s: unknown): string {
  if (typeof s !== 'string') return ''
  return s.normalize('NFD').replace(new RegExp('[\\u0300-\\u036f]', 'g'), '').toLowerCase()
    .replace(new RegExp('[\\u2018\\u2019\\u02bc`]', 'g'), "'")
    .replace(/[^a-z0-9@_']+/g, ' ')
    .replace(/\s+/g, ' ').trim()
}

// L'ordre compte : la plus precise d'abord (« je l'ai eu, il veut arreter »
// = veut arreter ; « je l'ai relance, il ne repond pas » = ne repond pas).
const MOTIFS_CATEGORIE: [Exclude<CategorieInfoRelais, 'libre'>, RegExp][] = [
  ['veut_arreter', new RegExp([
    "\\b(veut|voudrait|souhaite|compte|va|pense|prefere|aimerait|prefererait) (arreter|resilier|partir|quitter|se desabonner|annuler|stopper)\\b",
    '\\bresili', '\\bdesabonn', '\\bne (veut|souhaite) plus\\b',
    "\\barrete(r)? (son|l') ?(abonnement|live|club)",
  ].join('|'))],
  ['paiement', new RegExp([
    '\\b(paiement|payer|prelevement|impaye|facture|factures)\\b', '\\bpaye pas\\b', '\\brembours',
    '\\b(carte|cb) (bancaire )?(refusee|expiree|bloquee)\\b', '\\bprobleme de (carte|banque|cb)\\b',
  ].join('|'))],
  ['ne_repond_pas', new RegExp([
    "\\b(ne|n') ?(me |m' ?)?(repond|reponds|decroche|lit) ?(pas|toujours pas|plus|jamais)\\b",
    '\\bpas (eu )?de (reponse|retour|nouvelles)\\b', '\\b(aucune|sans) (reponse|nouvelles|retour)\\b',
    '\\binjoignable\\b', '\\bpas repondu\\b', '\\bvu sans repondre\\b',
  ].join('|'))],
  ['absent', new RegExp([
    '\\bdeplacement\\b', '\\ben voyage\\b', '\\bvacances\\b', '\\babsente?\\b', '\\bhospitalise', '\\bmalade\\b', '\\bdemenag',
    '\\bpas dispo(nible)?\\b', '\\bindisponible\\b', '\\ben conge\\b', "\\ba l'etranger\\b",
  ].join('|'))],
  ['a_repondu', new RegExp([
    "\\b(m'a|a|ont|m'ont) (bien |deja )?(repondu|dit|explique|confirme|rappele)\\b", '\\bva revenir\\b', '\\brevient\\b', '\\breviendra\\b',
    '\\bpour me dire\\b', '\\bse plai(t|sait)\\b', '\\btout va bien\\b', '\\b(il|elle) va bien\\b',
  ].join('|'))],
  ['contacte', new RegExp([
    "\\b(je|j'|on|nous) ?(l'|lui |les |leur )(ai|avais|a|avons|avions) (deja |bien )?(contacte|ecrit|appele|envoye|parle|eu|relance|telephone|laisse)",
    '\\bcontacte(e)?\\b', '\\beu au telephone\\b', '\\b(ecrit|parle|telephone) a\\b', "\\bc'est fait\\b",
  ].join('|'))],
]

/** La categorie d'une information de relais, sur le texte normalise. */
export function categorieInfoRelais(texte: unknown): CategorieInfoRelais {
  const n = normaliserTexteRelais(texte)
  for (const [c, re] of MOTIFS_CATEGORIE) if (re.test(n)) return c
  return 'libre'
}

export const LIBELLE_CATEGORIE_RELAIS: Record<CategorieInfoRelais, string> = {
  contacte: 'déjà contacté',
  a_repondu: 'a répondu ou va revenir',
  ne_repond_pas: 'ne répond pas',
  veut_arreter: 'veut arrêter',
  absent: 'en déplacement ou absent',
  paiement: 'problème de paiement',
  libre: 'info du relais',
}

/** Contacte, a repondu, veut arreter et paiement ferment la relance ; ne repond pas, absent et texte libre la laissent ouverte (la note datee le dit). */
export function fermeLaRelance(c: CategorieInfoRelais): boolean {
  return c === 'contacte' || c === 'a_repondu' || c === 'veut_arreter' || c === 'paiement'
}

/** Signale a l'equipe, sans geste. */
export function alerteEquipeRelais(c: CategorieInfoRelais): boolean {
  return c === 'veut_arreter' || c === 'paiement'
}

const MOTS_VIDES = new Set(['les', 'des', 'une', 'pour', 'avec', 'dans', 'pas', 'qui', 'que', 'est', 'sur', 'live', 'club', 'aok', 'trader', 'trading', 'membre', 'sans', 'nom'])

/** Les mots qui designent un membre : prenom, nom, nom Telegram, @pseudo (3 lettres au moins). */
export function motsDuMembre(r: Pick<RelanceOuverte, 'nom' | 'nomTelegram' | 'pseudo'>): string[] {
  const mots = new Set<string>()
  for (const v of [r.nom, r.nomTelegram]) {
    for (const m of normaliserTexteRelais(v).split(' ')) {
      const propre = m.replace(/^@/, '').replace(/'/g, '')
      if (propre.length >= 3 && !MOTS_VIDES.has(propre) && !/^\d+$/.test(propre)) mots.add(propre)
    }
  }
  const p = normaliserTexteRelais(r.pseudo).replace(/^@/, '')
  if (p.length >= 3) mots.add(p)
  return [...mots]
}

/** Combien de mots du membre le texte (normalise) contient, en mots entiers. */
function scoreNom(texteNormalise: string, r: RelanceOuverte): number {
  const mots = new Set(texteNormalise.split(' ').map(m => m.replace(/^@/, '').replace(/^[a-z]'/, '')))
  return motsDuMembre(r).filter(m => mots.has(m)).length
}

/** Le texte parle-t-il d'un tiers (il, elle, lui, « je l'ai ») ? « Il y a », « il faut » ne comptent pas. */
export function parleDUnTiers(texte: unknown): boolean {
  const n = normaliserTexteRelais(texte).replace(/\bil (y a|faut|me faut|est (possible|temps|vrai))\b/g, ' ')
  return /\b(il|elle|ils|elles|lui)\b|\bl'(ai|avais|a)\b|\bde sa part\b|\bson (abonnement|boulot|travail)\b/.test(n)
}

/** Le texte sans ses propositions interrogatives (« je fais quoi ? ») : une question n'est pas une information. */
export function partieAffirmative(texte: string): string {
  return texte.split(/(?<=[.!?,;\n])/).filter(p => !p.trim().endsWith('?')).join(' ').trim()
}

/**
 * La decision sur le texte d'un relais ACTIF. Aucune relance ouverte, une
 * question, un texte qui ne parle ni d'un membre de ses relances ni d'un
 * tiers : 'sans_rapport', le parcours d'avant (agent, phrase d'attente).
 * Un membre reconnu par son nom : 'noter' ; plusieurs a egalite, ou aucun
 * nom et plusieurs relances : 'choisir' (boutons). Un texte sans nom, qui
 * parle d'un tiers, avec une seule relance ouverte : 'noter' sur elle.
 */
export function analyserReponseRelais(texte: unknown, relances: readonly RelanceOuverte[]): DecisionReponseRelais {
  if (typeof texte !== 'string' || relances.length === 0) return { type: 'sans_rapport' }
  const affirme = partieAffirmative(texte)
  if (!affirme) return { type: 'sans_rapport' }
  const n = normaliserTexteRelais(affirme)
  const categorie = categorieInfoRelais(affirme)
  const scores = relances.map(r => ({ r, s: scoreNom(n, r) }))
  const max = Math.max(...scores.map(x => x.s))
  const nommes = max > 0 ? scores.filter(x => x.s === max).map(x => x.r) : []

  if (categorie === 'libre') {
    // Un texte libre ne vaut information que s'il nomme un membre, n'est pas
    // une question et dit quelque chose (4 mots au moins).
    if (nommes.length === 0 || texte.trim().endsWith('?') || n.split(' ').length < 4) return { type: 'sans_rapport' }
  } else if (nommes.length === 0 && !parleDUnTiers(affirme)) {
    // « Je n'ai pas recu mon paiement » : le relais parle de lui, pas d'un membre.
    return { type: 'sans_rapport' }
  }

  if (nommes.length === 1) return { type: 'noter', relance: nommes[0], categorie }
  if (nommes.length > 1) return { type: 'choisir', relances: nommes, categorie }
  if (relances.length === 1) return { type: 'noter', relance: relances[0], categorie }
  return { type: 'choisir', relances: [...relances], categorie }
}

/**
 * L'aiguillage d'un texte prive. Le fil Support en attente d'un humain n'y
 * entre pas : une reponse a une relance ne tombe jamais dans la phrase
 * d'attente (l'attente de l'autre sujet reste posee). Non-relais ou sans
 * rapport : le parcours d'avant, inchange.
 */
export function aiguillageTexteRelais(o: { estRelais: boolean; decision: DecisionReponseRelais | null; filEnAttente?: boolean }): 'reponse_relais' | 'parcours_habituel' {
  if (!o.estRelais || !o.decision || o.decision.type === 'sans_rapport') return 'parcours_habituel'
  return 'reponse_relais'
}

// ---------------------------------------------------------------------------
// Textes
// ---------------------------------------------------------------------------

const INVISIBLES = new RegExp('[\\u0000-\\u001f\\u007f-\\u009f\\u200b-\\u200f\\u2028-\\u202e\\u2060-\\u206f\\ufeff]', 'g')

function court(s: string | null | undefined, max: number): string | null {
  if (!s) return null
  const t = s.replace(INVISIBLES, ' ').replace(/\s+/g, ' ').trim()
  if (!t) return null
  return t.length > max ? `${t.slice(0, max - 3).trimEnd()}...` : t
}

/** Le prenom a redire au relais : premier mot de la fiche, sinon nom Telegram, sinon @. */
export function prenomRelance(r: Pick<RelanceOuverte, 'nom' | 'nomTelegram' | 'pseudo'>): string {
  const fiche = court(r.nom, 40)
  if (fiche) return fiche.split(' ')[0]
  return court(r.nomTelegram, 30) ?? (r.pseudo ? `@${r.pseudo}` : 'ce membre')
}

/** jj/mm/aaaa hh:mm, heure de Paris. */
export function dateParis(iso: string): string {
  const d = new Date(iso)
  if (Number.isNaN(d.getTime())) return '?'
  const p = new Intl.DateTimeFormat('fr-FR', { timeZone: 'Europe/Paris', day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit' })
    .formatToParts(d).reduce<Record<string, string>>((a, x) => ({ ...a, [x.type]: x.value }), {})
  return `${p.day}/${p.month}/${p.year} ${p.hour}:${p.minute}`
}

export const RUBRIQUE_NOTE_RELAIS = 'relais'
/** ecrit_par d'une note posee par le serveur (la colonne est non nulle, sans cle etrangere ; auth.uid() est nul hors session). L'auteur reel, le relais, est en tete du texte. */
export const ECRIT_PAR_SERVEUR = '00000000-0000-0000-0000-000000000000'
export const MAX_TEXTE_NOTE_RELAIS = 1500

/**
 * Le texte de la note sur le membre. Deterministe (date du MESSAGE, pas de
 * l'ecriture) : le meme message donne la meme note, ce qui rend
 * l'enregistrement idempotent (double clic, rejeu, rattrapage).
 */
export function texteNoteRelais(o: { nomRelais: string; quand: string; relance: Pick<RelanceOuverte, 'motif' | 'envoyeLe'>; categorie: CategorieInfoRelais; texte: string }): string {
  const relais = court(o.nomRelais, 40) ?? 'relais'
  const message = (court(o.texte, MAX_TEXTE_NOTE_RELAIS) ?? '').trim()
  return `Relais ${relais}, ${dateParis(o.quand)} (relance ${o.relance.motif} du ${dateParis(o.relance.envoyeLe).slice(0, 10)}) : `
    + `${LIBELLE_CATEGORIE_RELAIS[o.categorie]}. « ${message} »`
}

/** La note de fermeture dans cockpit_actions_traitees (meme table que « C'est fait »). */
export function noteFermetureRelais(nomRelais: string, c: CategorieInfoRelais): string {
  return `Relais ${court(nomRelais, 40) ?? 'relais'} (message) : ${LIBELLE_CATEGORIE_RELAIS[c]}`
}

const RETENU: Record<CategorieInfoRelais, string> = {
  contacte: 'tu as déjà pris contact',
  a_repondu: 'tu as eu de ses nouvelles',
  ne_repond_pas: 'pas de réponse pour le moment',
  veut_arreter: "il ou elle pense à arrêter",
  absent: 'absent ou en déplacement pour le moment',
  paiement: 'un souci de paiement',
  libre: "j'ai gardé ton message sur sa fiche",
}

/** La reponse au relais : « Noté pour X : ce qui est retenu. » puis ce que devient la relance. */
export function texteReponseNote(o: { prenom: string; categorie: CategorieInfoRelais; fermee: boolean; dejaNote?: boolean }): string {
  const debut = o.dejaNote ? `C'est déjà noté pour ${o.prenom}` : `Noté pour ${o.prenom}`
  const suite = o.fermee
    ? 'Je retire sa relance de ta liste.'
    : "Je laisse sa relance ouverte : appuie sur « C'est fait » quand c'est fait."
  const equipe = alerteEquipeRelais(o.categorie) ? " L'équipe est prévenue, elle s'en occupe." : ''
  return `${debut} : ${RETENU[o.categorie]}. ${suite}${equipe}`
}

export const TEXTE_REPONSE_RELAIS_PANNE = "Souci technique, rien n'a été noté. Réessaie dans un moment."
export const TEXTE_CHOIX_AUCUN = "OK, je n'ai rien noté."
export const TEXTE_CHOIX_PERIME = 'Ce choix ne marche plus.'

const DEBUT_CITATION = '« '
const FIN_CITATION = ' »'

/** La question quand le membre n'est pas clair. Le texte du relais y est cite : le clic le relit la (aucun etat a garder). */
export function texteChoixRelance(texte: string): string {
  const cite = (court(texte, MAX_TEXTE_NOTE_RELAIS) ?? '').trim()
  return `Tu parles de qui ?\n\n${DEBUT_CITATION}${cite}${FIN_CITATION}\n\nChoisis ci-dessous, je note ensuite.`
}

/** Le texte du relais relu dans la question (message du bouton), ou null. */
export function texteDuChoix(messageTexte: unknown): string | null {
  if (typeof messageTexte !== 'string') return null
  const a = messageTexte.indexOf(DEBUT_CITATION)
  const b = messageTexte.lastIndexOf(FIN_CITATION)
  if (a < 0 || b <= a) return null
  const t = messageTexte.slice(a + DEBUT_CITATION.length, b).trim()
  return t || null
}

export const PREFIXE_BOUTON_REPONSE_RELAIS = 'rr:'
export const estBoutonReponseRelais = (data: string) => data.startsWith(PREFIXE_BOUTON_REPONSE_RELAIS)
export const dataBoutonReponseRelais = (episodeId: number) => `${PREFIXE_BOUTON_REPONSE_RELAIS}${Math.trunc(episodeId)}`

/** L'episode choisi (0 = « Aucun »), ou null si la donnee est invalide. */
export function lireBoutonReponseRelais(data: string): number | null {
  const m = /^rr:(\d{1,15})$/.exec(data)
  if (!m) return null
  const n = Number(m[1])
  return Number.isSafeInteger(n) && n >= 0 ? n : null
}

/** Un bouton par relance (« Maxime D. (relance du 04/12) »), puis « Aucun ». 8 au plus. */
export function clavierChoixRelance(relances: readonly RelanceOuverte[]): { texte: string; data: string }[][] {
  return [
    ...relances.slice(0, 8).map(r => [{
      texte: `${court(r.nom, 24) ?? court(r.nomTelegram, 24) ?? (r.pseudo ? `@${r.pseudo}` : 'Membre')} (relance du ${dateParis(r.envoyeLe).slice(0, 5)})`,
      data: dataBoutonReponseRelais(r.episodeId),
    }]),
    [{ texte: 'Aucun', data: dataBoutonReponseRelais(0) }],
  ]
}

/** L'alerte a l'equipe (veut arreter, paiement) : une info, aucun geste fait. */
export function texteAlerteRelais(o: { nomRelais: string; nomMembre: string; categorie: CategorieInfoRelais; texte: string }): string {
  return `Relais ${court(o.nomRelais, 40) ?? 'relais'} sur ${court(o.nomMembre, 60) ?? 'un membre'} : ${LIBELLE_CATEGORIE_RELAIS[o.categorie]}.\n`
    + `« ${court(o.texte, 600) ?? ''} »\n`
    + "Noté sur sa fiche (rubrique relais). Aucun geste fait : à vous de voir."
}

// ---------------------------------------------------------------------------
// L'historique de l'agent (meme chemin que afd9fc6, echangeDuBouton)
// ---------------------------------------------------------------------------

/** Le texte d'un message HTML Telegram, lisible par l'agent. */
export function texteSansHtml(html: string): string {
  return html.replace(/<[^>]*>/g, '')
    .replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&amp;/g, '&')
}

/** L'echange garde a l'historique quand une liste de relances part au relais. */
export function echangeRelanceEnvoyee(html: string): { question: string; reponse: string } {
  return { question: '[envoi du bot : relances du jour]', reponse: texteSansHtml(html) }
}

/** Le libelle du bouton appuye dans un clavier recu, ou null. */
export function libelleBoutonClique(clavier: unknown, data: string): string | null {
  const lignes = (clavier as { inline_keyboard?: unknown } | null | undefined)?.inline_keyboard
  if (!Array.isArray(lignes)) return null
  for (const ligne of lignes) {
    if (!Array.isArray(ligne)) continue
    for (const b of ligne as { text?: unknown; callback_data?: unknown }[]) {
      if (b?.callback_data === data && typeof b.text === 'string') return b.text
    }
  }
  return null
}

/** L'echange garde a l'historique apres un « C'est fait » du relais. */
export function echangeClicFait(libelle: string | null, reponse: string): { question: string; reponse: string } {
  return { question: `[bouton] ${libelle ?? "C'est fait"}`, reponse }
}
