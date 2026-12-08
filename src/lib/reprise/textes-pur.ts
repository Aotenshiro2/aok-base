// Les textes dits a la personne par la reprise (T1 a T7, relus par l'Avocat,
// d'accord de Brice du 07/12/2026). Textes fixes du SERVEUR, jamais laisses
// au modele. Module PUR.
//
// (08/12/2026, incident de 19 h 48) La reprise (Aoka) se presente une seule
// fois quand elle prend le relais, jamais deux fois de suite.

import { NOM_BOT_CIEL, NOM_REPRISE } from './config'

/** T1, quand la personne demande un humain. */
export const T1_HUMAIN = "Ton message reste bien transmis à l'équipe, mais je peux t'aider à régler ta demande avant qu'un humain n'arrive. Je relis toute notre conversation."
/** T2, apres deux incomprehensions (c'est la reprise qui prend la main). */
export const T2_INCOMPRIS = "Je crois que je t'ai mal compris. Je reprends tout depuis le début."
/** T3, reformulation : [besoin] rempli par la reprise. */
export const T3_REFORMULATION = 'Si je résume, tu veux [besoin]. C\'est bien ça ?'
/** T4, proposition : [solution] remplie par la reprise. */
export const T4_PROPOSITION = "Voici ce que je te propose : [solution]. Si ça ne te va pas, aucun souci : ta demande reste ouverte, l'équipe a ton message."
/** T5, geste sensible (argent, abonnement, acces, suppression). */
export const T5_GESTE = "Pour ça, il faut l'accord de l'équipe. J'ai tout préparé, un humain va regarder et te répondre."
/** T6, le bouton pour fermer : seule la personne ferme sa demande. */
export const T6_BOUTON_REGLE = "Ma demande est réglée, je n'ai plus besoin d'un humain"
/** T7 adapte (D1 = B ; Brice, 08/12) : Aoka se presente quand il prend la main, une fois par fil, comme le grand frere de Bubble. */
export const T7_PRESENTATION = `Salut, moi c'est ${NOM_REPRISE}, je me permets de prendre rapidement le relais. Je suis le grand frère de ${NOM_BOT_CIEL}, une IA d'AOKnowledge moi aussi, et je peux traiter des demandes plus avancées.`

/** Le premier message de la prise de main : la presentation (une fois par conversation) puis T1 ou T2. */
export function textePriseDeMain(declencheur: 'humain' | 'incomprehension', dejaPresentee: boolean): string {
  const corps = declencheur === 'humain' ? T1_HUMAIN : T2_INCOMPRIS
  return dejaPresentee ? corps : `${T7_PRESENTATION} ${corps}`
}

/** Les marques d'une presentation de la reprise deja dite dans le fil. */
const MARQUES_PRESENTATION = [
  T7_PRESENTATION,
  `Moi c'est ${NOM_REPRISE}`,
  `Je suis ${NOM_REPRISE}`,
].map(m => m.toLowerCase().replace(/[’`]/g, "'"))

/** Le message est-il de la personne (site : user ; Telegram : membre) ? */
function estDeLaPersonne(role: unknown): boolean {
  return role === 'user' || role === 'membre'
}

/**
 * La reprise (Aoka) s'est-elle deja presentee dans ce fil ? Seulement sa
 * propre presentation : l'annonce de Bubble ne compte pas, Aoka se presente
 * quand elle prend le relais. Jamais un message de la personne ni une ligne
 * « [système] ».
 */
export function reprisePresentee(messages: readonly unknown[]): boolean {
  return Array.isArray(messages) && messages.some(m => {
    const x = m as { role?: unknown; content?: unknown } | null
    if (!x || estDeLaPersonne(x.role) || x.role === 'system' || typeof x.content !== 'string') return false
    if (x.content.startsWith('[système]')) return false
    const c = x.content.toLowerCase().replace(/[’`]/g, "'")
    return MARQUES_PRESENTATION.some(mq => c.includes(mq))
  })
}
