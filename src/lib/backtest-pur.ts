// La série de backtest d'un concept (07/12/2026, lot 2 du chantier « méthode
// Notion de Brice »). Sa façon de backtester dans Notion (« ICT Backtest 2022 ») :
// un concept (« 13:30 Swing », « Power of 3 »), souvent tiré d'un épisode de
// formation, des « Notes : » (le résumé du cours), puis la série : des images
// numérotées 1, 2, 3... UNE IMAGE = UNE JOURNÉE, et sous chaque image son
// numéro et un verdict très court, positif ou négatif (« No trade »,
// « Pas d'opportunité », une question à soi-même), un lien TradingView
// facultatif. Les jours sans trade restent : c'est le volume du même motif qui
// apprend. Variante : les MÊMES journées sur une seconde unité de temps
// (5 min puis 1 min), avec un commentaire qui compare. Pas de score, pas de R,
// pas de stats.
//
// Rien de neuf en base : une série est une Note (source « backtest ») ;
// Note.cours = { backtest: { tagId, concept, unites } }, SANS adresse : lireCours
// le refuse, la série ne se range jamais comme note de leçon. Ses blocs sont des
// Message ordinaires (« text » pour un texte ou un lien, « image » pour une
// capture, content = l'adresse de l'image). Le bloc se lit dans
// Message.extensionMessageId :
//   « backtest:<notes|episode|video|comparaison>:texte|lien »,
//   « backtest:j<jour>u<unité>:capture|verdict|lien » (unité 0 ou 1),
// sinon dans sa place (order) : 1 notes, 2 épisode, 3 vidéo, 9000 comparaison ;
// journée n, unité u : n × 100 + u × 50 + 1 à 39 captures, + 40 verdict,
// + 45 lien. La page de la note se lit donc dans l'ordre.
// Les images des « Notes : » (import Notion, 07/12/2026) : places 4 à 99, une
// capture à 4 + 2k et sa légende (texte) à 5 + 2k, identifiant « notion:<id
// du bloc> » (« :legende » pour la légende) ; hors de ce préfixe, ces places
// restent hors modèle.
// Chaque capture porte le tag du concept (MessageTag) : la galerie du concept
// (/concepts/<tagId>, « Ce que tu as vu ») la montre sans rien de plus.
//
// Module PUR : aucune base, aucun réseau. Testé par scripts/verifier-backtest.mjs.

import { SOURCE_BACKTEST } from './journal-du-jour-pur'
import { texteDeHtml } from './etude-prix-pur'
import { UNITES, lienEnHtml, lienSaisi, titreSaisi, uniteValide } from './devoir-pur'

export { SOURCE_BACKTEST, UNITES, lienSaisi, titreSaisi, uniteValide }

export const JOURS_MAX = 60
export const CAPTURES_MAX_JOUR = 3
export const VERDICT_MAX = 300
export const TEXTE_MAX = 4000
export const UNITE_DEFAUT = '5 min'
export const UNITE_VARIANTE_DEFAUT = '1 min'

/** Les verdicts que Brice écrivait le plus, proposés sous le champ (jamais imposés). */
export const VERDICTS_PROPOSES = ['No trade', 'Pas d\'opportunité', 'No displacement, No trade', 'Facilement repérable'] as const

// ── Les blocs ──────────────────────────────────────────────────────────────

export const BLOCS_TEXTE = { notes: 1, episode: 2, video: 3, comparaison: 9000 } as const
export type BlocTexte = keyof typeof BLOCS_TEXTE
export const estBlocTexte = (v: unknown): v is BlocTexte => typeof v === 'string' && Object.hasOwn(BLOCS_TEXTE, v)

export type RoleTexte = 'texte' | 'lien'
export type RoleJour = 'capture' | 'verdict' | 'lien'
export type ChampJour = 'verdict' | 'lien'

const roleTexte = (b: BlocTexte): RoleTexte => (b === 'video' ? 'lien' : 'texte')

export const jourValide = (v: unknown): v is number => typeof v === 'number' && Number.isInteger(v) && v >= 1 && v <= JOURS_MAX
export const uniteIndexValide = (v: unknown): v is 0 | 1 => v === 0 || v === 1

/** L'identifiant stable d'un bloc texte (Message.extensionMessageId). */
export const idBlocTexte = (cle: BlocTexte) => `${SOURCE_BACKTEST}:${cle}:${roleTexte(cle)}`
/** L'identifiant stable d'un bloc d'une journée. */
export const idBlocJour = (jour: number, u: 0 | 1, role: RoleJour) => `${SOURCE_BACKTEST}:j${jour}u${u}:${role}`

/** La place d'un bloc d'une journée dans la note. */
export function ordreBlocJour(jour: number, u: 0 | 1, role: RoleJour, n = 0): number {
  if (!jourValide(jour)) throw new Error(`Journée hors série : ${jour}`)
  const base = jour * 100 + u * 50
  if (role === 'verdict') return base + 40
  if (role === 'lien') return base + 45
  return base + 1 + Math.min(Math.max(n, 0), 38)
}

/** Les images des notes du concept : places 4 à 99 (capture paire, légende juste après). */
export const NOTES_PLACE_MIN = 4
export const NOTES_PLACE_MAX = 99
export const CAPTURES_NOTES_MAX = Math.floor((NOTES_PLACE_MAX - NOTES_PLACE_MIN + 1) / 2)
export const ordreCaptureNotes = (rang: number) => NOTES_PLACE_MIN + 2 * rang
export const ordreLegendeNotes = (rang: number) => NOTES_PLACE_MIN + 2 * rang + 1

export type PlaceBloc =
  | { type: 'texte'; cle: BlocTexte }
  | { type: 'jour'; jour: number; u: 0 | 1; role: RoleJour }
  | { type: 'notes'; rang: number; role: 'capture' | 'legende' }

/** Le bloc d'un message : par son identifiant, sinon par sa place et son type. null si hors modèle. */
export function blocDuMessage(m: { extensionMessageId?: string | null; order: number; type: string }): PlaceBloc | null {
  const ext = m.extensionMessageId ?? ''
  const t = /^backtest:([a-z]+):(texte|lien)$/.exec(ext)
  if (t) {
    const [, cle, role] = t
    return estBlocTexte(cle) && role === roleTexte(cle) ? { type: 'texte', cle } : null
  }
  const j = /^backtest:j(\d{1,3})u([01]):(capture|verdict|lien)$/.exec(ext)
  if (j) {
    const jour = Number(j[1])
    if (!jourValide(jour)) return null
    const role = j[3] as RoleJour
    if ((role === 'capture') !== (m.type === 'image')) return null
    return { type: 'jour', jour, u: Number(j[2]) as 0 | 1, role }
  }
  if (!Number.isInteger(m.order) || m.order < 0) return null
  for (const [cle, o] of Object.entries(BLOCS_TEXTE) as [BlocTexte, number][]) {
    if (m.order === o) return m.type === 'text' ? { type: 'texte', cle } : null
  }
  if (ext.startsWith('notion:') && m.order >= NOTES_PLACE_MIN && m.order <= NOTES_PLACE_MAX) {
    const r = m.order - NOTES_PLACE_MIN
    const rang = Math.floor(r / 2)
    if (r % 2 === 0) return m.type === 'image' ? { type: 'notes', rang, role: 'capture' } : null
    return m.type === 'text' ? { type: 'notes', rang, role: 'legende' } : null
  }
  const jour = Math.floor(m.order / 100)
  if (!jourValide(jour)) return null
  const reste = m.order % 100
  const u = (reste >= 50 ? 1 : 0) as 0 | 1
  const r = reste - u * 50
  if (m.type === 'image' && r >= 1 && r < 40) return { type: 'jour', jour, u, role: 'capture' }
  if (m.type === 'text' && r === 40) return { type: 'jour', jour, u, role: 'verdict' }
  if (m.type === 'text' && r === 45) return { type: 'jour', jour, u, role: 'lien' }
  return null
}

// ── Réglages (Note.cours) ──────────────────────────────────────────────────

export interface ReglagesSerie {
  tagId: string | null
  concept: string
  /** Une unité, ou deux quand les mêmes journées sont loggées sur une seconde unité. */
  unites: string[]
}

/** Les unités reçues ou relues : 1 ou 2, connues, distinctes ; sinon null. */
export function unitesSaisies(v: unknown): string[] | null {
  if (!Array.isArray(v) || v.length < 1 || v.length > 2) return null
  if (!v.every(uniteValide)) return null
  if (v.length === 2 && v[0] === v[1]) return null
  return [...v]
}

/** Le Note.cours d'une série (sans adresse : aucune autre lecture du cours ne le prend). */
export const coursDeLaSerie = (tagId: string, concept: string, unites: string[] = [UNITE_DEFAUT]) =>
  ({ backtest: { tagId, concept, unites } })

/** Les réglages d'une série relus de Note.cours, avec l'unité par défaut. */
export function reglagesDuCours(cours: unknown): ReglagesSerie {
  const o = cours && typeof cours === 'object' && !Array.isArray(cours) ? (cours as Record<string, unknown>) : {}
  const b = o.backtest && typeof o.backtest === 'object' && !Array.isArray(o.backtest) ? (o.backtest as Record<string, unknown>) : {}
  return {
    tagId: typeof b.tagId === 'string' && /^[A-Za-z0-9-]{1,64}$/.test(b.tagId) ? b.tagId : null,
    concept: titreSaisi(b.concept) ?? 'Concept',
    unites: unitesSaisies(b.unites) ?? [UNITE_DEFAUT],
  }
}

/** Le titre d'une série neuve. */
export const titreSerie = (concept: string) => `Backtest ${concept}`.slice(0, 200)

// ── Lecture d'une série ────────────────────────────────────────────────────

export interface BlocEnBase {
  id: string
  type: string
  content: string
  order: number
  extensionMessageId: string | null
}

export interface NoteSerie {
  id: string
  title: string
  cours: unknown
  messages: BlocEnBase[]
}

export interface TexteSerie { texte: string; id: string | null }

export interface CaseJour {
  captures: { id: string; url: string }[]
  verdict: string
  verdictId: string | null
  lien: string
  lienId: string | null
}

export interface JourSerie {
  numero: number
  /** Index = l'unité (0 la première, 1 la variante) ; toujours deux cases. */
  cases: [CaseJour, CaseJour]
}

export interface Serie extends ReglagesSerie {
  id: string
  titre: string
  notes: TexteSerie
  episode: TexteSerie
  video: TexteSerie
  comparaison: TexteSerie
  /** Les images des notes du concept (import Notion), dans l'ordre, avec leur légende. */
  capturesNotes: { id: string; url: string; legende: string }[]
  /** Les journées qui ont quelque chose, dans l'ordre des numéros. */
  jours: JourSerie[]
}

export interface ResumeSerie {
  id: string
  titre: string
  tagId: string | null
  unites: string[]
  jours: number
  /** La première capture de la série, pour la vignette. */
  apercu: string | null
}

const caseVide = (): CaseJour => ({ captures: [], verdict: '', verdictId: null, lien: '', lienId: null })

const caseRemplie = (c: CaseJour) => c.captures.length > 0 || !!c.verdict || !!c.lien

/** La série d'une note : l'en-tête, les journées dans l'ordre, la comparaison. */
export function lireSerie(n: NoteSerie): Serie {
  const reglages = reglagesDuCours(n.cours)
  const textes: Record<BlocTexte, TexteSerie> = {
    notes: { texte: '', id: null }, episode: { texte: '', id: null }, video: { texte: '', id: null }, comparaison: { texte: '', id: null },
  }
  const parJour = new Map<number, JourSerie>()
  const jourDe = (numero: number) => {
    let j = parJour.get(numero)
    if (!j) { j = { numero, cases: [caseVide(), caseVide()] }; parJour.set(numero, j) }
    return j
  }
  const notesParRang = new Map<number, { id: string; url: string; legende: string }>()
  const legendesNotes = new Map<number, string>()
  for (const m of [...n.messages].sort((a, b) => a.order - b.order)) {
    const place = blocDuMessage(m)
    if (!place || !m.content.trim()) continue
    if (place.type === 'notes') {
      if (place.role === 'capture') { if (!notesParRang.has(place.rang)) notesParRang.set(place.rang, { id: m.id, url: m.content.trim(), legende: '' }) }
      else if (!legendesNotes.has(place.rang)) legendesNotes.set(place.rang, texteDeHtml(m.content))
      continue
    }
    if (place.type === 'texte') {
      const t = textes[place.cle]
      const lu = texteDeHtml(m.content)
      if (lu && !t.id) { t.texte = lu; t.id = m.id }
      continue
    }
    const c = jourDe(place.jour).cases[place.u]
    if (place.role === 'capture') {
      if (c.captures.length < CAPTURES_MAX_JOUR) c.captures.push({ id: m.id, url: m.content.trim() })
    } else {
      const lu = texteDeHtml(m.content)
      if (!lu) continue
      if (place.role === 'verdict' && !c.verdictId) { c.verdict = lu; c.verdictId = m.id }
      if (place.role === 'lien' && !c.lienId) { c.lien = lu; c.lienId = m.id }
    }
  }
  const jours = [...parJour.values()]
    .filter(j => j.cases.some(caseRemplie))
    .sort((a, b) => a.numero - b.numero)
  return {
    id: n.id,
    titre: n.title,
    ...reglages,
    notes: textes.notes,
    episode: textes.episode,
    video: textes.video,
    comparaison: textes.comparaison,
    capturesNotes: [...notesParRang.entries()].sort((a, b) => a[0] - b[0]).map(([rang, c]) => ({ ...c, legende: legendesNotes.get(rang) ?? '' })),
    jours,
  }
}

export const resumeSerie = (s: Serie): ResumeSerie => ({
  id: s.id,
  titre: s.titre,
  tagId: s.tagId,
  unites: s.unites,
  jours: s.jours.length,
  apercu: s.jours.flatMap(j => j.cases.flatMap(c => c.captures))[0]?.url ?? null,
})

/** Le numéro de la prochaine journée (après la dernière), null si la série est pleine. */
export function prochainJour(s: Serie): number | null {
  const dernier = s.jours.reduce((m, j) => Math.max(m, j.numero), 0)
  return dernier + 1 <= JOURS_MAX ? dernier + 1 : null
}

/** La place libre pour une capture d'une journée et d'une unité (order), null si la case est pleine. */
export function placeCapture(s: Serie, jour: number, u: 0 | 1, ordresPris: number[]): number | null {
  if (!jourValide(jour)) return null
  const c = s.jours.find(j => j.numero === jour)?.cases[u]
  if (c && c.captures.length >= CAPTURES_MAX_JOUR) return null
  for (let k = 0; k < 39; k++) {
    const o = ordreBlocJour(jour, u, 'capture', k)
    if (!ordresPris.includes(o)) return o
  }
  return null
}

// ── Écritures ──────────────────────────────────────────────────────────────

export interface Ecriture { ordre: number; html: string; idExt: string }

const ECHAPPER: Record<string, string> = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }

/** Un texte en HTML de bloc (comme la phrase de l'étude de prix, mais plus long : les notes du cours). Vide : ''. */
export function texteEnHtml(texte: string, max = TEXTE_MAX): string {
  const t = texte.replace(/\r\n?/g, '\n').trim().slice(0, max)
  if (!t) return ''
  return `<p>${t.replace(/[&<>"']/g, c => ECHAPPER[c]).replace(/\n/g, '<br>')}</p>`
}

/** Un bloc texte (notes, épisode, vidéo, comparaison) à écrire. null si refusé ; html vide = retirer. */
export function ecritureTexte(cle: unknown, valeur: unknown): Ecriture | null {
  if (!estBlocTexte(cle) || typeof valeur !== 'string' || valeur.length > TEXTE_MAX * 2) return null
  if (roleTexte(cle) === 'lien') {
    if (valeur.trim() && !lienSaisi(valeur)) return null
    return { ordre: BLOCS_TEXTE[cle], html: lienEnHtml(valeur), idExt: idBlocTexte(cle) }
  }
  return { ordre: BLOCS_TEXTE[cle], html: texteEnHtml(valeur), idExt: idBlocTexte(cle) }
}

/** Le verdict ou le lien TradingView d'une journée à écrire. null si refusé ; html vide = retirer. */
export function ecritureJour(jour: unknown, u: unknown, champ: unknown, valeur: unknown): Ecriture | null {
  if (!jourValide(jour) || !uniteIndexValide(u) || typeof valeur !== 'string' || valeur.length > TEXTE_MAX) return null
  if (champ === 'lien') {
    if (valeur.trim() && !lienSaisi(valeur)) return null
    return { ordre: ordreBlocJour(jour, u, 'lien'), html: lienEnHtml(valeur), idExt: idBlocJour(jour, u, 'lien') }
  }
  if (champ === 'verdict') {
    const v = valeur.replace(/\s+/g, ' ').trim().slice(0, VERDICT_MAX)
    return { ordre: ordreBlocJour(jour, u, 'verdict'), html: texteEnHtml(v, VERDICT_MAX), idExt: idBlocJour(jour, u, 'verdict') }
  }
  return null
}

/** L'id du Message déjà posé pour un bloc texte. */
export function idDuTexte(s: Serie, cle: BlocTexte): string | null {
  return s[cle].id
}

/** L'id du Message déjà posé pour le verdict ou le lien d'une journée. */
export function idDuChampJour(s: Serie, jour: number, u: 0 | 1, champ: ChampJour): string | null {
  const c = s.jours.find(j => j.numero === jour)?.cases[u]
  if (!c) return null
  return champ === 'verdict' ? c.verdictId : c.lienId
}

/** La capture fait-elle partie de la série ? (avant de la retirer) */
export const captureDeLaSerie = (s: Serie, blocId: string) =>
  s.jours.some(j => j.cases.some(c => c.captures.some(x => x.id === blocId))) || s.capturesNotes.some(x => x.id === blocId)

// ── Captures ───────────────────────────────────────────────────────────────

/** Le nom de fichier d'une capture envoyée : « backtest-j<jour>u<unité>-<instant>.<ext> ». */
export function nomCaptureBacktest(jour: number, u: 0 | 1, instant: number, mime: string): string {
  const ext = mime === 'image/png' ? 'png' : mime === 'image/webp' ? 'webp' : 'jpg'
  return `${SOURCE_BACKTEST}-j${Math.trunc(jour) || 0}u${u}-${Math.trunc(instant)}.${ext}`
}

// ── La galerie du concept ──────────────────────────────────────────────────

/** L'adresse de la série dans le Journal. */
export const lienSerie = (tagId: string, id: string) =>
  `/concepts/${encodeURIComponent(tagId)}/backtest/${encodeURIComponent(id)}`

/**
 * La légende de chaque capture de la série dans la galerie du concept :
 * « 3 · 5 min · No trade » (le numéro de la journée, l'unité, le verdict).
 * Clé = l'id du Message de la capture.
 */
export function legendesDeLaSerie(s: Serie): Map<string, string> {
  const out = new Map<string, string>()
  for (const x of s.capturesNotes) out.set(x.id, ['Notes', x.legende].filter(Boolean).join(' · '))
  for (const j of s.jours) {
    j.cases.forEach((c, u) => {
      const unite = s.unites[u] ?? (u === 0 ? UNITE_DEFAUT : UNITE_VARIANTE_DEFAUT)
      const legende = [String(j.numero), unite, c.verdict].filter(Boolean).join(' · ')
      for (const x of c.captures) out.set(x.id, legende)
    })
  }
  return out
}
