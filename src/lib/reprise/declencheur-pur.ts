// La reprise, lot 1 : le compteur d'incomprehensions et le declencheur
// (chantier « la reprise par Aoka », 07/12/2026). Module PUR.
//
// Deux declencheurs (deja tranches) :
// - la personne demande un humain (bouton, outil demander_un_humain, ou ses mots) ;
// - deux reponses de suite ou le bot de premier niveau ne comprend pas (T2).
//
// Une incomprehension se lit de deux facons, sans colonne ni migration :
// - le bot ciel le dit lui-meme : consigne (interrupteur allume seulement) de
//   commencer sa reponse par MARQUEUR_INCOMPRIS ; le serveur retire le
//   marqueur avant l'envoi et garde `incompris: true` sur le message du fil ;
// - la personne le dit juste apres la reponse (« c'est pas ma question »,
//   « tu comprends rien ») : la reponse d'avant compte alors comme incomprise.
// Le compte se fait sur le fil Support (meme table pour le site et Telegram),
// en remontant depuis la fin ; il repart de zero a chaque reponse comprise,
// a une reponse de l'equipe, et a une prise de main de la reprise.

import { INCOMPREHENSIONS_AVANT_REPRISE } from './config'

/** Le marqueur que le bot ciel pose en tete quand il ne comprend pas (jamais montre a la personne). */
export const MARQUEUR_INCOMPRIS = '[incompris]'

/** Ajout a la consigne du bot ciel, interrupteur allume seulement. */
export const CONSIGNE_INCOMPRIS = `Quand tu ne comprends pas ce que veut la personne (message ambigu, plusieurs sens possibles, tu ne vois pas de quoi elle parle), commence ta réponse EXACTEMENT par ${MARQUEUR_INCOMPRIS} puis pose UNE question courte pour comprendre. Ce marqueur est retiré avant l'envoi, la personne ne le voit jamais. Ne le mets jamais quand tu as compris, même si tu ne peux pas l'aider ou si la réponse est « non ».`

/** Retire le marqueur (en tete, espaces tolerees) ; dit s'il y etait. Un marqueur ailleurs est retire aussi, sans compter. */
export function lireMarqueur(texte: string): { texte: string; incompris: boolean } {
  const brut = typeof texte === 'string' ? texte : ''
  if (!/\[incompris\]/i.test(brut)) return { texte: brut, incompris: false }
  const enTete = /^\s*\[incompris\]/i.test(brut)
  const propre = brut.replace(/^\s*\[incompris\]\s*/i, '').replace(/ ?\[incompris\] ?/gi, ' ')
  return { texte: propre.trim(), incompris: enTete }
}

function normaliser(t: string): string {
  return t.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[’`]/g, "'").replace(/\s+/g, ' ').trim()
}

// La personne dit que le bot n'a pas compris (texte normalise : sans accents, minuscules).
const RE_PLAINTE = [
  /\btu (ne )?(comprends|captes|piges|saisis) (rien|pas|que dalle)\b/,
  /\b(t'as|tu as|vous avez) (rien|pas|mal) (compris|capte|pige)\b/,
  /\btu m'as mal compris\b/,
  /\b(c'est|c est|ce n'est|ce n est|c'etait) pas (ca|ma question|ce que|du tout ca|la question)\b/,
  /\b(ca|cela) (n'a|n a) (rien|aucun rapport)\b/,
  /\baucun rapport\b/,
  /\b(tu reponds|tu repond|reponse) (a cote|hors sujet)\b/,
  /\bhors sujet\b/,
  /\bje (viens de|te l'ai|te l ai|t'ai deja|t ai deja) (te )?(dire|dit|ecrit|explique)\b/,
  /\brelis (mon|ma|mes)\b/,
  /\bpas compris\b.*\?/,
  /^(non|nan) (c'est|c est|ce n'est) pas (ca|ma)\b/,
]

/** La personne se plaint d'avoir ete mal comprise ? */
export function plainteIncompris(texte: string | null | undefined): boolean {
  if (typeof texte !== 'string' || !texte.trim()) return false
  const t = normaliser(texte)
  return RE_PLAINTE.some(re => re.test(t))
}

// La personne demande un humain avec ses mots (le bouton et l'outil
// demander_un_humain existent deja : ceci rattrape le texte libre).
const RE_HUMAIN = [
  /\b(parler|discuter|echanger) (a|avec) (un |une |l' ?|l )?(vrai |vraie )?(humain|etre humain|personne reelle|vraie personne|quelqu[' ]?un|membre de l[' ]?equipe|equipe|conseiller|responsable)\b/,
  /\b(un|une) (humain|vraie personne|vrai personne|personne reelle|etre humain)\b/,
  /\bquelqu[' ]?un de l[' ]?equipe\b/,
  /\bpas (a|avec) (un|une) (bot|robot|ia|machine)\b/,
  /\bje veux (l'equipe|un conseiller|un responsable)\b/,
]

/** La personne demande un humain dans son message ? */
export function demandeHumainTexte(texte: string | null | undefined): boolean {
  if (typeof texte !== 'string' || !texte.trim()) return false
  const t = normaliser(texte)
  return RE_HUMAIN.some(re => re.test(t))
}

type MessageFil = { role?: unknown; content?: unknown; incompris?: unknown; auteur?: unknown }

/** Une reponse du bot (site : assistant ; Telegram : assistant, auteur 'ia' ou 'bot'). */
function estReponseBot(m: MessageFil): boolean {
  return m.role === 'assistant' && m.auteur !== 'reprise'
}

/**
 * Le nombre d'incomprehensions de suite a la fin du fil, en comptant le
 * message qui arrive (`texteEntrant`, pas encore au fil) : une plainte de la
 * personne rend incomprise la reponse du bot juste avant elle.
 * S'arrete a la premiere reponse comprise, a un message de l'equipe (human),
 * a une reponse de la reprise et a une ligne « [système] » de prise de main.
 */
export function compterIncomprehensions(messages: readonly unknown[], texteEntrant?: string | null): number {
  const liste = Array.isArray(messages) ? (messages as MessageFil[]) : []
  let n = 0
  // Les mots de la personne qui suivent la reponse examinee.
  let suivant: string = typeof texteEntrant === 'string' ? texteEntrant : ''
  for (let i = liste.length - 1; i >= 0; i--) {
    const m = liste[i]
    if (!m || typeof m !== 'object') continue
    if (m.role === 'human' || m.auteur === 'reprise') break
    if (m.role === 'system' && typeof m.content === 'string' && m.content.includes(LIGNE_REPRISE_PREFIXE)) break
    if (m.role === 'user') {
      suivant = typeof m.content === 'string' ? `${m.content}\n${suivant}` : suivant
      continue
    }
    if (!estReponseBot(m)) continue
    // Un texte fixe du bot (menu, boutons) ne juge pas la comprehension : on le saute.
    if (m.auteur === 'bot') { suivant = ''; continue }
    const incomprise = m.incompris === true || plainteIncompris(suivant)
    if (!incomprise) break
    n++
    suivant = ''
  }
  return n
}

export type Declencheur = 'humain' | 'incomprehension'

/**
 * Avant la reponse du bot ciel : faut-il passer la main tout de suite ?
 * - la personne demande un humain (bouton, outil ou ses mots) : 'humain' ;
 * - les incomprehensions d'avant, plainte du message entrant comprise,
 *   atteignent le seuil : 'incomprehension'.
 */
export function declencheurAvant(o: { messages: readonly unknown[]; texte?: string | null; veutHumain?: boolean }): Declencheur | null {
  if (o.veutHumain === true || demandeHumainTexte(o.texte)) return 'humain'
  return compterIncomprehensions(o.messages, o.texte) >= INCOMPREHENSIONS_AVANT_REPRISE ? 'incomprehension' : null
}

/**
 * Apres la reponse du bot ciel : sa reponse est-elle la deuxieme incomprise
 * de suite ? Alors elle ne part pas, la reprise prend la main (T2).
 */
export function declencheurApres(o: { messages: readonly unknown[]; texte?: string | null; reponseIncomprise: boolean; veutHumain?: boolean }): Declencheur | null {
  if (o.veutHumain === true) return 'humain'
  if (!o.reponseIncomprise) return null
  return compterIncomprehensions(o.messages, o.texte) + 1 >= INCOMPREHENSIONS_AVANT_REPRISE ? 'incomprehension' : null
}

/** Debut commun des lignes « [système] » de prise de main (le compteur s'y arrete, les mesures les lisent). */
export const LIGNE_REPRISE_PREFIXE = 'Reprise par Aoka'
/** La ligne « [système] » ecrite au fil quand la reprise prend la main. */
export function ligneReprise(d: Declencheur): string {
  return d === 'humain'
    ? `${LIGNE_REPRISE_PREFIXE} : demande d'un humain.`
    : `${LIGNE_REPRISE_PREFIXE} : deux incompréhensions de suite.`
}
