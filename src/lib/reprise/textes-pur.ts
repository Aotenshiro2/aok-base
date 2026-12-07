// Les textes dits a la personne par la reprise (T1 a T7, relus par l'Avocat,
// d'accord de Brice du 07/12/2026). Textes fixes du SERVEUR, jamais laisses
// au modele. Module PUR.

import { NOM_REPRISE } from './config'

/** T1, quand la personne demande un humain. */
export const T1_HUMAIN = "C'est noté, l'équipe est prévenue et un humain lira ton message. En attendant, je relis toute notre conversation pour voir si je peux déjà t'aider."
/** T2, apres deux incomprehensions (c'est Aoka qui prend la main). */
export const T2_INCOMPRIS = "Je crois que je t'ai mal compris. Je reprends tout depuis le début."
/** T3, reformulation : [besoin] rempli par la reprise. */
export const T3_REFORMULATION = 'Si je résume, tu veux [besoin]. C\'est bien ça ?'
/** T4, proposition : [solution] remplie par la reprise. */
export const T4_PROPOSITION = "Voici ce que je te propose : [solution]. Si ça ne te va pas, aucun souci : ta demande reste ouverte, l'équipe a ton message."
/** T5, geste sensible (argent, abonnement, acces, suppression). */
export const T5_GESTE = "Pour ça, il faut l'accord de l'équipe. J'ai tout préparé, un humain va regarder et te répondre."
/** T6, le bouton pour fermer : seule la personne ferme sa demande. */
export const T6_BOUTON_REGLE = "Ma demande est réglée, je n'ai plus besoin d'un humain"
/** T7 adapte (D1 = B) : Aoka se presente quand elle prend la main, une fois par fil. */
export const T7_PRESENTATION = `Moi c'est ${NOM_REPRISE}, l'IA d'AOKnowledge.`

/** Le premier message de la prise de main : la presentation (une fois par fil) puis T1 ou T2. */
export function textePriseDeMain(declencheur: 'humain' | 'incomprehension', dejaPresentee: boolean): string {
  const corps = declencheur === 'humain' ? T1_HUMAIN : T2_INCOMPRIS
  return dejaPresentee ? corps : `${T7_PRESENTATION} ${corps}`
}

/** La reprise s'est-elle deja presentee dans ce fil ? */
export function reprisePresentee(messages: readonly unknown[]): boolean {
  return Array.isArray(messages) && messages.some(m => {
    const x = m as { role?: unknown; content?: unknown } | null
    return x?.role === 'assistant' && typeof x.content === 'string' && x.content.includes(T7_PRESENTATION)
  })
}
