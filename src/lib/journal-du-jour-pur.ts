// Le journal du jour (04/12/2026, modèle : le journal Notion d'Adrien). « Le
// carnet sert à prendre les informations, le journal sert à les documenter et à
// les parcourir » (Brice). Un calendrier (mois et semaine) : chaque jour liste
// les marchés étudiés, chaque marché a sa case « Complété » ; un clic ouvre
// l'analyse top-down du jour pour ce marché, captures et lignes rangées par UT,
// de la plus grande à la plus petite, un bandeau de couleur par UT, puis un
// groupe « Sans UT » à la fin.
//
// Module PUR : aucune base, aucun réseau. Testé par
// scripts/verifier-journal-du-jour.mjs. La lecture en base vit dans
// journal-du-jour-serveur.ts.
//
// Le rangement d'un bloc (captureUT, uniteTemps, etapeRoutine, actionPosition,
// auto et metadata entier, borné) vient du Carnet dans POST /api/notes ; il est gardé dans la
// colonne Message."rangement" (migration 20261204230000_message_rangement.sql)
// et rendu au Carnet par GET /api/notes à la restauration. Les règles d'UT
// (dureeUT, nomUT, comparerUT) sont celles du Carnet (src/lib/planche-ut.ts et
// captures-ut.ts), recopiées pour que les deux apps rangent pareil.

import { familleInstrument } from './doublons-captures-pur'

// ── Rangement d'un bloc ─────────────────────────────────────────────────────

export const ACTIONS_POSITION = ['ouverture', 'renfort', 'partielle', 'stop', 'tp', 'cloture'] as const
export type ActionPosition = (typeof ACTIONS_POSITION)[number]
export const AUTOS = ['lancement', 'cloture'] as const
export type Auto = (typeof AUTOS)[number]

/**
 * Ce que le Journal garde d'un bloc du Carnet en plus de content, order, type,
 * extensionMessageId, tradeRef (colonnes de Message) et des tags (MessageTag) :
 * les champs du premier niveau qui rangent le bloc et son metadata entier.
 * Stocké tel quel dans Message."rangement" (jsonb), rendu tel quel au Carnet.
 */
export interface Rangement {
  captureUT?: true
  /** L'UT normalisée du Carnet ('4h', '15m', 'D', 'W', 'M', '3M'), null si illisible. */
  uniteTemps?: string | null
  /** L'étape de la routine top-down (« Structure »). */
  etapeRoutine?: string
  /** La capture prise à une action sur la position TradingView (Carnet 1.13.9). */
  actionPosition?: ActionPosition
  /** Capture du lancement ou de la clôture du trade (Carnet >= 1.8.13). */
  auto?: Auto
  /** Le metadata du bloc, entier (ligneUT, alt, sourceUrl, sourceTitle, dimensions, bloc...), borné. */
  metadata?: Record<string, unknown>
}

const UT_MAX = 8
const ETAPE_MAX = 80
/** Taille maximale du metadata gardé, en octets UTF-8 du JSON. */
export const METADATA_MAX_OCTETS = 4096
/** Au-delà : on ne garde que ces clés, chaînes bornées. */
const CLES_METADATA = ['ligneUT', 'alt', 'sourceUrl', 'sourceTitle', 'dimensions', 'bloc'] as const
const CHAINE_MAX = 1024

const octets = (v: unknown) => new TextEncoder().encode(JSON.stringify(v)).length

/** Le metadata d'un bloc, gardé entier s'il tient dans la borne, sinon réduit aux clés connues, sinon rien. */
export function bornerMetadata(v: unknown): Record<string, unknown> | null {
  if (!v || typeof v !== 'object' || Array.isArray(v)) return null
  let copie: Record<string, unknown>
  try { copie = JSON.parse(JSON.stringify(v)) } catch { return null }
  if (Object.keys(copie).length === 0) return null
  if (octets(copie) <= METADATA_MAX_OCTETS) return copie
  const reduit: Record<string, unknown> = {}
  for (const k of CLES_METADATA) {
    const x = copie[k]
    if (typeof x === 'string') { if (x.length <= CHAINE_MAX && !x.startsWith('data:')) reduit[k] = x }
    else if (typeof x === 'boolean') reduit[k] = x
    else if (k === 'dimensions' && x && typeof x === 'object') {
      const d = x as { width?: unknown; height?: unknown }
      if (typeof d.width === 'number' && typeof d.height === 'number') reduit[k] = { width: d.width, height: d.height }
    }
  }
  return Object.keys(reduit).length > 0 && octets(reduit) <= METADATA_MAX_OCTETS ? reduit : null
}

/**
 * Le rangement d'un bloc reçu du Carnet (un message de POST /api/notes), ou
 * null s'il n'en porte aucun. Tout est borné ; un champ mal formé est ignoré.
 */
export function lireRangement(m: unknown): Rangement | null {
  if (!m || typeof m !== 'object') return null
  const o = m as Record<string, unknown>
  const r: Rangement = {}
  if (o.captureUT === true) r.captureUT = true
  if (typeof o.uniteTemps === 'string' && o.uniteTemps.trim() && o.uniteTemps.length <= UT_MAX) r.uniteTemps = o.uniteTemps.trim()
  else if (o.uniteTemps === null && r.captureUT) r.uniteTemps = null
  if (typeof o.etapeRoutine === 'string' && o.etapeRoutine.trim()) r.etapeRoutine = o.etapeRoutine.trim().slice(0, ETAPE_MAX)
  if (typeof o.actionPosition === 'string' && (ACTIONS_POSITION as readonly string[]).includes(o.actionPosition)) r.actionPosition = o.actionPosition as ActionPosition
  if (typeof o.auto === 'string' && (AUTOS as readonly string[]).includes(o.auto)) r.auto = o.auto as Auto
  const metadata = bornerMetadata(o.metadata)
  if (metadata) r.metadata = metadata
  return Object.keys(r).length > 0 ? r : null
}

/** Un rangement relu en base (jsonb) : il a déjà la forme du Carnet, mêmes règles. */
export const rangementEnBase = (v: unknown): Rangement | null => lireRangement(v)

/**
 * Les champs à rendre au Carnet pour un bloc (GET /api/notes, restauration) :
 * la forme exacte que le Carnet a envoyée, que son messageRestaure relit.
 */
export function rangementVersCarnet(r: Rangement | null): Record<string, unknown> {
  return r ? { ...r } : {}
}

/** La légende d'une capture d'UT (« UT H4, NQ1!, 09:40 »), null pour un autre bloc. */
export function legendeUT(r: Rangement | null | undefined): string | null {
  const alt = r?.metadata?.alt
  return r?.captureUT && typeof alt === 'string' && alt.trim() ? alt.trim() : null
}

/** La légende d'une image à afficher (alt du Carnet), quelle qu'elle soit. */
function legendeImage(r: Rangement | null | undefined): string | null {
  const alt = r?.metadata?.alt
  return typeof alt === 'string' && alt.trim() ? alt.trim().slice(0, 160) : null
}

// ── Unités de temps (les règles du Carnet) ──────────────────────────────────

export type FamilleUT = 'mois' | 'semaine' | 'jour' | 'heures' | 'minutes' | 'secondes' | 'autre'

const SECONDES = { s: 1, m: 60, h: 3600, D: 86_400, W: 604_800, M: 2_592_000 } as const

/** La durée d'une UT en secondes : '4h' -> 14400. null si la forme n'est pas reconnue. */
export function dureeUT(norme: string | null | undefined): number | null {
  const m = /^(\d*)([smhDWM])$/.exec(norme ?? '')
  if (!m) return null
  const n = m[1] ? Number(m[1]) : 1
  if (!Number.isFinite(n) || n <= 0) return null
  return n * SECONDES[m[2] as keyof typeof SECONDES]
}

export function familleUT(norme: string | null | undefined): FamilleUT {
  const m = /^(\d*)([smhDWM])$/.exec(norme ?? '')
  if (!m || !dureeUT(norme)) return 'autre'
  switch (m[2]) {
    case 'M': return 'mois'
    case 'W': return 'semaine'
    case 'D': return 'jour'
    case 'h': return 'heures'
    case 'm': return 'minutes'
    default: return 'secondes'
  }
}

/** Le nom d'une UT tel que les traders l'écrivent : '4h' -> « H4 », 'D' -> « D1 », '3M' -> « MN3 ». */
export function nomUT(norme: string | null | undefined): string | null {
  const m = /^(\d*)([smhDWM])$/.exec(norme ?? '')
  if (!m || !dureeUT(norme)) return null
  const n = m[1] ? Number(m[1]) : 1
  switch (m[2]) {
    case 's': return `S${n}`
    case 'm': return `M${n}`
    case 'h': return `H${n}`
    case 'D': return `D${n}`
    case 'W': return `W${n}`
    default: return `MN${n}`
  }
}

/** Ordre du top-down : la plus grande UT d'abord ; une UT illisible va après les autres. */
export function comparerUT(a: string | null | undefined, b: string | null | undefined): number {
  const da = dureeUT(a)
  const db = dureeUT(b)
  if (da === null && db === null) return 0
  if (da === null) return 1
  if (db === null) return -1
  return db - da
}

/** La couleur du bandeau d'une famille d'UT (jetons du Journal, piste « feuille, cartes et couleur »). */
export const COULEUR_FAMILLE: Record<FamilleUT | 'sans', string> = {
  mois: 'var(--trade-rouge)',
  semaine: 'var(--trade-violet)',
  jour: 'var(--trade-ambre)',
  heures: 'var(--trade-vert)',
  minutes: 'var(--trade-bleu)',
  secondes: 'var(--trade-gris)',
  autre: 'var(--trade-gris)',
  sans: 'var(--trade-gris)',
}

// ── Jours ──────────────────────────────────────────────────────────────────

const FORMAT_JOUR = new Intl.DateTimeFormat('fr-CA', { timeZone: 'Europe/Paris', year: 'numeric', month: '2-digit', day: '2-digit' })

/** Le jour (AAAA-MM-JJ) d'un instant, à l'heure de Paris. null si illisible. */
export function jourParis(instant: string | Date | null | undefined): string | null {
  if (!instant) return null
  const d = instant instanceof Date ? instant : new Date(instant)
  if (Number.isNaN(d.getTime())) return null
  return FORMAT_JOUR.format(d)
}

export const JOUR_VALIDE = /^\d{4}-\d{2}-\d{2}$/

/** Ajoute n jours à un jour AAAA-MM-JJ (calendrier civil, sans fuseau). */
export function decalerJour(jour: string, n: number): string {
  const [a, m, j] = jour.split('-').map(Number)
  const d = new Date(Date.UTC(a, m - 1, j + n))
  return d.toISOString().slice(0, 10)
}

/** Le lundi de la semaine d'un jour. */
export function lundiDe(jour: string): string {
  const [a, m, j] = jour.split('-').map(Number)
  const dow = new Date(Date.UTC(a, m - 1, j)).getUTCDay() // 0 = dimanche
  return decalerJour(jour, -((dow + 6) % 7))
}

/** Les 7 jours de la semaine (lundi d'abord) qui contient ce jour. */
export function joursDeLaSemaine(jour: string): string[] {
  const lundi = lundiDe(jour)
  return Array.from({ length: 7 }, (_, i) => decalerJour(lundi, i))
}

/** Les semaines (lundi d'abord, 7 jours chacune) qui couvrent le mois de ce jour. */
export function semainesDuMois(jour: string): string[][] {
  const premier = `${jour.slice(0, 7)}-01`
  const mois = jour.slice(0, 7)
  const semaines: string[][] = []
  let lundi = lundiDe(premier)
  while (semaines.length === 0 || lundi.slice(0, 7) === mois) {
    semaines.push(joursDeLaSemaine(lundi))
    lundi = decalerJour(lundi, 7)
  }
  return semaines
}

// ── Marchés ────────────────────────────────────────────────────────────────

/** Le symbole d'un titre d'onglet TradingView (« EURUSD 1,08156 ▼ −0.19% Trading »). */
export function symboleDuTitre(titre: string | null | undefined): string | null {
  if (!titre) return null
  // Les anciennes notes ont un titre de capture : « 📅 03/12/2026 21:36:24 • 🌐 NASDAQ 27 605,0 ▲ ».
  const t = titre.replace(/^.*•\s*🌐\s*/u, '').trim()
  const m = /^([A-Z0-9][A-Z0-9_.!:]{1,24})(?:\s+[-−]?\s*\d|\s+-\s)/u.exec(t)
  // Au moins deux lettres : « 20261116 - plan du jour » n'est pas un marché.
  return m && (m[1].match(/[A-Z]/g)?.length ?? 0) >= 2 ? m[1] : null
}

/** Le symbole d'une adresse TradingView (« ?symbol=CME_MINI%3AMNQ1%21 »). */
export function symboleDeLAdresse(url: string | null | undefined): string | null {
  if (!url) return null
  try {
    const u = new URL(url)
    if (!/tradingview\.com$/i.test(u.hostname)) return null
    const s = u.searchParams.get('symbol')
    return s && s.trim() ? s.trim() : null
  } catch {
    return null
  }
}

/** Le symbole d'une légende de capture d'UT (« UT H4, NQ1!, 09:40 »). */
export function symboleDeLegende(legende: string | null | undefined): string | null {
  if (!legende) return null
  const parts = legende.split(',').map(s => s.trim())
  return parts.length >= 3 && parts[1] ? parts[1] : null
}

/** Le marché tel qu'on l'affiche : la famille d'instrument (MNQ1! -> NQ, FX:EURUSD -> EURUSD). */
export function normaliserMarche(brut: string | null | undefined): string | null {
  const f = familleInstrument(brut ?? null)
  return f && f.length <= 24 ? f : null
}

/** La source d'une note d'étude de prix (src/lib/etude-prix-pur.ts) : elle a sa propre entrée au calendrier. */
export const SOURCE_ETUDE = 'etude-prix'
/** Les devoirs (lot 4, 07/12/2026) : hors du calendrier des marchés, comme les études. */
export const SOURCE_DEVOIR = 'devoir'
/** Les séries de backtest par concept (lot 2, 07/12/2026) : hors du calendrier aussi. */
export const SOURCE_BACKTEST = 'backtest'
/** Le rejeu d'une position (lot 5, 07/12/2026) : rattaché à un trade, hors du calendrier aussi. */
export const SOURCE_REJEU = 'rejeu'
/** Les notes d'épisodes importées de Notion (lot 7, 07/12/2026) : des notes de cours, hors du calendrier aussi. */
export const SOURCE_IMPORT_NOTION = 'import-notion'
/** Les notes du Journal qui ne sont pas des séances de marché. */
const HORS_CALENDRIER: ReadonlySet<string> = new Set([SOURCE_ETUDE, SOURCE_DEVOIR, SOURCE_BACKTEST, SOURCE_REJEU, SOURCE_IMPORT_NOTION])
const horsCalendrier = (source: string | null | undefined) => !!source && HORS_CALENDRIER.has(source)

export interface NoteSource {
  id: string
  title: string
  /** Note.source ; « etude-prix » : la note est une étude, pas un marché du jour. */
  source?: string | null
  sourceUrl: string | null
  /** Date de capture dans le Carnet (ISO), sinon la première synchronisation. */
  createdAt: string | null
  firstSyncAt: string
  trades: unknown
  messages: MessageSource[]
}

export interface MessageSource {
  id: string
  type: string
  content: string
  order: number
  rangement: Rangement | null
}

/**
 * Le marché d'une note : le symbole du titre TradingView, sinon celui de
 * l'adresse, sinon l'instrument le plus fréquent de ses trades. null si rien.
 */
export function marcheDeNote(n: Pick<NoteSource, 'title' | 'sourceUrl' | 'trades'>): string | null {
  const tv = !!n.sourceUrl && /tradingview\.com/i.test(n.sourceUrl)
  const direct = (tv ? normaliserMarche(symboleDuTitre(n.title)) : null) ?? normaliserMarche(symboleDeLAdresse(n.sourceUrl))
  if (direct) return direct
  if (!Array.isArray(n.trades)) return null
  const comptes = new Map<string, number>()
  for (const t of n.trades as unknown[]) {
    const brut = t && typeof t === 'object' ? (t as { instrument?: unknown }).instrument : null
    const i = typeof brut === 'string' ? normaliserMarche(brut) : null
    if (i) comptes.set(i, (comptes.get(i) ?? 0) + 1)
  }
  let meilleur: string | null = null
  for (const [i, c] of comptes) if (!meilleur || c > (comptes.get(meilleur) ?? 0)) meilleur = i
  return meilleur
}

const TYPES_IMAGE = new Set(['image', 'screenshot', 'capture'])
export const estImage = (m: Pick<MessageSource, 'type'>) => TYPES_IMAGE.has(m.type)
/** Un bloc qui compte pour le journal du jour : tout sauf la métadonnée de capture et le vide. */
const estMatiere = (m: MessageSource) => m.type !== 'meta' && !!m.content.trim()

/** Le marché d'un bloc : celui de sa légende de capture d'UT, sinon celui de sa note. */
export function marcheDuBloc(m: MessageSource, marcheNote: string | null): string | null {
  return normaliserMarche(symboleDeLegende(legendeUT(m.rangement))) ?? marcheNote
}

/** Le marché d'un bloc sans marché lisible, pour le calendrier et la case. */
export const SANS_MARCHE = 'Sans marché'
/** La clé d'un marché (null = « Sans marché »). */
export const cleMarche = (marche: string | null) => marche ?? SANS_MARCHE

/** La date d'une note pour le calendrier. */
export const jourDeNote = (n: Pick<NoteSource, 'createdAt' | 'firstSyncAt'>) => jourParis(n.createdAt ?? n.firstSyncAt)

// ── Calendrier : les jours et leurs marchés ────────────────────────────────

export interface MarcheDuJour {
  /** Le nom affiché (« EURUSD », « Sans marché »). */
  marche: string
  captures: number
  textes: number
  /** Les captures rangées par UT (le top-down a été fait). */
  capturesUT: number
  notes: number
}

/**
 * Les jours et leurs marchés : pour chaque jour (AAAA-MM-JJ, heure de Paris),
 * les marchés étudiés dans l'ordre alphabétique, « Sans marché » en dernier.
 * Une note sans bloc de matière ne compte pas.
 */
export function regrouperParJour(notes: NoteSource[]): Map<string, MarcheDuJour[]> {
  const parJour = new Map<string, Map<string, MarcheDuJour & { _notes: Set<string> }>>()
  for (const n of notes) {
    if (horsCalendrier(n.source)) continue
    const jour = jourDeNote(n)
    if (!jour) continue
    const marcheNote = marcheDeNote(n)
    for (const m of n.messages) {
      if (!estMatiere(m)) continue
      const cle = cleMarche(marcheDuBloc(m, marcheNote))
      let jourMap = parJour.get(jour)
      if (!jourMap) { jourMap = new Map(); parJour.set(jour, jourMap) }
      let e = jourMap.get(cle)
      if (!e) { e = { marche: cle, captures: 0, textes: 0, capturesUT: 0, notes: 0, _notes: new Set() }; jourMap.set(cle, e) }
      if (estImage(m)) {
        e.captures++
        if (dureeUT(m.rangement?.uniteTemps)) e.capturesUT++
      } else e.textes++
      e._notes.add(n.id)
    }
  }
  const sortie = new Map<string, MarcheDuJour[]>()
  for (const jour of [...parJour.keys()].sort()) {
    const liste = [...parJour.get(jour)!.values()]
      .map(({ _notes, ...e }) => ({ ...e, notes: _notes.size }))
      .sort((a, b) => (a.marche === SANS_MARCHE ? 1 : 0) - (b.marche === SANS_MARCHE ? 1 : 0) || a.marche.localeCompare(b.marche))
    sortie.set(jour, liste)
  }
  return sortie
}

// ── L'analyse top-down d'un jour et d'un marché ────────────────────────────

export interface BlocAnalyse {
  id: string
  noteId: string
  type: string
  content: string
  legende: string | null
  etape: string | null
}

export interface GroupeAnalyse {
  /** L'UT normalisée ('4h'), ou '' pour le groupe « Sans UT ». */
  cle: string
  /** « H4 », ou « Sans UT ». */
  nom: string
  famille: FamilleUT | 'sans'
  couleur: string
  /** Les étapes de routine des blocs du groupe, dans l'ordre d'arrivée. */
  etapes: string[]
  images: BlocAnalyse[]
  textes: BlocAnalyse[]
}

export interface AnalyseJour {
  jour: string
  marche: string
  groupes: GroupeAnalyse[]
  /** Les notes d'où vient la matière, pour le lien vers la note complète. */
  notes: { id: string; title: string }[]
}

export const NOM_SANS_UT = 'Sans UT'

/**
 * L'analyse top-down d'un jour pour un marché : un groupe par UT, de la plus
 * grande à la plus petite, puis « Sans UT » (captures et textes qui ne portent
 * pas d'UT lisible). Dans un groupe, les blocs gardent l'ordre des notes (la
 * plus ancienne d'abord) puis l'ordre de la note.
 */
export function analyseTopDown(notes: NoteSource[], jour: string, marche: string): AnalyseJour {
  const groupes = new Map<string, GroupeAnalyse>()
  const notesVues: { id: string; title: string }[] = []
  const triees = notes
    .filter(n => !horsCalendrier(n.source) && jourDeNote(n) === jour)
    .sort((a, b) => (a.createdAt ?? a.firstSyncAt).localeCompare(b.createdAt ?? b.firstSyncAt))
  for (const n of triees) {
    const marcheNote = marcheDeNote(n)
    let vue = false
    for (const m of [...n.messages].sort((a, b) => a.order - b.order)) {
      if (!estMatiere(m)) continue
      if (cleMarche(marcheDuBloc(m, marcheNote)) !== marche) continue
      vue = true
      const ut = m.rangement?.uniteTemps ?? null
      const cle = ut && dureeUT(ut) ? ut : ''
      let g = groupes.get(cle)
      if (!g) {
        const famille = cle ? familleUT(cle) : 'sans'
        g = { cle, nom: cle ? (nomUT(cle) ?? cle) : NOM_SANS_UT, famille, couleur: COULEUR_FAMILLE[famille], etapes: [], images: [], textes: [] }
        groupes.set(cle, g)
      }
      const etape = m.rangement?.etapeRoutine ?? null
      if (etape && !g.etapes.includes(etape)) g.etapes.push(etape)
      const bloc: BlocAnalyse = { id: m.id, noteId: n.id, type: m.type, content: m.content, legende: legendeImage(m.rangement), etape }
      if (estImage(m)) g.images.push(bloc)
      else g.textes.push(bloc)
    }
    if (vue) notesVues.push({ id: n.id, title: n.title })
  }
  const liste = [...groupes.values()].sort((a, b) => {
    if (!a.cle !== !b.cle) return a.cle ? -1 : 1
    return comparerUT(a.cle, b.cle)
  })
  return { jour, marche, groupes: liste, notes: notesVues }
}

// ── La case « Complété » ───────────────────────────────────────────────────
// Rangée dans MemoireMembre (app « journal », une ligne par jour, clé
// « jour-AAAA-MM-JJ », valeur { libelle, valeur: [marchés complétés] }).

export const APP_COMPLETE = 'journal'
export const cleComplete = (jour: string) => `jour-${jour}`
export const MARCHES_MAX = 40

export function libelleComplete(jour: string): string {
  const [a, m, j] = jour.split('-')
  return `Journal du jour : marchés complétés le ${j}/${m}/${a}`
}

/** Les marchés complétés relus d'une valeur en base. */
export function marchesCompletes(valeur: unknown): string[] {
  const v = valeur && typeof valeur === 'object' ? (valeur as { valeur?: unknown }).valeur : null
  if (!Array.isArray(v)) return []
  return [...new Set(v.filter((x): x is string => typeof x === 'string' && !!x.trim() && x.length <= 40))].slice(0, MARCHES_MAX)
}

/** La liste après un clic sur la case : ajoute ou retire le marché, sans doublon. */
export function basculerComplete(actuels: string[], marche: string, complete: boolean): string[] {
  const sans = actuels.filter(m => m !== marche)
  return complete ? [...sans, marche].slice(0, MARCHES_MAX) : sans
}

/** Erreur « relation ou colonne absente » (migration pas appliquée) : 42P01 / 42703 / P2021 / P2022. */
export function estAbsente(err: unknown, nom: string): boolean {
  if (!err || typeof err !== 'object') return false
  const code = (err as { code?: unknown }).code
  const message = String((err as { message?: unknown }).message ?? '')
  if (code === 'P2021' || code === 'P2022') return true
  return message.includes(nom) && /does not exist|42P01|42703/.test(message)
}
