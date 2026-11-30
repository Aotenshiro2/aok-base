// (29/11, Brice) La phrase « ce que la personne attend » du resume du matin
// (rubrique « Demandes d'humain en attente »). La consigne, la requete et la
// lecture de la sortie sont pures (phrase-attente-pur.ts).
//
// Un appel Haiku court par fil en attente, au passage du matin seulement :
// environ 900 jetons d'entree et 40 de sortie, soit autour de 0,1 centime par
// fil, quelques fils par jour (moins d'un centime par jour). Panne (cle
// absente, erreur, delai depasse, sortie illisible) : null, le resume garde
// l'extrait cite du dernier message du membre. Un texte suspect (texte cache,
// consigne a une IA) n'est pas lu par le modele. Aucun texte de message dans
// un log. L'usage va a AiUsage, poste resume_equipe.

import { randomUUID } from 'node:crypto'
import Anthropic from '@anthropic-ai/sdk'
import { prisma } from '@/lib/db'
import { textOf } from '@/lib/ai'
import { coutMicroEuros } from '@/lib/ia-prix'
import { analyserTexte } from '@/lib/securite/injection-pur'
import { cleAgentMembre } from './agent-membre'
import { MODELE_LIVECLUB } from './prompt-membre'
import { messageErreur } from './pur'
import { lirePhraseAttente, requetePhraseAttente, textesDepuisEquipe } from './phrase-attente-pur'

export const DELAI_PHRASE_ATTENTE_MS = 8000

function modeleGrille(modele: string): string {
  return modele.startsWith('claude-haiku-4-5') ? 'claude-haiku-4-5' : modele
}

async function tracerUsage(filId: string, usage: Anthropic.Usage): Promise<void> {
  try {
    await prisma.aiUsage.create({
      data: {
        userId: `liveclub:fil:${filId}`,
        product: 'liveclub',
        model: MODELE_LIVECLUB,
        inputTokens: usage.input_tokens ?? 0,
        outputTokens: usage.output_tokens ?? 0,
        cacheCreationTokens: usage.cache_creation_input_tokens ?? 0,
        cacheReadTokens: usage.cache_read_input_tokens ?? 0,
        costMicros: coutMicroEuros(modeleGrille(MODELE_LIVECLUB), usage),
        usage: 'resume_equipe',
        echange: randomUUID(),
      },
    })
  } catch (err) {
    console.warn(`[liveclub/phrase-attente] usage non trace : ${messageErreur(err)}`)
  }
}

/** Le texte du fil est-il suspect (lu sur les messages du membre depuis la derniere reponse de l'equipe) ? */
export function filSuspect(fil: unknown): boolean {
  return textesDepuisEquipe(fil).some(t => analyserTexte(t, { niveau: 'injection' }).suspect)
}

/** La phrase d'un fil en attente, ou null (panne, texte suspect, sortie illisible). Ne jette jamais. */
export async function phraseAttenteIA(filId: string, fil: unknown): Promise<string | null> {
  if (filSuspect(fil)) return null
  const apiKey = cleAgentMembre()
  if (!apiKey) return null
  try {
    const client = new Anthropic({ apiKey, timeout: DELAI_PHRASE_ATTENTE_MS, maxRetries: 1 })
    const reponse = await client.messages.create(requetePhraseAttente(MODELE_LIVECLUB, fil))
    await tracerUsage(filId, reponse.usage)
    const phrase = lirePhraseAttente(textOf(reponse))
    if (!phrase) console.warn(`[liveclub/phrase-attente] sortie illisible pour le fil ${filId.slice(0, 8)}`)
    return phrase
  } catch (err) {
    console.warn(`[liveclub/phrase-attente] phrase impossible pour le fil ${filId.slice(0, 8)} : ${messageErreur(err)}`)
    return null
  }
}
