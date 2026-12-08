// Les textes dits a la personne par la reprise (T1 a T7, relus par l'Avocat,
// d'accord de Brice du 07/12/2026). Textes fixes du SERVEUR, jamais laisses
// au modele. Module PUR.
//
// (08/12/2026, incident de 19 h 48) Un seul nom cote membre : la reprise parle
// sous le nom du bot (NOM_REPRISE = NOM_BOT_CIEL), et une seule presentation de
// l'IA par conversation, que ce soit celle du bot (ANNONCE_IA) ou la sienne.

import { NOM_REPRISE, NOM_REPRISE_INTERNE } from './config'
import { MARQUE_ANNONCE_IA } from '../liveclub/mentions-pur'

/** T1, quand la personne demande un humain. */
export const T1_HUMAIN = "C'est noté, l'équipe est prévenue et un humain lira ton message. En attendant, je relis toute notre conversation pour voir si je peux déjà t'aider."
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
/** T7 adapte : la presentation de l'IA, sous le nom du bot, une fois par conversation. */
export const T7_PRESENTATION = `Moi c'est ${NOM_REPRISE}, l'IA d'AOKnowledge.`

/** Le premier message de la prise de main : la presentation (une fois par conversation) puis T1 ou T2. */
export function textePriseDeMain(declencheur: 'humain' | 'incomprehension', dejaPresentee: boolean): string {
  const corps = declencheur === 'humain' ? T1_HUMAIN : T2_INCOMPRIS
  return dejaPresentee ? corps : `${T7_PRESENTATION} ${corps}`
}

/** Les marques d'une presentation de l'IA deja dite (anciennes comprises : « Moi c'est Aoka »). */
const MARQUES_PRESENTATION = [
  T7_PRESENTATION,
  MARQUE_ANNONCE_IA,
  "l'IA d'AOKnowledge",
  `Moi c'est ${NOM_REPRISE_INTERNE}`,
  `Je suis ${NOM_REPRISE_INTERNE}`,
].map(m => m.toLowerCase().replace(/[’`]/g, "'"))

/** Le message est-il de la personne (site : user ; Telegram : membre) ? */
function estDeLaPersonne(role: unknown): boolean {
  return role === 'user' || role === 'membre'
}

/**
 * L'IA s'est-elle deja presentee dans cette conversation ? La reprise (T7,
 * ancienne ou nouvelle), l'annonce du bot (ANNONCE_IA, MARQUE_ANNONCE_IA), ou
 * tout message du bot qui dit « l'IA d'AOKnowledge ». Jamais un message de la
 * personne ni une ligne « [système] ». Alors ni la reprise ni le bot ne se
 * re-presentent.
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
