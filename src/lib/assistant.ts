// (07/12/2026, Brice, B7) L'identite du bot de la bouee (le bot ciel) : son
// nom et sa photo, en UN seul endroit pour le Journal. Son nom : « Bubble »
// (08/12/2026, choisi par Mélanie, fixé par Brice). Le site et la Masterclass (depot du workspace) ont la meme
// constante dans leur src/lib/assistant.ts. Pur, importable cote client.

/** Le nom affiche en titre du chat et dans les transcriptions. */
export const NOM_ASSISTANT = 'Bubble'

/** Sa photo (bot ciel en entier, sans fond, 128 px, choix de Brice le 08/12/2026 ; le gros plan sert à la photo Telegram), servie depuis public/. */
export const AVATAR_ASSISTANT = '/assistant/bot-ciel.png'

/** Le bout de l'annonce qui la reconnait dans le fil (meme marque que le bot Live Club). */
export const MARQUE_ANNONCE_BOUEE = 'je suis une IA conversationnelle'

/**
 * (07/12, Brice) L'annonce de la bouee, sur le ton de celle du bot Live Club
 * (B5), mais HORS interrupteur : un visiteur du site doit savoir des sa
 * premiere reponse qu'il parle a une IA. (08/12/2026, Brice) Elle s'ouvre par
 * « Moi c'est Bubble, l'IA d'AOKnowledge » ; la marque ne change pas.
 */
export const ANNONCE_BOUEE = "Moi c'est Bubble, l'IA d'AOKnowledge. Si tu ne le savais pas déjà, je suis une IA conversationnelle : "
  + "tu peux m'écrire normalement, comme à quelqu'un de l'équipe. Et si tu préfères un humain, le bouton « Parler à un humain » est là."

/** L'annonce a-t-elle deja ete dite dans ce fil ? (messages du fil Support). Pur. */
export function annonceBoueeFaite(messages: readonly unknown[]): boolean {
  return messages.some(m => {
    const x = m as { role?: unknown; content?: unknown } | null
    return x?.role === 'assistant' && typeof x.content === 'string' && x.content.includes(MARQUE_ANNONCE_BOUEE)
  })
}

/** La reponse, precedee de l'annonce si le fil ne l'a pas encore. Pur. */
export function avecAnnonceBouee(reponse: string, messages: readonly unknown[]): string {
  return annonceBoueeFaite(messages) ? reponse : `${ANNONCE_BOUEE}\n\n${reponse}`
}
