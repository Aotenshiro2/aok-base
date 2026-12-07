// Le rejeu d'une position (07/12/2026, lot 5 du chantier « méthode Notion de
// Brice »). Sa façon d'analyser une position dans Notion (« Exemple analyse
// position ») : une suite de captures TradingView de la MÊME position, prises
// dans l'ordre du temps, mêmes zones et mêmes niveaux, une bougie de plus à
// chaque image ; et très peu de texte : son état d'esprit et la qualité du setup
// (rapidement). Une courte phrase par capture (contexte, niveau, attente, plan
// de sortie : breakeven, TP) est un plus, jamais une obligation.
//
// Le rejeu s'ouvre depuis le trade (fiche « Mes trades », bloc Capture) : il est
// rattaché au trade du Carnet (TradeSegment.id) et à sa séance, un seul rejeu
// par trade. La qualité du setup reprend l'échelle A/B/C des jugements.
//
// Rien de neuf en base : un rejeu est une Note (source « rejeu ») ;
// Note.cours = { rejeu: { tradeRef, seanceId, instrument, ordre, jour } }, SANS
// adresse : lireCours le refuse, le rejeu ne se range jamais comme note de leçon.
// Ses blocs sont des Message ordinaires (« text » pour un texte, « image » pour
// une capture, content = l'adresse de l'image). Le bloc se lit dans
// Message.extensionMessageId :
//   « rejeu:<etat|mots|qualite|setup>:texte »,
//   « rejeu:e<étape>:capture|phrase »,
// sinon dans sa place (order) : 1 état d'esprit, 2 mots d'un clic, 3 qualité,
// 4 phrase sur le setup ; étape n : n × 100 + 1 la capture, + 50 la phrase.
// La page de la note se lit donc dans l'ordre. Les captures du rejeu ne portent
// PAS de tradeRef : elles ne se mêlent pas aux captures de la séance.
//
// Module PUR : aucune base, aucun réseau. Testé par scripts/verifier-rejeu.mjs.

import { SOURCE_REJEU } from './journal-du-jour-pur'
import { texteDeHtml } from './etude-prix-pur'
import { GRADES_CLASSEMENT } from './trades-a-classer-pur'
import { urlDeCapture } from './synthese-trades-pur'

export { SOURCE_REJEU }

export const ETAPES_MAX = 40
export const PHRASE_MAX = 300
export const ETAT_MAX = 1000
export const INSTRUMENT_MAX = 24

/** Les mots d'un clic pour l'état d'esprit (jamais imposés ; le texte reste libre). */
export const MOTS_ETAT = ['Calme', 'Patient', 'Confiant', 'Hésitant', 'Impatient', 'FOMO', 'Fatigué', 'Revanchard'] as const
/** La qualité du setup en un clic : l'échelle des jugements, sans les nuances. */
export const QUALITES = ['A', 'B', 'C'] as const

// ── Les blocs ──────────────────────────────────────────────────────────────

export const BLOCS_TEXTE = { etat: 1, mots: 2, qualite: 3, setup: 4 } as const
export type BlocTexte = keyof typeof BLOCS_TEXTE
export const estBlocTexte = (v: unknown): v is BlocTexte => typeof v === 'string' && Object.hasOwn(BLOCS_TEXTE, v)
export type RoleEtape = 'capture' | 'phrase'

export const etapeValide = (v: unknown): v is number => typeof v === 'number' && Number.isInteger(v) && v >= 1 && v <= ETAPES_MAX

/** L'identifiant stable d'un bloc texte (Message.extensionMessageId). */
export const idBlocTexte = (cle: BlocTexte) => `${SOURCE_REJEU}:${cle}:texte`
/** L'identifiant stable d'un bloc d'une étape. */
export const idBlocEtape = (n: number, role: RoleEtape) => `${SOURCE_REJEU}:e${n}:${role}`

/** La place d'un bloc d'une étape dans la note. */
export function ordreEtape(n: number, role: RoleEtape): number {
  if (!etapeValide(n)) throw new Error(`Étape hors rejeu : ${n}`)
  return n * 100 + (role === 'phrase' ? 50 : 1)
}

export type PlaceBloc = { type: 'texte'; cle: BlocTexte } | { type: 'etape'; n: number; role: RoleEtape }

/** Le bloc d'un message : par son identifiant, sinon par sa place et son type. null si hors modèle. */
export function blocDuMessage(m: { extensionMessageId?: string | null; order: number; type: string }): PlaceBloc | null {
  const ext = m.extensionMessageId ?? ''
  const t = /^rejeu:([a-z]+):texte$/.exec(ext)
  if (t) return estBlocTexte(t[1]) && m.type === 'text' ? { type: 'texte', cle: t[1] } : null
  const e = /^rejeu:e(\d{1,3}):(capture|phrase)$/.exec(ext)
  if (e) {
    const n = Number(e[1])
    const role = e[2] as RoleEtape
    if (!etapeValide(n) || (role === 'capture') !== (m.type === 'image')) return null
    return { type: 'etape', n, role }
  }
  if (!Number.isInteger(m.order) || m.order < 0) return null
  for (const [cle, o] of Object.entries(BLOCS_TEXTE) as [BlocTexte, number][]) {
    if (m.order === o) return m.type === 'text' ? { type: 'texte', cle } : null
  }
  const n = Math.floor(m.order / 100)
  if (!etapeValide(n)) return null
  const r = m.order % 100
  if (m.type === 'image' && r === 1) return { type: 'etape', n, role: 'capture' }
  if (m.type === 'text' && r === 50) return { type: 'etape', n, role: 'phrase' }
  return null
}

// ── Réglages (Note.cours) ──────────────────────────────────────────────────

export interface ReglagesRejeu {
  /** TradeSegment.id du trade rejoué. */
  tradeRef: string | null
  /** La note de la séance du Carnet qui porte le trade. */
  seanceId: string | null
  instrument: string | null
  /** « Trade 2 » de la séance. */
  ordre: number | null
  /** AAAA-MM-JJ, le jour du trade (heure de Paris). */
  jour: string | null
}

const ID_VALIDE = /^[A-Za-z0-9_-]{1,64}$/
export const idValide = (v: unknown): v is string => typeof v === 'string' && ID_VALIDE.test(v)

/** L'instrument tapé dans le Carnet, propre et court ; null sinon. */
export function instrumentSaisi(v: unknown): string | null {
  if (typeof v !== 'string') return null
  const t = v.replace(/\s+/g, ' ').trim().slice(0, INSTRUMENT_MAX)
  return t || null
}

/** Le Note.cours d'un rejeu (sans adresse : aucune autre lecture du cours ne le prend). */
export const coursDuRejeu = (r: ReglagesRejeu) => ({ rejeu: { ...r } })

/** Les réglages d'un rejeu relus de Note.cours. */
export function reglagesDuCours(cours: unknown): ReglagesRejeu {
  const o = cours && typeof cours === 'object' && !Array.isArray(cours) ? (cours as Record<string, unknown>) : {}
  const r = o.rejeu && typeof o.rejeu === 'object' && !Array.isArray(o.rejeu) ? (o.rejeu as Record<string, unknown>) : {}
  return {
    tradeRef: idValide(r.tradeRef) ? r.tradeRef : null,
    seanceId: idValide(r.seanceId) ? r.seanceId : null,
    instrument: instrumentSaisi(r.instrument),
    ordre: typeof r.ordre === 'number' && Number.isInteger(r.ordre) && r.ordre >= 1 && r.ordre <= 999 ? r.ordre : null,
    jour: typeof r.jour === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(r.jour) ? r.jour : null,
  }
}

/** Le jour (AAAA-MM-JJ) d'un instant, à l'heure de Paris. */
export function jourDeParis(ms: number): string | null {
  if (!Number.isFinite(ms)) return null
  const p = new Intl.DateTimeFormat('fr-CA', { timeZone: 'Europe/Paris', year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date(ms))
  return /^\d{4}-\d{2}-\d{2}$/.test(p) ? p : null
}

/** « 06/12/2026 ». */
export const jourLisible = (jour: string) => jour.split('-').reverse().join('/')

/** Le titre d'un rejeu neuf : « Rejeu NQ1! du 06/12/2026 ». */
export function titreRejeu(instrument: string | null, jour: string | null): string {
  return ['Rejeu', instrument ?? 'de la position', jour ? `du ${jourLisible(jour)}` : ''].filter(Boolean).join(' ').slice(0, 200)
}

/** Un titre saisi : une ligne, 200 caractères au plus ; null si vide. */
export function titreSaisi(v: unknown): string | null {
  if (typeof v !== 'string') return null
  const t = v.replace(/\s+/g, ' ').trim().slice(0, 200)
  return t || null
}

/**
 * Le trade dans Note.trades de sa séance : le segment d'id tradeRef, sa place
 * (« Trade 2 »), son instrument et son jour. null s'il n'y est pas.
 */
export function tradeDeLaSeance(trades: unknown, tradeRef: string): { ordre: number; instrument: string | null; jour: string | null } | null {
  if (!Array.isArray(trades)) return null
  const i = trades.findIndex(t => !!t && typeof t === 'object' && (t as Record<string, unknown>).id === tradeRef)
  if (i < 0) return null
  const t = trades[i] as Record<string, unknown>
  const instant = typeof t.dateEntree === 'number' ? t.dateEntree : typeof t.startedAt === 'number' ? t.startedAt : NaN
  return { ordre: i + 1, instrument: instrumentSaisi(t.instrument), jour: jourDeParis(instant) }
}

// ── Lecture d'un rejeu ─────────────────────────────────────────────────────

export interface BlocEnBase {
  id: string
  type: string
  content: string
  order: number
  extensionMessageId: string | null
}

export interface NoteRejeu {
  id: string
  title: string
  cours: unknown
  messages: BlocEnBase[]
}

export interface TexteRejeu { texte: string; id: string | null }

export interface EtapeRejeu {
  numero: number
  capture: { id: string; url: string } | null
  phrase: string
  phraseId: string | null
}

export interface Rejeu extends ReglagesRejeu {
  id: string
  titre: string
  etat: TexteRejeu
  /** Les mots d'un clic posés, dans l'ordre de MOTS_ETAT. */
  mots: string[]
  motsId: string | null
  /** A, B ou C (ou une nuance des jugements : « B+ ») ; '' si pas encore notée. */
  qualite: string
  qualiteId: string | null
  setup: TexteRejeu
  /** Les étapes qui ont quelque chose, dans l'ordre. */
  etapes: EtapeRejeu[]
}

const SEPARATEUR_MOTS = ' · '

/** Les mots d'un clic relus d'un texte (« Calme · Patient ») : connus, sans doublon, dans l'ordre de la liste. */
export function motsDuTexte(texte: string): string[] {
  const lus = new Set(texte.split(/[·,\n]/).map(m => m.trim().toLowerCase()).filter(Boolean))
  return MOTS_ETAT.filter(m => lus.has(m.toLowerCase()))
}

/** La qualité saisie : une note de l'échelle des jugements (A+ à C-), sinon null. '' = retirer. */
export function qualiteSaisie(v: unknown): string | null {
  if (typeof v !== 'string') return null
  const t = v.trim().toUpperCase()
  if (!t) return ''
  return (GRADES_CLASSEMENT as readonly string[]).includes(t) ? t : null
}

/** Le rejeu d'une note : l'en-tête, les étapes dans l'ordre. */
export function lireRejeu(n: NoteRejeu): Rejeu {
  const reglages = reglagesDuCours(n.cours)
  const textes: Record<BlocTexte, TexteRejeu> = {
    etat: { texte: '', id: null }, mots: { texte: '', id: null }, qualite: { texte: '', id: null }, setup: { texte: '', id: null },
  }
  const parEtape = new Map<number, EtapeRejeu>()
  const etapeDe = (numero: number) => {
    let e = parEtape.get(numero)
    if (!e) { e = { numero, capture: null, phrase: '', phraseId: null }; parEtape.set(numero, e) }
    return e
  }
  for (const m of [...n.messages].sort((a, b) => a.order - b.order)) {
    const place = blocDuMessage(m)
    if (!place || !m.content.trim()) continue
    if (place.type === 'texte') {
      const t = textes[place.cle]
      const lu = texteDeHtml(m.content)
      if (lu && !t.id) { t.texte = lu; t.id = m.id }
      continue
    }
    const e = etapeDe(place.n)
    if (place.role === 'capture') {
      if (!e.capture) e.capture = { id: m.id, url: m.content.trim() }
    } else if (!e.phraseId) {
      const lu = texteDeHtml(m.content)
      if (lu) { e.phrase = lu; e.phraseId = m.id }
    }
  }
  const qualite = qualiteSaisie(textes.qualite.texte)
  return {
    id: n.id,
    titre: n.title,
    ...reglages,
    etat: textes.etat,
    mots: motsDuTexte(textes.mots.texte),
    motsId: textes.mots.id,
    qualite: qualite ?? '',
    qualiteId: textes.qualite.id,
    setup: textes.setup,
    etapes: [...parEtape.values()].filter(e => e.capture || e.phrase).sort((a, b) => a.numero - b.numero),
  }
}

/** Le numéro de la prochaine étape (après la dernière), null si le rejeu est plein. */
export function prochaineEtape(r: Rejeu): number | null {
  const dernier = r.etapes.reduce((m, e) => Math.max(m, e.numero), 0)
  return dernier + 1 <= ETAPES_MAX ? dernier + 1 : null
}

/** L'étape peut-elle recevoir une capture ? (une seule capture par étape) */
export function etapeLibre(r: Rejeu, n: number): boolean {
  if (!etapeValide(n)) return false
  return !r.etapes.find(e => e.numero === n)?.capture
}

/** La capture fait-elle partie du rejeu ? (avant de la retirer) */
export const captureDuRejeu = (r: Rejeu, blocId: string) => r.etapes.some(e => e.capture?.id === blocId)

// ── Écritures ──────────────────────────────────────────────────────────────

export interface Ecriture { ordre: number; html: string; idExt: string }

const ECHAPPER: Record<string, string> = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }

/** Un texte en HTML de bloc. Vide : ''. */
export function texteEnHtml(texte: string, max: number): string {
  const t = texte.replace(/\r\n?/g, '\n').trim().slice(0, max)
  if (!t) return ''
  return `<p>${t.replace(/[&<>"']/g, c => ECHAPPER[c]).replace(/\n/g, '<br>')}</p>`
}

const surUneLigne = (v: string, max: number) => v.replace(/\s+/g, ' ').trim().slice(0, max)

/**
 * Un bloc de l'en-tête à écrire. null si refusé ; html vide = retirer.
 * etat : texte libre ; mots : liste de mots d'un clic ; qualite : A/B/C ; setup : une phrase.
 */
export function ecritureTexte(cle: unknown, valeur: unknown): Ecriture | null {
  if (!estBlocTexte(cle)) return null
  const base = { ordre: BLOCS_TEXTE[cle], idExt: idBlocTexte(cle) }
  if (cle === 'mots') {
    if (!Array.isArray(valeur) || valeur.length > MOTS_ETAT.length || !valeur.every(v => typeof v === 'string')) return null
    const mots = motsDuTexte(valeur.join('\n'))
    if (mots.length !== new Set(valeur.map(v => v.trim().toLowerCase())).size) return null
    return { ...base, html: texteEnHtml(mots.join(SEPARATEUR_MOTS), 400) }
  }
  if (typeof valeur !== 'string' || valeur.length > ETAT_MAX * 2) return null
  if (cle === 'qualite') {
    const q = qualiteSaisie(valeur)
    if (q === null) return null
    return { ...base, html: texteEnHtml(q, 4) }
  }
  if (cle === 'setup') return { ...base, html: texteEnHtml(surUneLigne(valeur, PHRASE_MAX), PHRASE_MAX) }
  return { ...base, html: texteEnHtml(valeur, ETAT_MAX) }
}

/** La phrase d'une étape à écrire. null si refusée ; html vide = retirer. */
export function ecriturePhrase(n: unknown, valeur: unknown): Ecriture | null {
  if (!etapeValide(n) || typeof valeur !== 'string' || valeur.length > PHRASE_MAX * 4) return null
  return { ordre: ordreEtape(n, 'phrase'), html: texteEnHtml(surUneLigne(valeur, PHRASE_MAX), PHRASE_MAX), idExt: idBlocEtape(n, 'phrase') }
}

/** L'id du Message déjà posé pour un bloc de l'en-tête. */
export function idDuTexte(r: Rejeu, cle: BlocTexte): string | null {
  if (cle === 'mots') return r.motsId
  if (cle === 'qualite') return r.qualiteId
  return r[cle].id
}

/** L'id du Message déjà posé pour la phrase d'une étape. */
export const idDeLaPhrase = (r: Rejeu, n: number) => r.etapes.find(e => e.numero === n)?.phraseId ?? null

// ── Captures ───────────────────────────────────────────────────────────────

/** Le nom de fichier d'une capture envoyée : « rejeu-e<étape>-<instant>.<ext> ». */
export function nomCaptureRejeu(n: number, instant: number, mime: string): string {
  const ext = mime === 'image/png' ? 'png' : mime === 'image/webp' ? 'webp' : 'jpg'
  return `${SOURCE_REJEU}-e${Math.trunc(n) || 0}-${Math.trunc(instant)}.${ext}`
}

/**
 * Les captures du trade dans sa séance (Message image de tradeRef), dans
 * l'ordre de la note, sans doublon : le point de départ proposé d'un clic.
 */
export function capturesDuTrade(messages: { type: string; content: string; order: number; tradeRef: string | null }[], tradeRef: string): string[] {
  const vues = new Set<string>()
  return [...messages]
    .filter(m => m.type === 'image' && m.tradeRef === tradeRef)
    .sort((a, b) => a.order - b.order)
    .map(m => urlDeCapture(m.content))
    .filter((u): u is string => !!u && (vues.has(u) ? false : (vues.add(u), true)))
}

/** L'adresse du rejeu dans le Journal. */
export const lienRejeu = (id: string) => `/journal/rejeu/${encodeURIComponent(id)}`
/** La fiche du trade dans « Mes trades ». */
export const lienTrade = (tradeRef: string) => `/journal?trade=${encodeURIComponent(tradeRef)}`
