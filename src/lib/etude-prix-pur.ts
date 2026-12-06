// L'étude de prix (06/12/2026, lot 3 du journal du jour). Le modèle que Brice
// suivait dans Notion pour apprendre à observer et préparer sa semaine, du plus
// haut au plus bas : 3M, 1M, 1W, 1D, Market Structure (H4 à H1), Snapshot News,
// Intraday Session (M30 à M1). Chaque bloc : 1 à 3 captures (graphique annoté
// dans TradingView), puis une phrase de lecture SOUS les images. Un bloc vide
// peut rester vide.
//
// Rien de neuf en base : une étude est une Note (source « etude-prix », titre
// « Étude de prix NQ du 06/12/2026 », createdAt = le jour à midi UTC) et ses
// blocs sont des Message ordinaires (type « text » pour la phrase, « image »
// pour une capture, content = l'adresse de l'image comme pour le Carnet).
// L'étape d'un bloc se lit dans Message.extensionMessageId
// (« etude-prix:<étape>:phrase » ou « etude-prix:<étape>:capture »), sinon dans
// sa place : order = rang de l'étape × 100 + 1 à 99 pour les captures, + 50
// pour la phrase. La page d'une note affiche donc l'étude dans l'ordre, la
// phrase sous les captures.
//
// Module PUR : aucune base, aucun réseau. Testé par scripts/verifier-etude-prix.mjs.

import { SOURCE_ETUDE, jourParis } from './journal-du-jour-pur'

export { SOURCE_ETUDE }
export const CAPTURES_MAX = 3
export const PHRASE_MAX = 1000
export const MARCHE_MAX = 24

export interface EtapeEtude {
  /** La clé stable de l'étape (dans extensionMessageId). */
  cle: string
  /** Le nom affiché, en anglais comme dans le modèle de Brice. */
  titre: string
  /** La précision sous le nom. */
  detail: string
  /** L'exemple du champ de la phrase. */
  exemple: string
}

export const ETAPES_ETUDE: readonly EtapeEtude[] = [
  { cle: '3M', titre: '3M', detail: '3 Month chart', exemple: 'Ce que tu lis sur ce graphique, en une phrase.' },
  { cle: '1M', titre: '1M', detail: 'Monthly', exemple: 'Ce que tu lis sur ce graphique, en une phrase.' },
  { cle: '1W', titre: '1W', detail: 'Weekly', exemple: 'Ce que tu lis sur ce graphique, en une phrase.' },
  { cle: '1D', titre: '1D', detail: 'Daily', exemple: 'Ce que tu lis sur ce graphique, en une phrase.' },
  { cle: 'structure', titre: 'Market Structure', detail: 'H4 à H1', exemple: 'Ce que tu lis sur ce graphique, en une phrase.' },
  { cle: 'news', titre: 'Snapshot News', detail: 'Le calendrier économique', exemple: 'Ex. : Bank holiday, no news.' },
  { cle: 'intraday', titre: 'Intraday Session', detail: 'M30 à M1', exemple: 'Ce que tu lis sur ce graphique, en une phrase.' },
] as const

export const rangEtape = (cle: string) => ETAPES_ETUDE.findIndex(e => e.cle === cle)

export type RoleBloc = 'phrase' | 'capture'

/** L'identifiant stable d'un bloc d'étude (Message.extensionMessageId). */
export const idBlocEtude = (cle: string, role: RoleBloc) => `${SOURCE_ETUDE}:${cle}:${role}`

/** La place d'un bloc dans la note : la phrase après les captures de son étape. */
export function ordreBloc(cle: string, role: RoleBloc, n = 0): number {
  const i = rangEtape(cle)
  if (i < 0) throw new Error(`Étape inconnue : ${cle}`)
  return i * 100 + (role === 'phrase' ? 50 : 1 + Math.min(Math.max(n, 0), 48))
}

/** L'étape et le rôle d'un bloc : par son identifiant, sinon par sa place et son type. null si hors modèle. */
export function etapeDuBloc(m: { extensionMessageId?: string | null; order: number; type: string }): { cle: string; role: RoleBloc } | null {
  const id = /^etude-prix:([a-zA-Z0-9]+):(phrase|capture)$/.exec(m.extensionMessageId ?? '')
  if (id && rangEtape(id[1]) >= 0) return { cle: id[1], role: id[2] as RoleBloc }
  if (!Number.isInteger(m.order) || m.order < 0) return null
  const etape = ETAPES_ETUDE[Math.floor(m.order / 100)]
  if (!etape) return null
  const reste = m.order % 100
  if (m.type === 'text' && reste === 50) return { cle: etape.cle, role: 'phrase' }
  if (m.type === 'image' && reste >= 1 && reste < 50) return { cle: etape.cle, role: 'capture' }
  return null
}

// ── Marché et titre ────────────────────────────────────────────────────────

/** Le marché saisi, propre (« nq » -> « NQ »), ou null s'il est vide ou illisible. */
export function marcheSaisi(v: unknown): string | null {
  if (typeof v !== 'string') return null
  const t = v.trim().toUpperCase().replace(/\s+/g, ' ')
  if (!t || t === 'SANS MARCHÉ') return null
  if (t.length > MARCHE_MAX || !/^[A-Z0-9][A-Z0-9_.!:/ -]*$/.test(t)) return null
  return t
}

const jourFr = (jour: string) => `${jour.slice(8, 10)}/${jour.slice(5, 7)}/${jour.slice(0, 4)}`

/** Le titre de la note d'une étude : « Étude de prix NQ du 06/12/2026 ». */
export const titreEtude = (jour: string, marche: string | null) =>
  `Étude de prix ${marche ? `${marche} ` : ''}du ${jourFr(jour)}`

/** Le marché relu du titre d'une étude, null s'il n'y en a pas. */
export function marcheDuTitre(titre: string): string | null {
  const m = /^Étude de prix (.+) du \d{2}\/\d{2}\/\d{4}$/u.exec(titre.trim())
  return m ? marcheSaisi(m[1]) : null
}

/** Le createdAt d'une étude : midi UTC, toujours le même jour à Paris. */
export const instantEtude = (jour: string) => `${jour}T12:00:00.000Z`

export const estEtude = (n: { source?: string | null }) => n.source === SOURCE_ETUDE

// ── Texte de la phrase ─────────────────────────────────────────────────────

const ECHAPPER: Record<string, string> = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }

/** La phrase en HTML de bloc (comme le Carnet) : « <p>…</p> », sauts de ligne en <br>. Vide : ''. */
export function phraseEnHtml(texte: string): string {
  const t = texte.replace(/\r\n?/g, '\n').trim().slice(0, PHRASE_MAX)
  if (!t) return ''
  return `<p>${t.replace(/[&<>"']/g, c => ECHAPPER[c]).replace(/\n/g, '<br>')}</p>`
}

/** Le texte d'un bloc HTML, sans balise. */
export function texteDeHtml(html: string): string {
  return html
    .replace(/<br\s*\/?>/gi, '\n').replace(/<\/(p|div|li|h[1-6])>/gi, '\n').replace(/<[^>]*>/g, '')
    .replace(/&nbsp;/g, ' ').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&amp;/g, '&')
    .replace(/\n{3,}/g, '\n\n').trim()
}

// ── Captures ───────────────────────────────────────────────────────────────

/**
 * Une adresse de capture acceptée : une image du membre dans le stockage du
 * Journal (celle que rend POST /api/notes/[id]/messages/upload), rien d'autre.
 */
export function captureAcceptee(url: unknown, base: string, userId: string): url is string {
  if (typeof url !== 'string' || url.length > 1024 || !base) return false
  const prefixe = `${base.replace(/\/+$/, '')}/storage/v1/object/public/extension-images/${userId}/images/`
  if (!url.startsWith(prefixe)) return false
  const fin = url.slice(prefixe.length)
  return /^[A-Za-z0-9._-]+$/.test(fin) && !fin.includes('..')
}

/** Le nom de fichier d'une capture envoyée : « etude-prix-<étape>-<instant>.<ext> ». */
export function nomCapture(cle: string, instant: number, mime: string): string {
  const ext = mime === 'image/png' ? 'png' : mime === 'image/webp' ? 'webp' : 'jpg'
  return `${SOURCE_ETUDE}-${cle.replace(/[^A-Za-z0-9]/g, '')}-${instant}.${ext}`
}

// ── Lecture d'une étude ────────────────────────────────────────────────────

export interface BlocEnBase {
  id: string
  type: string
  content: string
  order: number
  extensionMessageId: string | null
}

export interface NoteEtude {
  id: string
  title: string
  createdAt: string | null
  firstSyncAt: string
  messages: BlocEnBase[]
}

export interface EtapeRemplie extends EtapeEtude {
  numero: number
  phrase: string
  /** L'id du Message de la phrase, null tant qu'elle est vide. */
  phraseId: string | null
  captures: { id: string; url: string }[]
}

export interface Etude {
  id: string
  jour: string
  marche: string | null
  titre: string
  etapes: EtapeRemplie[]
  /** Les étapes qui ont au moins une capture ou une phrase. */
  remplies: number
}

export interface EtudeResume {
  id: string
  jour: string
  marche: string | null
  remplies: number
  total: number
}

/** L'étude d'une note : les 7 étapes dans l'ordre du modèle, vides ou non. */
export function lireEtude(n: NoteEtude): Etude {
  const etapes: EtapeRemplie[] = ETAPES_ETUDE.map((e, i) => ({ ...e, numero: i + 1, phrase: '', phraseId: null, captures: [] }))
  const parCle = new Map(etapes.map(e => [e.cle, e]))
  for (const m of [...n.messages].sort((a, b) => a.order - b.order)) {
    const place = etapeDuBloc(m)
    if (!place || !m.content.trim()) continue
    const e = parCle.get(place.cle)!
    if (place.role === 'phrase') {
      const t = texteDeHtml(m.content)
      if (t && !e.phraseId) { e.phrase = t; e.phraseId = m.id }
    } else if (e.captures.length < CAPTURES_MAX) {
      e.captures.push({ id: m.id, url: m.content })
    }
  }
  const jour = jourParis(n.createdAt ?? n.firstSyncAt) ?? n.firstSyncAt.slice(0, 10)
  return {
    id: n.id,
    jour,
    marche: marcheDuTitre(n.title),
    titre: n.title,
    etapes,
    remplies: etapes.filter(e => e.phrase || e.captures.length).length,
  }
}

export const resumeEtude = (e: Etude): EtudeResume =>
  ({ id: e.id, jour: e.jour, marche: e.marche, remplies: e.remplies, total: ETAPES_ETUDE.length })

/** La prochaine place libre pour une capture d'une étape (order), null si l'étape est pleine. */
export function placeCapture(e: Etude, cle: string, ordresPris: number[]): number | null {
  const etape = e.etapes.find(x => x.cle === cle)
  if (!etape || etape.captures.length >= CAPTURES_MAX) return null
  for (let k = 0; k < 49; k++) {
    const o = ordreBloc(cle, 'capture', k)
    if (!ordresPris.includes(o)) return o
  }
  return null
}
