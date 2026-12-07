// La reprise, lot 5 : la synthese d'amelioration, posee dans Signaux apres
// chaque prise de main d'Aoka (cle 'bot.reprise_aoka', besoins/signaux-pur.ts).
//
// Ce qu'elle dit : le besoin de la personne, ce qui a manque au bot de premier
// niveau, une piste pour qu'il s'en sorte seul la prochaine fois. ANONYME
// (D8 : synthese anonyme sans limite) : ni nom, ni email, ni pseudo, ni
// chiffre qui designe quelqu'un ; aucune citation. Le serveur repasse chaque
// valeur au normaliseur de Signaux (60 caracteres, sans email, lien, @, long
// nombre). CHOIX REVERSIBLE : aucun extrait de conversation n'est garde par
// la synthese (rien a purger a 12 mois de ce cote).
//
// Un appel court et force (tool_choice) au modele leger (Haiku 5.5), trace
// comme la reprise (assiette du plafond). Module PUR.

import type Anthropic from '@anthropic-ai/sdk'
import type { Declencheur } from './declencheur-pur'
import { transcription } from './consigne-pur'

/** Le modele de la synthese : le leger, comme le bot ciel. */
export const MODELE_SYNTHESE = 'claude-haiku-5-5'
export const NOM_OUTIL_SYNTHESE = 'noter_synthese'
/** Valeur d'un champ (avant le normaliseur de Signaux, qui coupe a 60). */
const MAX_CHAMP = 120

export const OUTIL_SYNTHESE: Anthropic.Tool = {
  name: NOM_OUTIL_SYNTHESE,
  description: "Note la synthèse anonyme d'une conversation reprise, pour améliorer le bot de premier niveau.",
  input_schema: {
    type: 'object',
    properties: {
      besoin: { type: 'string', description: 'Ce que voulait la personne, en quelques mots, sans nom ni détail personnel.' },
      manque: { type: 'string', description: "Ce qui a manqué au bot de premier niveau (info absente, question mal comprise, geste qu'il ne peut pas faire...)." },
      piste: { type: 'string', description: "Une piste concrète pour qu'il s'en sorte seul la prochaine fois (fiche à compléter, consigne, bouton...)." },
    },
    required: ['besoin', 'manque', 'piste'],
  },
}

export const CONSIGNE_SYNTHESE = `Tu relis une conversation privée entre une personne et le bot de premier niveau d'AOKnowledge, reprise ensuite par Aoka (l'IA qui prend la main quand le bot bloque). Tu écris une synthèse pour l'équipe, afin d'améliorer le bot.

Règles :
- Anonyme : jamais de prénom, nom, pseudo, email, téléphone, montant ou numéro qui désigne quelqu'un. Pas de citation de la personne.
- Quelques mots par champ (moins de 10), en français simple.
- Appelle l'outil ${NOM_OUTIL_SYNTHESE}, une fois, sans autre texte.`

/** La requete de synthese : forcee sur l'outil, courte. */
export function requeteSynthese(modele: string, fil: readonly unknown[], declencheur: Declencheur): Anthropic.MessageCreateParamsNonStreaming {
  const pourquoi = declencheur === 'humain' ? "La personne a demandé un humain." : 'Le bot a mal compris deux fois de suite.'
  return {
    model: modele,
    max_tokens: 300,
    system: CONSIGNE_SYNTHESE,
    tools: [OUTIL_SYNTHESE],
    tool_choice: { type: 'tool', name: NOM_OUTIL_SYNTHESE },
    messages: [{ role: 'user', content: `${pourquoi}\n\nConversation :\n${transcription(fil)}` }],
  }
}

export type Synthese = { besoin: string; manque: string; piste: string }

function champ(v: unknown): string {
  return typeof v === 'string' ? v.replace(/\s+/g, ' ').trim().slice(0, MAX_CHAMP) : ''
}

/** L'entree de l'outil, ou null si rien d'utilisable. */
export function lireSynthese(entree: unknown): Synthese | null {
  const e = entree && typeof entree === 'object' ? entree as Record<string, unknown> : null
  if (!e) return null
  const s = { besoin: champ(e.besoin), manque: champ(e.manque), piste: champ(e.piste) }
  return s.besoin || s.manque || s.piste ? s : null
}

/** Le contexte du signal 'bot.reprise_aoka' (normalise ensuite par contexteServeur). */
export function contexteSynthese(s: Synthese, o: { declencheur: Declencheur; canal: 'telegram' | 'site' }): Record<string, string> {
  return { declencheur: o.declencheur, canal: o.canal, besoin: s.besoin, manque: s.manque, piste: s.piste }
}
