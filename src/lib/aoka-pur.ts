// Aoka, l'app de bureau d'AOK (étape 1, 29/11/2026) : lecture seule des
// terminaux MT5 de bureau et NinjaTrader 8 sur la machine du membre.
// Fonctions PURES, aucun import d'exécution : scripts/verifier-aoka.mjs les
// charge telles quelles.
//
// Aoka envoie des ÉVÉNEMENTS au format commun du coupe-circuit (date,
// plateforme, compte affiché, actif, sens, taille, résultat lu, source), plus
// les champs propres à une plateforme de bureau : type, idExterne, stop,
// objectif, appareil, resultatRealise. Seul `trade_clos` s'écrit en base
// (TradeImport, source `aoka-mt5` ou `aoka-ninjatrader`) ; position_vue,
// solde et le reste sont vérifiés et comptés, rien n'est gardé à l'étape 1
// (aucune table nouvelle).
//
// Sécurité : jamais d'identifiant de courtier. Le compte arrive déjà masqué
// par Aoka (« MT5 ••1234 ») ; la route le recoupe à 60 caractères et refuse
// tout champ texte long. L'idExterne est le numéro du deal (MT5) ou de
// l'exécution (NinjaTrader), précédé d'une clé courte du compte calculée sur
// la machine (empreinte, pas le numéro) : deux courtiers peuvent donner le
// même numéro de deal.

export const SOURCES_AOKA = ['aoka-mt5', 'aoka-ninjatrader'] as const
export type SourceAoka = (typeof SOURCES_AOKA)[number]

export const TYPES_EVENEMENT = [
  'position_vue', 'position_changee', 'position_fermee', 'trade_clos',
  'ordre_vu', 'ordre_retire', 'solde', 'lecture_en_panne',
] as const
export type TypeEvenement = (typeof TYPES_EVENEMENT)[number]

export const MAX_EVENEMENTS = 500

/** Un trade prêt pour TradeImport (même forme que TradeNormalise d'imports-trades.ts). */
export interface TradeAoka {
  source: SourceAoka
  idExterne: string
  compte: string | null
  symbole: string
  direction: 'long' | 'short' | null
  quantite: number
  prixEntree: number | null
  prixSortie: number | null
  entreLe: Date
  sortiLe: Date | null
  pnl: number
  devise: string
  frais: number | null
  dureeSec: number | null
  fuseau: string | null
  stopPrix: number | null
}

export interface Lecture {
  trades: TradeAoka[]
  /** Événements valides qui ne s'écrivent pas (position_vue, solde...), comptés par type. */
  autres: Record<string, number>
  /** Index de l'événement refusé et pourquoi (le reste du lot passe). */
  refus: { i: number; raison: string }[]
}

const texte = (v: unknown, max: number): string | null => {
  if (typeof v !== 'string') return null
  const s = v.trim()
  return s && s.length <= max ? s : null
}
const nombre = (v: unknown): number | null => (typeof v === 'number' && Number.isFinite(v) ? v : null)
const positif = (v: unknown): number | null => {
  const n = nombre(v)
  return n !== null && n > 0 ? n : null
}

/** Une date ISO 8601 AVEC décalage ou Z (un vrai instant), sinon null. */
export function instant(v: unknown): { date: Date; decalage: string } | null {
  const s = texte(v, 40)
  if (!s) return null
  const m = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d+)?(Z|[+-]\d{2}:\d{2})$/.exec(s)
  if (!m) return null
  const d = new Date(s)
  if (Number.isNaN(d.getTime())) return null
  return { date: d, decalage: m[1] === 'Z' ? '+00:00' : m[1] }
}

/** Ce qu'on garde du compte affiché : court, sans retour à la ligne. */
export function compteAffiche(v: unknown): string | null {
  const s = texte(v, 60)
  return s && !/[\r\n\t]/.test(s) ? s : null
}

/** Ce que la ligne retient d'un événement trade_clos, ou la raison du refus. */
export function tradeDe(e: Record<string, unknown>, maintenant: Date): TradeAoka | string {
  const source = e.source as SourceAoka
  const idExterne = texte(e.idExterne, 80)
  if (!idExterne || !/^[A-Za-z0-9:._-]+$/.test(idExterne)) return 'idExterne manquant ou illisible'
  const symbole = texte(e.actif, 40)
  if (!symbole) return 'actif manquant'
  const quantite = positif(e.taille)
  if (quantite === null) return 'taille manquante'
  const sortie = instant(e.sortiLe ?? e.date)
  if (!sortie) return 'heure de sortie illisible (ISO avec décalage attendu)'
  const entree = instant(e.entreLe) ?? sortie
  // Une heure dans le futur (horloge du serveur du courtier mal lue) : refusée.
  if (sortie.date.getTime() > maintenant.getTime() + 10 * 60_000) return 'heure de sortie dans le futur'
  if (entree.date.getTime() > sortie.date.getTime() + 1000) return 'entrée après la sortie'
  const resultat = nombre(e.resultatRealise) ?? nombre(e.resultatLu)
  if (resultat === null) return 'résultat manquant'
  const sens = e.sens === 'long' || e.sens === 'short' ? e.sens : null
  const fraisBruts = nombre(e.frais)
  const duree = nombre(e.dureeSec)
  const devise = texte(e.devise, 8)
  return {
    source,
    idExterne,
    compte: compteAffiche(e.compte),
    symbole,
    direction: sens,
    quantite,
    prixEntree: positif(e.prixEntree),
    prixSortie: positif(e.prixSortie),
    entreLe: entree.date,
    sortiLe: sortie.date,
    pnl: Math.round(resultat * 100) / 100,
    devise: devise && /^[A-Za-z]{3,8}$/.test(devise) ? devise.toUpperCase() : 'USD',
    frais: fraisBruts === null ? null : Math.round(Math.abs(fraisBruts) * 100) / 100,
    dureeSec: duree !== null && duree >= 0
      ? Math.round(duree)
      : Math.max(0, Math.round((sortie.date.getTime() - entree.date.getTime()) / 1000)),
    fuseau: sortie.decalage,
    stopPrix: positif(e.stop),
  }
}

/** Lit un lot d'événements envoyé par Aoka. Ne lève jamais : un événement mauvais est refusé seul. */
export function lireEvenements(corps: unknown, maintenant = new Date()): Lecture | { erreur: string } {
  if (!corps || typeof corps !== 'object') return { erreur: 'Corps JSON attendu.' }
  const liste = (corps as { evenements?: unknown }).evenements
  if (!Array.isArray(liste)) return { erreur: 'Champ evenements (liste) attendu.' }
  if (liste.length > MAX_EVENEMENTS) return { erreur: `${MAX_EVENEMENTS} événements au plus par envoi.` }

  const trades: TradeAoka[] = []
  const autres: Record<string, number> = {}
  const refus: { i: number; raison: string }[] = []
  const vus = new Set<string>()

  liste.forEach((brut, i) => {
    if (!brut || typeof brut !== 'object' || Array.isArray(brut)) { refus.push({ i, raison: 'événement illisible' }); return }
    const e = brut as Record<string, unknown>
    if (!TYPES_EVENEMENT.includes(e.type as TypeEvenement)) { refus.push({ i, raison: 'type inconnu' }); return }
    if (!SOURCES_AOKA.includes(e.source as SourceAoka)) { refus.push({ i, raison: 'source inconnue' }); return }
    if (e.type !== 'trade_clos') { autres[e.type as string] = (autres[e.type as string] ?? 0) + 1; return }
    const t = tradeDe(e, maintenant)
    if (typeof t === 'string') { refus.push({ i, raison: t }); return }
    const cle = `${t.source}|${t.idExterne}`
    if (vus.has(cle)) return // le même trade deux fois dans le lot : une seule ligne
    vus.add(cle)
    trades.push(t)
  })
  return { trades, autres, refus }
}

/** Le début du jour (minuit) dans un décalage « +01:00 », pour « ce qu'Aoka a envoyé aujourd'hui ». */
export function debutDuJour(maintenant: Date, decalage: string): Date {
  const m = /^([+-])(\d{2}):(\d{2})$/.exec(decalage)
  const minutes = m ? (m[1] === '-' ? -1 : 1) * (Number(m[2]) * 60 + Number(m[3])) : 0
  const local = new Date(maintenant.getTime() + minutes * 60_000)
  local.setUTCHours(0, 0, 0, 0)
  return new Date(local.getTime() - minutes * 60_000)
}
