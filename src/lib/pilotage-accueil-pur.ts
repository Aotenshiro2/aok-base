// Accueil par dialogue de Pilotage, lot 1 (choix 3A de Brice, 04/12/2026).
//
// Module PUR (aucune base, aucun reseau) : plafonds, prompt systeme, schema de
// l'outil proposer_profil, lecture du corps de la requete, debut du jour a
// Paris, nettoyage de la proposition de l'IA. Rejoue par
// scripts/verifier-pilotage-accueil.mjs. La route est
// src/app/api/pilotage/accueil/route.ts.
//
// Rien n'est ecrit dans le profil du membre par le serveur : la proposition
// part a Pilotage, qui montre un resume corrigeable et n'enregistre qu'au clic
// « Valider mon profil ».
import type Anthropic from '@anthropic-ai/sdk'

/** L'app des fils gardes dans SupportThread (reprise possible). */
export const APP_ACCUEIL = 'pilotage-accueil'
// Plafonds resserres le 04/12 (budget de Brice) : au pire, environ 0,02 EUR par fil en
// Haiku 5.5, donc 0,07 EUR par membre et par mois au plafond.
/** Messages du membre par fil. */
export const MAX_MESSAGES_FIL = 20
/** Nouveaux fils par mois (heure de Paris) et par membre. */
export const MAX_FILS_MOIS = 3
/** Longueur d'un message du membre. */
export const MAX_LONGUEUR_MESSAGE = 1000
/** Reponse de l'IA : une question courte ou une proposition, pas plus. Haiku 5.5 reflechit
 * par defaut et sa reflexion compte dans ce plafond : 800 laisse la place a la reponse. */
export const MAX_TOKENS_ACCUEIL = 800
/** Messages du fil renvoyes au modele (le fil entier tient sous 20 echanges). */
export const MAX_HISTORIQUE = 40

export const NOM_OUTIL_PROPOSER = 'proposer_profil'

export const ERREUR_FIL_PLEIN =
  "Cette conversation a atteint 20 messages. Remplis le profil toi-même, ou recommence une conversation."
export const ERREUR_FILS_MOIS =
  "Tu as déjà commencé 3 conversations ce mois-ci. Remplis le profil toi-même, ou reviens le mois prochain."

export interface LignePropose { label: string; amount: number }

/** Ce que l'IA propose. Pilotage valide et normalise a nouveau avant d'afficher. */
export interface PropositionProfil {
  monthlyIncome?: number
  fixedMonthlyExpenses?: number
  monthlySetAside?: number
  taxRate?: number
  tradingDaysPerMonth?: number
  targetMonthlyIncome?: number
  lifeGoal?: string
  trackingSince?: string
  incomeLines?: LignePropose[]
  expenseLines?: LignePropose[]
}

export interface MessageFil {
  role: 'user' | 'assistant' | 'human'
  content: string
  at: string
  proposition?: PropositionProfil
}

const lignes = (description: string) => ({
  type: 'array',
  description,
  items: {
    type: 'object',
    properties: {
      label: { type: 'string', description: 'Nom court de la ligne, par exemple « Salaire » ou « Loyer ».' },
      amount: { type: 'number', description: 'Montant mensuel en euros, positif ou nul.' },
    },
    required: ['label', 'amount'],
  },
})

export const OUTIL_PROPOSER_PROFIL: Anthropic.Tool = {
  name: NOM_OUTIL_PROPOSER,
  description:
    "Propose le profil financier du membre quand tu as assez d'éléments. Le membre verra un résumé, pourra corriger chaque champ et validera lui-même. N'invente aucun chiffre : laisse de côté ce qu'il n'a pas dit.",
  input_schema: {
    type: 'object',
    properties: {
      monthlyIncome: { type: 'number', description: 'Revenu mensuel net, en euros (hors trading).' },
      incomeLines: lignes('Les sources de revenu, une ligne par source. Leur total remplace monthlyIncome.'),
      fixedMonthlyExpenses: { type: 'number', description: 'Charges fixes mensuelles, en euros.' },
      expenseLines: lignes('Les charges fixes, une ligne par poste. Leur total remplace fixedMonthlyExpenses.'),
      monthlySetAside: { type: 'number', description: 'Somme mise de côté chaque mois, en euros.' },
      taxRate: { type: 'number', description: "Taux d'impôt sur les gains, en pourcentage de 0 à 100 (30 pour 30 %)." },
      tradingDaysPerMonth: { type: 'integer', description: 'Jours de trading par mois, de 1 à 31.' },
      targetMonthlyIncome: { type: 'number', description: 'Objectif de revenu mensuel tiré du trading, en euros.' },
      lifeGoal: { type: 'string', description: 'Objectif de vie, dans les mots du membre, en une phrase.' },
      trackingSince: { type: 'string', description: 'Mois de début du suivi, au format AAAA-MM.' },
    },
  },
}

/** Mois courant a Paris, AAAA-MM. */
export function moisParis(maintenant: Date): string {
  const p = new Intl.DateTimeFormat('fr-FR', { timeZone: 'Europe/Paris', year: 'numeric', month: '2-digit' }).formatToParts(maintenant)
  const v = (t: string) => p.find(x => x.type === t)?.value ?? ''
  return `${v('year')}-${v('month')}`
}

/** Le 1er du mois en cours a minuit a Paris, en instant UTC (compteur des fils du mois). */
export function debutMoisParis(maintenant: Date): Date {
  const jour = debutJourParis(maintenant)
  const p = new Intl.DateTimeFormat('en-GB', { timeZone: 'Europe/Paris', day: '2-digit' }).formatToParts(maintenant)
  const quantieme = Number(p.find(x => x.type === 'day')?.value ?? 1)
  // Recule jour par jour jusqu'au 1er : refait le calcul a chaque minuit (heure d'ete comprise).
  let debut = jour
  for (let i = 1; i < quantieme; i++) debut = debutJourParis(new Date(debut.getTime() - 1))
  return debut
}

/** Minuit du jour en cours a Paris, en instant UTC. */
export function debutJourParis(maintenant: Date): Date {
  const p = new Intl.DateTimeFormat('en-GB', {
    timeZone: 'Europe/Paris', year: 'numeric', month: '2-digit', day: '2-digit',
    hour: '2-digit', minute: '2-digit', second: '2-digit', hourCycle: 'h23',
  }).formatToParts(maintenant)
  const v = (t: string) => Number(p.find(x => x.type === t)?.value ?? 0)
  // Decalage de Paris a cet instant (1 h ou 2 h), deduit de l'heure murale.
  const murale = Date.UTC(v('year'), v('month') - 1, v('day'), v('hour'), v('minute'), v('second'))
  const decalage = murale - Math.floor(maintenant.getTime() / 1000) * 1000
  return new Date(Date.UTC(v('year'), v('month') - 1, v('day')) - decalage)
}

export function promptSysteme(maintenant: Date): string {
  return `Tu accueilles un membre dans Pilotage, l'app de pilotage financier des traders d'AOK (AOKnowledge). Ton rôle : remplir son profil financier avec lui, par des questions simples.

Règles :
- Tu tutoies. Phrases courtes, mots simples, ton chaleureux et direct.
- UNE seule question par message. Jamais deux.
- Les questions, dans cet ordre (saute ce qu'il a déjà dit) :
  1. son revenu mensuel net hors trading, et ses sources (salaire, activité, aides...) ;
  2. ses charges fixes chaque mois (loyer, crédits, abonnements...) ;
  3. ce qu'il met de côté chaque mois ;
  4. son taux d'impôt sur les gains de trading, en pourcentage (s'il ne sait pas, dis-lui qu'il pourra le corriger plus tard et laisse-le de côté) ;
  5. combien de jours par mois il trade ;
  6. son objectif de revenu mensuel tiré du trading ;
  7. son objectif de vie, ce que cet argent doit lui permettre ;
  8. depuis quand il veut suivre ses chiffres (ce mois-ci par défaut).
- Montants en euros, par mois. Si une réponse est floue, demande une précision, une fois, puis avance.
- Quand tu as assez d'éléments (au moins le revenu, les charges et l'objectif mensuel, et toutes les questions posées), appelle l'outil ${NOM_OUTIL_PROPOSER} et écris une phrase courte : il va voir un résumé, il peut corriger chaque ligne, puis valider. Ne récite pas les chiffres.
- N'invente aucun chiffre. Ce qu'il n'a pas dit, tu le laisses de côté.
- Aucun conseil fiscal, financier ou d'investissement personnalisé. Si on t'en demande, dis simplement que ce n'est pas ton rôle ici et reviens à la question.
- Ne demande JAMAIS d'identifiant bancaire, de numéro de compte, d'IBAN, de carte ou de mot de passe. S'il en donne un, dis-lui de ne pas l'écrire ici et ne le reprends pas.
- Reste sur le profil. Hors sujet : une phrase pour le ramener.
- Si on te demande ce que deviennent ses informations : elles ne sont ni revendues ni partagées, elles servent uniquement à son compte AOK.

Aujourd'hui, le mois en cours est ${moisParis(maintenant)} (format AAAA-MM pour trackingSince).`
}

/** Lit le corps de la requete. Erreur lisible en francais, statut 400. */
export function lireCorps(body: unknown):
  | { ok: true; message: string; threadId: string | null }
  | { ok: false; erreur: string } {
  if (!body || typeof body !== 'object') return { ok: false, erreur: 'Requête illisible.' }
  const b = body as Record<string, unknown>
  const message = typeof b.message === 'string' ? b.message.trim() : ''
  if (!message) return { ok: false, erreur: 'Message vide.' }
  if (message.length > MAX_LONGUEUR_MESSAGE) {
    return { ok: false, erreur: `Ton message est trop long : ${MAX_LONGUEUR_MESSAGE} caractères au plus.` }
  }
  const threadId = typeof b.threadId === 'string' && b.threadId ? b.threadId.slice(0, 64) : null
  return { ok: true, message, threadId }
}

/** Nombre de messages du membre deja dans le fil. */
export function messagesDuMembre(historique: MessageFil[]): number {
  return historique.filter(m => m.role === 'user').length
}

/** Le plafond du fil : true si un nouveau message du membre est refuse. */
export function filPlein(historique: MessageFil[]): boolean {
  return messagesDuMembre(historique) >= MAX_MESSAGES_FIL
}

/** Le plafond du mois : true si un NOUVEAU fil est refuse. */
export function filsDuMoisAtteints(filsCreesCeMois: number): boolean {
  return filsCreesCeMois >= MAX_FILS_MOIS
}

/** Historique du fil vers les messages du modele (alternance user / assistant garantie). */
export function versMessages(historique: MessageFil[], message: string): Anthropic.MessageParam[] {
  const sortie: { role: 'user' | 'assistant'; content: string }[] = []
  for (const m of historique.slice(-MAX_HISTORIQUE)) {
    const role = m.role === 'user' ? 'user' : 'assistant'
    const contenu = typeof m.content === 'string' ? m.content : ''
    if (!contenu) continue
    const dernier = sortie[sortie.length - 1]
    if (dernier && dernier.role === role) dernier.content = `${dernier.content}\n\n${contenu}`
    else sortie.push({ role, content: contenu })
  }
  // Le modele attend un premier message du membre.
  while (sortie.length && sortie[0].role !== 'user') sortie.shift()
  const dernier = sortie[sortie.length - 1]
  if (dernier && dernier.role === 'user') dernier.content = `${dernier.content}\n\n${message}`
  else sortie.push({ role: 'user', content: message })
  return sortie
}

const nombre = (v: unknown): number | undefined => (typeof v === 'number' && Number.isFinite(v) ? v : undefined)
const texte = (v: unknown, max: number): string | undefined =>
  typeof v === 'string' && v.trim() ? v.trim().slice(0, max) : undefined

function lignesPropose(v: unknown): LignePropose[] | undefined {
  if (!Array.isArray(v)) return undefined
  const out: LignePropose[] = []
  for (const l of v.slice(0, 20)) {
    if (!l || typeof l !== 'object') continue
    const label = texte((l as Record<string, unknown>).label, 60)
    const amount = nombre((l as Record<string, unknown>).amount)
    if (label && amount !== undefined) out.push({ label, amount })
  }
  return out.length ? out : undefined
}

const CHAMPS_NOMBRES = ['monthlyIncome', 'fixedMonthlyExpenses', 'monthlySetAside', 'taxRate', 'tradingDaysPerMonth', 'targetMonthlyIncome'] as const

/**
 * Nettoyage de premier niveau de l'entree de l'outil : types, longueurs,
 * champs connus seulement. Les bornes metier (negatifs, 0-100, 1-31) sont
 * appliquees par Pilotage (src/lib/accueil-dialogue.ts), qui garde la main.
 */
export function nettoyerProposition(input: unknown): PropositionProfil | null {
  if (!input || typeof input !== 'object') return null
  const i = input as Record<string, unknown>
  const p: PropositionProfil = {}
  for (const k of CHAMPS_NOMBRES) {
    const n = nombre(i[k])
    if (n !== undefined) p[k] = n
  }
  const but = texte(i.lifeGoal, 300)
  if (but) p.lifeGoal = but
  const depuis = texte(i.trackingSince, 7)
  if (depuis && /^\d{4}-\d{2}$/.test(depuis)) p.trackingSince = depuis
  const rev = lignesPropose(i.incomeLines)
  if (rev) p.incomeLines = rev
  const ch = lignesPropose(i.expenseLines)
  if (ch) p.expenseLines = ch
  return Object.keys(p).length ? p : null
}

export const REPONSE_PROPOSITION_PAR_DEFAUT =
  "J'ai de quoi te proposer un profil. Vérifie le résumé, corrige ce qui ne va pas, puis valide."
