// Import des espaces Notion de Brice (07/12/2026, lot 7 du chantier « méthode
// Notion ») : « ICT Study 2022 » (ses notes d'épisodes du mentorship ICT 2022)
// et « ICT Backtest 2022 » (ses backtests rangés par épisode puis par concept),
// dans SON compte du Journal, avec les structures des lots déjà en ligne :
//   - chaque page « Episode NN » (et « Real Results ») = un épisode du cours
//     libre « ICT Mentorship 2022 » (lot 1, origine 'import_notion') et sa note
//     de cours (source 'import-notion', hors Carnet et hors calendrier),
//     rattachée par Note.cours.coursLibreId / episodeId comme le fait le lot 1 ;
//   - « Episode 15 Devoir » = un devoir (lot 4) rattaché à cette formation ;
//   - chaque toggle de concept de la page de backtest = une série (lot 2) sur
//     le tag du concept, une capture numérotée par journée, sa légende en
//     verdict, les sous-toggles 5min / 1min en variante, « Notes : » en texte.
//
// Idempotence : une note se retrouve par Note.extensionNoteId
// = « notion:<id de la page ou du toggle Notion> » ; un bloc d'une note de cours
// par Message.extensionMessageId = « notion:<id du bloc> » ; un bloc d'un devoir
// ou d'une série par la place que lui donne son lot (extensionMessageId du lot,
// et order pour les captures), calculée de façon déterministe depuis Notion.
// On ne crée que ce qui manque, on ne réécrit jamais un bloc déjà posé.
//
// Le texte reste celui de Brice : aucune réécriture, aucune coupe (les bornes
// des lots ne s'appliquent qu'aux gestes de l'écran ; un dépassement est
// signalé en anomalie, le texte est écrit en entier).
//
// Module PUR : aucune base, aucun réseau. Le script est
// scripts/notion-import/importer.mjs ; les tests scripts/verifier-import-notion.mjs.

import { SOURCE_IMPORT_NOTION } from './journal-du-jour-pur'
import {
  BLOCS_TEXTE as TEXTES_BACKTEST, CAPTURES_MAX_JOUR, CAPTURES_NOTES_MAX, JOURS_MAX, TEXTE_MAX as TEXTE_MAX_BACKTEST, UNITE_DEFAUT, VERDICT_MAX,
  coursDeLaSerie, idBlocJour, idBlocTexte, ordreBlocJour, ordreCaptureNotes, ordreLegendeNotes, titreSerie,
} from './backtest-pur'
import {
  BLOCS_TEXTE as TEXTES_DEVOIR, CAPTURES_MAX_DEVOIR, TEMPS_DEVOIR, TEXTE_MAX as TEXTE_MAX_DEVOIR,
  coursDuDevoir, idBlocDevoir, lienEnHtml, lienSaisi, ordreBlocDevoir, uniteValide,
} from './devoir-pur'
import { normaliser } from './concepts/suggestions-pur'
import { CATEGORIES_HORS_CONCEPT } from './concepts/rappels-pur'
import { trouverTermes, type TermeIndex } from './glossaire-pur'

export { SOURCE_IMPORT_NOTION }

export const FORMATION = 'ICT Mentorship 2022'
export const PLATEFORME = 'youtube'
export const ORIGINE = 'import_notion'
export const PREFIXE = 'notion:'
export const IMAGE_MAX_OCTETS = 8_000_000

// ── Le fichier d'entrée ───────────────────────────────────────────────────

export const TYPES_BLOC = ['h1', 'h2', 'h3', 'paragraphe', 'callout', 'image', 'video', 'lien', 'toggle', 'liste', 'citation', 'separateur'] as const
export type TypeBloc = typeof TYPES_BLOC[number]
export const SORTES = ['episode', 'devoir', 'backtest', 'racine'] as const
export type SortePage = typeof SORTES[number]

export interface BlocNotion {
  id: string
  type: TypeBloc
  texte: string
  url?: string
  legende?: string
  enfants: BlocNotion[]
}

export interface PageNotion {
  id: string
  titre: string
  sorte: SortePage
  url?: string
  blocs: BlocNotion[]
}

export interface Anomalie {
  page: string
  bloc?: string
  message: string
  /** Bloquante : --vrai refuse d'écrire tant qu'elle reste. */
  bloquante: boolean
}

const TYPES_AVEC_URL: ReadonlySet<TypeBloc> = new Set(['image', 'video', 'lien'])
const ID = /^[A-Za-z0-9-]{6,64}$/

const chaine = (v: unknown) => (typeof v === 'string' ? v : '')
const http = (v: unknown) => {
  const u = chaine(v).trim()
  return /^https?:\/\/\S+$/i.test(u) ? u : undefined
}

/**
 * Lit et contrôle le JSON normalisé. Accepte { pages: [...] } ou directement
 * la liste. Les ids en double et les pages sans id sont bloquants.
 */
export function lireEntree(brut: unknown): { pages: PageNotion[]; anomalies: Anomalie[] } {
  const anomalies: Anomalie[] = []
  const liste = Array.isArray(brut) ? brut : brut && typeof brut === 'object' ? (brut as { pages?: unknown }).pages : null
  if (!Array.isArray(liste)) {
    return { pages: [], anomalies: [{ page: '-', message: 'Fichier sans liste de pages (attendu : { "pages": [...] }).', bloquante: true }] }
  }
  const vus = new Set<string>()
  const pages: PageNotion[] = []

  const lireBloc = (b: unknown, page: string): BlocNotion | null => {
    if (!b || typeof b !== 'object' || Array.isArray(b)) {
      anomalies.push({ page, message: 'Bloc illisible (pas un objet), ignoré.', bloquante: false })
      return null
    }
    const o = b as Record<string, unknown>
    const id = chaine(o.id).trim()
    if (!ID.test(id)) {
      anomalies.push({ page, message: `Bloc sans id Notion valable (${JSON.stringify(o.id ?? null)}).`, bloquante: true })
      return null
    }
    if (vus.has(id)) anomalies.push({ page, bloc: id, message: 'Id de bloc en double.', bloquante: true })
    vus.add(id)
    let type = o.type as TypeBloc
    if (!(TYPES_BLOC as readonly string[]).includes(chaine(o.type))) {
      anomalies.push({ page, bloc: id, message: `Type inconnu « ${chaine(o.type)} », lu comme un paragraphe.`, bloquante: false })
      type = 'paragraphe'
    }
    const bloc: BlocNotion = { id, type, texte: chaine(o.texte), enfants: [] }
    const url = http(o.url)
    if (url) bloc.url = url
    if (TYPES_AVEC_URL.has(type) && !url) {
      anomalies.push({ page, bloc: id, message: `Bloc ${type} sans adresse http(s), ignoré.`, bloquante: false })
    }
    const legende = chaine(o.legende)
    if (legende.trim()) bloc.legende = legende
    if (Array.isArray(o.enfants)) {
      for (const e of o.enfants) {
        const lu = lireBloc(e, page)
        if (lu) bloc.enfants.push(lu)
      }
    }
    return bloc
  }

  for (const p of liste) {
    if (!p || typeof p !== 'object' || Array.isArray(p)) {
      anomalies.push({ page: '-', message: 'Page illisible (pas un objet).', bloquante: true })
      continue
    }
    const o = p as Record<string, unknown>
    const id = chaine(o.id).trim()
    const titre = chaine(o.titre).trim()
    if (!ID.test(id) || !titre) {
      anomalies.push({ page: titre || '-', message: 'Page sans id Notion ou sans titre.', bloquante: true })
      continue
    }
    if (vus.has(id)) anomalies.push({ page: titre, message: 'Id de page en double.', bloquante: true })
    vus.add(id)
    if (!(SORTES as readonly string[]).includes(chaine(o.sorte))) {
      anomalies.push({ page: titre, message: `Sorte inconnue « ${chaine(o.sorte)} » (episode, devoir, backtest, racine).`, bloquante: true })
      continue
    }
    const page: PageNotion = { id, titre, sorte: o.sorte as SortePage, blocs: [] }
    const url = http(o.url)
    if (url) page.url = url
    if (Array.isArray(o.blocs)) {
      for (const b of o.blocs) {
        const lu = lireBloc(b, titre)
        if (lu) page.blocs.push(lu)
      }
    }
    pages.push(page)
  }
  return { pages, anomalies }
}

// ── HTML des blocs (mot pour mot, échappé, jamais coupé) ─────────────────

const ECHAPPER: Record<string, string> = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }
const echapper = (s: string) => s.replace(/[&<>"']/g, c => ECHAPPER[c])

/** Le texte de Brice en HTML de bloc : échappé, retours à la ligne gardés, rien de coupé. Vide : ''. */
export function texteEnHtml(texte: string, balise: 'p' | 'h1' | 'h2' | 'h3' = 'p'): string {
  const t = texte.replace(/\r\n?/g, '\n').trim()
  if (!t) return ''
  return `<${balise}>${echapper(t).replace(/\n/g, '<br>')}</${balise}>`
}

/** Un lien avec son texte (le texte de Brice, sinon l'adresse). '' si l'adresse est refusée. */
export function lienTexteEnHtml(url: string, texte = ''): string {
  const u = lienSaisi(url)
  if (!u) return ''
  const t = texte.trim() || u
  return `<p><a href="${echapper(u)}" target="_blank" rel="noreferrer">${echapper(t).replace(/\n/g, '<br>')}</a></p>`
}

/** Le texte brut d'un bloc et de tous ses enfants, une ligne par bloc (images : leur légende, sauf avecLegendes = false). */
export function texteProfond(blocs: BlocNotion[], avecLegendes = true): string[] {
  const out: string[] = []
  for (const b of blocs) {
    if (b.type === 'image') { if (avecLegendes && b.legende?.trim()) out.push(b.legende.trim()) }
    else if (b.type === 'lien' || b.type === 'video') { if (b.url) out.push(b.texte.trim() ? `${b.texte.trim()} ${b.url}` : b.url) }
    else if (b.type !== 'separateur' && b.texte.trim()) out.push(b.texte.trim())
    out.push(...texteProfond(b.enfants, avecLegendes))
  }
  return out
}

/** L'adresse de la page sur Notion (repli quand l'épisode n'a pas de vidéo). */
export const urlNotion = (p: { id: string; url?: string }) => p.url ?? `https://www.notion.so/${p.id.replace(/-/g, '')}`

/** Le nom de fichier durable d'une image : « notion-<id sans tirets>.<ext> ». */
export function nomImage(idBloc: string, mime: string): string {
  const ext = mime === 'image/png' ? 'png' : mime === 'image/webp' ? 'webp' : mime === 'image/gif' ? 'gif' : 'jpg'
  return `notion-${idBloc.replace(/[^A-Za-z0-9]/g, '')}.${ext}`
}

// ── Blocs à écrire ────────────────────────────────────────────────────────

export interface BlocAEcrire {
  idExt: string
  ordre: number
  type: 'text' | 'image'
  /** Texte : le HTML. Image : vide, l'adresse durable vient après le dépôt. */
  html: string
  /** Image : l'adresse Notion (signée, à télécharger) et l'id du bloc Notion. */
  image?: { source: string; idNotion: string }
  /** Capture d'une série : porte le tag du concept. */
  tag?: boolean
}

const blocTexte = (idExt: string, ordre: number, html: string): BlocAEcrire => ({ idExt, ordre, type: 'text', html })
const blocImage = (idExt: string, ordre: number, b: BlocNotion, tag = false): BlocAEcrire =>
  ({ idExt, ordre, type: 'image', html: '', image: { source: b.url ?? '', idNotion: b.id }, ...(tag ? { tag: true } : {}) })

// ── 1. Épisodes du cours libre ────────────────────────────────────────────

export interface PlanEpisode {
  page: PageNotion
  /** Place de l'épisode dans la formation (1, 2, ...), dans l'ordre du fichier. */
  ordre: number
  titre: string
  titreAnglais: string | null
  video: string | null
  /** Note.extensionNoteId */
  cleNote: string
  blocs: BlocAEcrire[]
}

function premier(blocs: BlocNotion[], test: (b: BlocNotion) => boolean): BlocNotion | null {
  for (const b of blocs) {
    if (test(b)) return b
    const e = premier(b.enfants, test)
    if (e) return e
  }
  return null
}

const estTitre = (b: BlocNotion) => b.type === 'h1' || b.type === 'h2' || b.type === 'h3'

/**
 * Les blocs de la note d'un épisode, dans l'ordre de la page Notion (titre EN,
 * titre FR, vidéo, puis paragraphes, captures et callouts) : un bloc Notion =
 * un Message, clé « notion:<id> ». Un toggle donne son titre puis ses enfants.
 * La légende d'une image = un bloc texte juste après (« notion:<id>:legende »).
 */
export function blocsEpisode(page: PageNotion): BlocAEcrire[] {
  const out: BlocAEcrire[] = []
  const pousser = (b: Omit<BlocAEcrire, 'ordre'>) => out.push({ ...b, ordre: (out.length + 1) * 10 })
  const visiter = (blocs: BlocNotion[]) => {
    for (const b of blocs) {
      const idExt = PREFIXE + b.id
      if (b.type === 'image') {
        if (b.url) pousser({ idExt, type: 'image', html: '', image: { source: b.url, idNotion: b.id } })
        if (b.legende?.trim()) pousser({ idExt: `${idExt}:legende`, type: 'text', html: texteEnHtml(b.legende) })
      } else if (b.type === 'video' || b.type === 'lien') {
        const html = b.url ? lienTexteEnHtml(b.url, b.type === 'lien' ? b.texte : '') : ''
        if (html) pousser({ idExt, type: 'text', html })
        if (b.type === 'video' && b.legende?.trim()) pousser({ idExt: `${idExt}:legende`, type: 'text', html: texteEnHtml(b.legende) })
      } else if (b.type === 'callout' || b.type === 'citation') {
        const t = texteEnHtml(b.texte)
        if (t) pousser({ idExt, type: 'text', html: `<blockquote>${t}</blockquote>` })
      } else if (b.type === 'liste') {
        const t = b.texte.trim()
        if (t) pousser({ idExt, type: 'text', html: `<ul><li>${echapper(t).replace(/\n/g, '<br>')}</li></ul>` })
      } else if (b.type !== 'separateur') {
        const html = texteEnHtml(b.texte, estTitre(b) ? (b.type as 'h1' | 'h2' | 'h3') : 'p')
        if (html) pousser({ idExt, type: 'text', html })
      }
      visiter(b.enfants)
    }
  }
  visiter(page.blocs)
  return out
}

export function planEpisode(page: PageNotion, ordre: number): PlanEpisode {
  const titre = premier(page.blocs, b => estTitre(b) && !!b.texte.trim())
  const video = premier(page.blocs, b => b.type === 'video' && !!b.url)
  return {
    page,
    ordre,
    titre: page.titre.trim(),
    titreAnglais: titre ? titre.texte.replace(/\s+/g, ' ').trim() : null,
    video: video?.url ?? null,
    cleNote: PREFIXE + page.id,
    blocs: blocsEpisode(page),
  }
}

/** Le Note.cours d'une note d'épisode : le rattachement « à la main » du lot 1 (coursLibreId + episodeId). */
export function coursDeLEpisode(e: Pick<PlanEpisode, 'titre' | 'video' | 'page'>, coursLibreId: string, episodeId: string) {
  return {
    plateforme: PLATEFORME,
    formation: FORMATION,
    lecon: e.titre,
    url: e.video ?? urlNotion(e.page),
    manuel: true,
    coursLibreId,
    episodeId,
  }
}

// ── 2. Le devoir ──────────────────────────────────────────────────────────

export interface PlanDevoir {
  page: PageNotion
  cleNote: string
  /** Le titre anglais (titre de la note, comme le lot 4). */
  titre: string
  blocs: BlocAEcrire[]
}

const plierTitre = (s: string) => s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase()

/** Le temps du devoir d'un toggle « S&P 500 Nu 15min », « Cadre ... transposé sur le graphique 1 min »... ; null si rien ne se lit. */
export function tempsDuToggle(titre: string): string | null {
  const t = plierTitre(titre)
  const bas = /transpos/.test(t) || (/(^|[^0-9])1 ?min/.test(t) && !/15 ?min/.test(t))
  if (/\bnu(e|s|es)?\b/.test(t)) return bas ? 'nu-bas' : 'nu-haut'
  if (/cadre|annot|corrig/.test(t)) return bas ? 'cadre-bas' : 'cadre-haut'
  return null
}

export function planDevoir(page: PageNotion, anomalies: Anomalie[]): PlanDevoir {
  const signaler = (message: string, bloc?: string) => anomalies.push({ page: page.titre, bloc, message, bloquante: false })
  const blocs: BlocAEcrire[] = []
  const captures = new Map<string, BlocNotion[]>()
  const liens = new Map<string, BlocNotion>()
  const consigne: string[] = []
  const recit: string[] = []
  let titre: string | null = null
  let titreFr: string | null = null
  let video: string | null = null
  let toggles = 0
  let entete = true

  const capture = (cle: string, b: BlocNotion) => {
    const l = captures.get(cle) ?? []
    if (l.length >= CAPTURES_MAX_DEVOIR) return signaler(`Plus de ${CAPTURES_MAX_DEVOIR} captures pour « ${cle} », capture ignorée.`, b.id)
    l.push(b)
    captures.set(cle, l)
  }

  for (const b of page.blocs) {
    const t = b.texte.trim()
    if (titre === null && (estTitre(b) || b.type === 'paragraphe') && t) { titre = t; continue }
    if (titre !== null && titreFr === null && entete && (estTitre(b) || b.type === 'paragraphe') && t) { titreFr = t; continue }
    if (b.type === 'video' || (b.type === 'lien' && b.url && /youtu\.?be/i.test(b.url))) {
      if (!video && b.url) video = b.url
      else signaler('Seconde vidéo, non reprise.', b.id)
      entete = false
      continue
    }
    if (b.type === 'toggle') {
      entete = false
      const cle = tempsDuToggle(t) ?? TEMPS_DEVOIR[Math.min(toggles, TEMPS_DEVOIR.length - 1)].cle
      if (!tempsDuToggle(t)) signaler(`Toggle « ${t} » sans temps lisible, rangé au temps « ${cle} » par son rang.`, b.id)
      toggles++
      signaler(`Titre du toggle « ${t} » non repris (le temps « ${cle} » a son titre fixe dans le devoir).`, b.id)
      for (const e of b.enfants) {
        if (e.type === 'image' && e.url) capture(cle, e)
        else if ((e.type === 'lien' || e.type === 'video') && e.url) {
          if (!liens.has(cle)) liens.set(cle, e)
          else signaler(`Second lien pour « ${cle} », non repris.`, e.id)
        } else {
          const reste = texteProfond([e]).join('\n')
          if (reste) signaler(`Texte dans le toggle « ${t} » non repris : « ${reste.slice(0, 80)} ».`, e.id)
        }
      }
      continue
    }
    if (b.type === 'callout') {
      entete = false
      const r = texteProfond([b]).join('\n')
      if (r) recit.push(r)
      continue
    }
    if (b.type === 'image') {
      entete = false
      if (b.url) capture('nu-haut', b)
      signaler('Capture hors toggle (« Graphique de la vidéo ») rangée au premier temps, graphique nu.', b.id)
      continue
    }
    if (entete && (b.type === 'paragraphe' || b.type === 'liste') && t) { consigne.push(t); continue }
    if (estTitre(b)) entete = false
    const reste = texteProfond([b]).join('\n')
    if (reste) signaler(`${estTitre(b) ? 'Intertitre' : 'Texte'} non repris : « ${reste.slice(0, 80)} ».`, b.id)
  }

  if (titreFr) blocs.push(blocTexte(idBlocDevoir('titre-fr', 'texte'), TEXTES_DEVOIR['titre-fr'], texteEnHtml(titreFr)))
  if (consigne.length) blocs.push(blocTexte(idBlocDevoir('consigne', 'texte'), TEXTES_DEVOIR.consigne, texteEnHtml(consigne.join('\n'))))
  if (video) blocs.push(blocTexte(idBlocDevoir('video', 'lien'), TEXTES_DEVOIR.video, lienEnHtml(video)))
  for (const tp of TEMPS_DEVOIR) {
    const liste = captures.get(tp.cle) ?? []
    liste.forEach((b, n) => blocs.push(blocImage(idBlocDevoir(tp.cle, 'capture'), ordreBlocDevoir(tp.cle, 'capture', n), b)))
    const l = liens.get(tp.cle)
    if (l?.url) blocs.push(blocTexte(idBlocDevoir(tp.cle, 'lien'), ordreBlocDevoir(tp.cle, 'lien'), lienEnHtml(l.url)))
  }
  if (recit.length) {
    const r = recit.join('\n\n')
    if (r.length > TEXTE_MAX_DEVOIR) signaler(`Récit de ${r.length} caractères (l'écran du devoir en garde ${TEXTE_MAX_DEVOIR}) : écrit en entier.`)
    blocs.push(blocTexte(idBlocDevoir('recit', 'texte'), TEXTES_DEVOIR.recit, texteEnHtml(r)))
  }
  for (const x of [...consigne, titreFr ?? ''].filter(s => s.length > TEXTE_MAX_DEVOIR)) {
    signaler(`Texte de ${x.length} caractères (l'écran en garde ${TEXTE_MAX_DEVOIR}) : écrit en entier.`)
  }
  return { page, cleNote: PREFIXE + page.id, titre: titre ?? page.titre, blocs: blocs.filter(b => b.type === 'image' || b.html) }
}

/** Le Note.cours du devoir importé : rattaché à la formation libre. */
export const coursDuDevoirImporte = (coursLibreId: string) =>
  coursDuDevoir({ type: 'libre', coursLibreId, formation: FORMATION })

// ── 3. Les séries de backtest ─────────────────────────────────────────────

export interface PlanSerie {
  /** L'id du toggle de concept (ou du sous-toggle quand le concept est découpé). */
  idToggle: string
  cleNote: string
  concept: string
  /** Le titre « Episode N) » sous lequel le toggle est rangé, mot pour mot. */
  episode: string | null
  titre: string
  unites: string[]
  /** Journées par unité (index 0 la première, 1 la variante). */
  jours: [number, number]
  /** Images des « Notes : » reprises en captures du concept (places 4 à 99). */
  imagesNotes: number
  blocs: BlocAEcrire[]
}

/** L'unité d'un sous-toggle (« 5min », « 1 min », « 15 min », « 1h », « Daily ») au format des lots ; null si ce n'en est pas un. */
export function uniteDuTitre(titre: string): string | null {
  const t = titre.trim().toLowerCase().replace(/[\s:]+$/, '')
  let m = /^(\d{1,2})\s*(?:min|mn|m)$/.exec(t)
  if (m) return `${Number(m[1])} min`
  m = /^(\d)\s*h$/.exec(t)
  if (m) return `${Number(m[1])} h`
  if (/^(daily|d1|1d)$/.test(t)) return 'Daily'
  if (/^(weekly|w1|1w)$/.test(t)) return 'Weekly'
  return null
}

/**
 * Le numéro de journée en tête d'une légende (« 3 No trade », « 3) Pas
 * d'opportunité », « 3 - ... ») et le reste (le verdict). Une heure (« 8:30 »,
 * « 13h30 ») ou une unité (« 1min ») n'est pas un numéro.
 */
export function numeroDeLegende(legende: string): { numero: number | null; verdict: string } {
  const m = /^\s*(\d{1,3})(?!\d)(?!\s*[:h]\s*\d)(?!\s*(?:min|mn|m\b|h\b))\s*(?:[).:\-–—,]\s*|\s+|$)([\s\S]*)$/i.exec(legende)
  if (!m) return { numero: null, verdict: legende.trim() }
  return { numero: Number(m[1]), verdict: m[2].trim() }
}

const estNotes = (t: string) => /^notes?\s*:/i.test(t.trim()) || /^notes?$/i.test(t.trim())
const resteNotes = (t: string) => t.trim().replace(/^notes?\s*:?\s*/i, '')
const estBacktest = (t: string) => /^backtests?\s*:?$/i.test(t.trim())
const estToggleModele = (t: string) => /^toggle\s+mod[eè]le\s*\.?$/i.test(t.trim())
/** Les toggles qui ne sont pas des concepts : le modèle vide (« Toggle Modèle. ») et « Vrai » (Episode 19). */
export const estToggleParasite = (t: string) => estToggleModele(t) || /^vrai\s*\.?$/i.test(t.trim())
const aDesImages = (b: BlocNotion) => !!premier(b.enfants, x => x.type === 'image')

/** Toutes les images d'une liste de blocs, en profondeur, dans l'ordre de la page. */
export function imagesDe(blocs: BlocNotion[], acc: BlocNotion[] = []): BlocNotion[] {
  for (const b of blocs) {
    if (b.type === 'image') acc.push(b)
    imagesDe(b.enfants, acc)
  }
  return acc
}

interface Jour { captures: BlocNotion[]; verdict: string[]; lien: BlocNotion | null }

/** Réglages d'une série tirée d'un sous-toggle (concept découpé, ex. Power Of 3 > Weekly). */
export interface OptionsSerie {
  /** Le concept (le tag) : celui du toggle parent. */
  concept?: string
  /** Le nom de la série (« Power Of 3 : Weekly »). */
  titre?: string
  /** L'unité tirée du titre du sous-toggle, si c'en est une. */
  unite?: string | null
}

export function planSerie(toggle: BlocNotion, episode: string | null, page: string, anomalies: Anomalie[], opts: OptionsSerie = {}): PlanSerie {
  const concept = (opts.concept ?? toggle.texte).replace(/\s+/g, ' ').trim()
  const nom = (opts.titre ?? concept).replace(/\s+/g, ' ').trim()
  const signaler = (message: string, bloc?: string) => anomalies.push({ page: `${page} / ${nom}`, bloc, message, bloquante: false })
  const notes: string[] = []
  const imagesNotes: BlocNotion[] = []
  const comparaison: string[] = []
  const unites: string[] = []
  const jours: [Map<number, Jour>, Map<number, Jour>] = [new Map(), new Map()]
  /** La dernière journée numérotée, par unité (la numérotation suit l'ordre des images). */
  const derniers: [number, number] = [0, 0]
  let direct = false

  /**
   * decalage : un sous-toggle nommé (« Ny to Ny » puis « London to Ny ») qui
   * renumérote ses images à partir de 1 continue après les journées déjà lues ;
   * prefixe : son titre, en tête du verdict de chacune de ses journées.
   */
  const parcourir = (blocs: BlocNotion[], u: 0 | 1, sousUnite: boolean, decalage = 0, prefixe = '') => {
    let mode: 'corps' | 'notes' = 'corps'
    let courant: number | null = null
    const jourDe = (n: number) => {
      let j = jours[u].get(n)
      if (!j) { j = { captures: [], verdict: prefixe ? [prefixe] : [], lien: null }; jours[u].set(n, j) }
      return j
    }
    /** Une image = une journée ; avant : le texte de l'élément de liste qui la porte. */
    const ajouterImage = (b: BlocNotion, avant: string): boolean => {
      if (!b.url) { signaler('Image sans adresse (signature Notion manquante) : non reprise.', b.id); return false }
      if (!sousUnite) direct = true
      const lu = numeroDeLegende(b.legende ?? '')
      const numero = lu.numero !== null && lu.numero >= 1 ? (lu.numero <= decalage ? lu.numero + decalage : lu.numero) : derniers[u] + 1
      if (numero > JOURS_MAX) { signaler(`Journée ${numero} au-delà de ${JOURS_MAX}, capture ignorée.`, b.id); return false }
      courant = numero
      derniers[u] = Math.max(derniers[u], numero)
      const j = jourDe(numero)
      if (j.captures.length >= CAPTURES_MAX_JOUR) { signaler(`Plus de ${CAPTURES_MAX_JOUR} captures pour la journée ${numero}, capture ignorée.`, b.id); return false }
      j.captures.push(b)
      if (avant) j.verdict.push(avant)
      const v = lu.numero !== null && lu.numero >= 1 ? lu.verdict : (b.legende ?? '').trim()
      if (v) j.verdict.push(v)
      return true
    }
    /** Un élément de liste (ou un autre bloc) qui porte des images : son texte va à la première, le reste suit. */
    const porteur = (b: BlocNotion) => {
      let avant = b.type === 'separateur' ? '' : b.texte.trim()
      const visiter = (bs: BlocNotion[]) => {
        for (const x of bs) {
          if (x.type === 'image') { if (ajouterImage(x, avant)) avant = ''; continue }
          if ((x.type === 'lien' || x.type === 'video') && x.url && courant !== null && !jourDe(courant).lien) jourDe(courant).lien = x
          else {
            const r = x.type === 'separateur' ? '' : (x.type === 'lien' || x.type === 'video') && x.url ? (x.texte.trim() ? `${x.texte.trim()} ${x.url}` : x.url) : x.texte.trim()
            if (r) (courant !== null ? jourDe(courant).verdict : comparaison).push(r)
          }
          visiter(x.enfants)
        }
      }
      visiter(b.enfants)
      if (avant) (courant !== null ? jourDe(courant).verdict : comparaison).push(avant)
    }
    for (const b of blocs) {
      const t = b.texte.trim()
      if (b.type === 'toggle') {
        const unite = uniteDuTitre(t)
        if (estNotes(t)) {
          // Ses images deviennent des captures du concept (places 4 à 99), leur
          // légende juste après ; le texte des notes ne la répète pas.
          imagesNotes.push(...imagesDe(b.enfants))
          const r = [resteNotes(t), ...texteProfond(b.enfants, false)].filter(Boolean)
          if (r.length) notes.push(r.join('\n'))
        } else if (estBacktest(t)) {
          parcourir(b.enfants, u, sousUnite, decalage, prefixe)
        } else if (unite && !sousUnite) {
          if (unites.length >= 2) { signaler(`Troisième unité « ${t} » : la série n'en garde que deux, toggle ignoré.`, b.id); continue }
          if (!uniteValide(unite)) signaler(`Unité « ${t} » hors de la liste des lots, la série affichera l'unité par défaut.`, b.id)
          unites.push(unite)
          parcourir(b.enfants, (unites.length - 1) as 0 | 1, true)
        } else if (/^empty toggle$/i.test(t) || (!b.enfants.length && !t)) {
          continue
        } else if (aDesImages(b)) {
          const titre = t.replace(/\s*:$/, '')
          signaler(`Sous-toggle « ${t} » : ses journées suivent les ${derniers[u]} déjà lues, son titre en tête de chaque verdict.`, b.id)
          parcourir(b.enfants, u, sousUnite, derniers[u], [prefixe, titre].filter(Boolean).join(' · '))
        } else {
          signaler(`Sous-toggle « ${t} » lu comme la suite de la série.`, b.id)
          if (t) (courant === null ? comparaison : jourDe(courant).verdict).push(t)
          parcourir(b.enfants, u, sousUnite, decalage, prefixe)
        }
        continue
      }
      if ((b.type === 'paragraphe' || estTitre(b)) && estNotes(t) && !aDesImages(b)) {
        mode = 'notes'
        if (resteNotes(t)) notes.push(resteNotes(t))
        continue
      }
      if ((b.type === 'paragraphe' || estTitre(b)) && estBacktest(t) && !aDesImages(b)) { mode = 'corps'; continue }
      if (b.type === 'image') {
        mode = 'corps'
        ajouterImage(b, '')
        continue
      }
      if (aDesImages(b)) {
        mode = 'corps'
        porteur(b)
        continue
      }
      if ((b.type === 'lien' || b.type === 'video') && b.url) {
        if (courant !== null && !jourDe(courant).lien) jourDe(courant).lien = b
        else {
          comparaison.push(b.texte.trim() ? `${b.texte.trim()} ${b.url}` : b.url)
          signaler('Lien hors d\'une journée, gardé dans le commentaire de la série.', b.id)
        }
        continue
      }
      const r = texteProfond([b]).join('\n')
      if (!r) continue
      if (mode === 'notes') notes.push(r)
      else if (courant !== null) jourDe(courant).verdict.push(r)
      else comparaison.push(r)
    }
  }

  parcourir(toggle.enfants, 0, false)
  if (direct && unites.length) signaler('Captures directes ET sous-toggles d\'unité dans le même concept : les directes vont sur la première unité.')
  if (!unites.length) unites.push(opts.unite ?? UNITE_DEFAUT)

  const blocs: BlocAEcrire[] = []
  const notesTexte = notes.join('\n')
  if (notesTexte) {
    if (notesTexte.length > TEXTE_MAX_BACKTEST) signaler(`Notes de ${notesTexte.length} caractères (l'écran en garde ${TEXTE_MAX_BACKTEST}) : écrites en entier.`)
    blocs.push(blocTexte(idBlocTexte('notes'), TEXTES_BACKTEST.notes, texteEnHtml(notesTexte)))
  }
  if (episode) blocs.push(blocTexte(idBlocTexte('episode'), TEXTES_BACKTEST.episode, texteEnHtml(episode)))
  // Les images des notes : clé « notion:<id> » (comme une note d'épisode), place
  // 4 + 2k, légende « notion:<id>:legende » juste après ; elles portent le tag.
  let rang = 0
  for (const img of imagesNotes) {
    if (!img.url) { signaler('Image des notes sans adresse (signature Notion manquante) : non reprise.', img.id); continue }
    if (rang >= CAPTURES_NOTES_MAX) { signaler(`Plus de ${CAPTURES_NOTES_MAX} images dans les notes, image ignorée.`, img.id); continue }
    blocs.push(blocImage(PREFIXE + img.id, ordreCaptureNotes(rang), img, true))
    const legende = (img.legende ?? '').trim()
    if (legende) blocs.push(blocTexte(`${PREFIXE}${img.id}:legende`, ordreLegendeNotes(rang), texteEnHtml(legende)))
    rang++
  }
  const nbJours: [number, number] = [0, 0]
  for (const u of [0, 1] as const) {
    for (const [numero, j] of [...jours[u].entries()].sort((a, b) => a[0] - b[0])) {
      nbJours[u]++
      j.captures.forEach((b, k) => blocs.push(blocImage(idBlocJour(numero, u, 'capture'), ordreBlocJour(numero, u, 'capture', k), b, true)))
      const v = j.verdict.join('\n')
      if (v) {
        if (v.length > VERDICT_MAX) signaler(`Verdict de la journée ${numero} de ${v.length} caractères (l'écran en garde ${VERDICT_MAX}) : écrit en entier.`)
        blocs.push(blocTexte(idBlocJour(numero, u, 'verdict'), ordreBlocJour(numero, u, 'verdict'), texteEnHtml(v)))
      }
      if (j.lien?.url) {
        const html = lienEnHtml(j.lien.url)
        if (html) blocs.push(blocTexte(idBlocJour(numero, u, 'lien'), ordreBlocJour(numero, u, 'lien'), html))
      }
    }
  }
  if (comparaison.length) blocs.push(blocTexte(idBlocTexte('comparaison'), TEXTES_BACKTEST.comparaison, texteEnHtml(comparaison.join('\n'))))
  if (!nbJours[0] && !nbJours[1]) signaler(rang ? 'Concept sans journée : la série aura ses notes et leurs images.' : 'Concept sans capture : la série sera créée avec ses notes seulement.', toggle.id)

  return {
    idToggle: toggle.id,
    cleNote: PREFIXE + toggle.id,
    concept,
    episode,
    titre: titreSerie(nom),
    unites,
    jours: nbJours,
    imagesNotes: rang,
    blocs: blocs.filter(b => b.type === 'image' || b.html),
  }
}

const estEpisode = (t: string) => /^[ée]pisode\s*\d+/i.test(t.trim())

/** Au moins 3 sous-toggles avec images (hors Notes / Backtest) : une série par sous-toggle (Power Of 3). */
export const SOUS_TOGGLES_DECOUPE = 3

/**
 * Les séries d'une page de backtest : un toggle de concept = une série, sous le
 * dernier titre « Episode N) » vu. Un concept dont au moins 3 sous-toggles
 * portent des images (Power Of 3 : Générale, Monthly, Weekly, Daily...) donne
 * une série par sous-toggle, toutes sur le tag du concept.
 */
export function plansBacktest(page: PageNotion, anomalies: Anomalie[]): PlanSerie[] {
  const series: PlanSerie[] = []
  const visiter = (blocs: BlocNotion[], episode: string | null) => {
    let ep = episode
    for (const b of blocs) {
      const t = b.texte.replace(/\s+/g, ' ').trim()
      if (estTitre(b) || (b.type === 'paragraphe' && estEpisode(t))) {
        if (estEpisode(t)) ep = t
        if (b.enfants.length) visiter(b.enfants, estEpisode(t) ? t : ep)
        continue
      }
      if (b.type === 'toggle') {
        if (estToggleParasite(t)) { anomalies.push({ page: page.titre, bloc: b.id, message: `« ${t} » ignoré (modèle ou toggle parasite, ${imagesDe(b.enfants).length} image(s)).`, bloquante: false }); continue }
        if (estEpisode(t)) { visiter(b.enfants, t); continue }
        if (!t) { anomalies.push({ page: page.titre, bloc: b.id, message: 'Toggle sans titre ignoré.', bloquante: false }); continue }
        const contenus = b.enfants.filter(x => x.type === 'toggle' && !estNotes(x.texte) && !estBacktest(x.texte) && aDesImages(x))
        if (contenus.length >= SOUS_TOGGLES_DECOUPE) {
          anomalies.push({ page: page.titre, bloc: b.id, message: `« ${t} » : ${contenus.length} sous-toggles avec images, une série chacun sur le même concept.`, bloquante: false })
          const reste = b.enfants.filter(x => !contenus.includes(x))
          if (texteProfond(reste).length || imagesDe(reste).length) series.push(planSerie({ ...b, enfants: reste }, ep, page.titre, anomalies))
          for (const c of contenus) {
            const st = c.texte.replace(/\s+/g, ' ').trim().replace(/\s*:$/, '')
            const unite = uniteDuTitre(c.texte)
            series.push(planSerie(c, ep, page.titre, anomalies, { concept: t, titre: `${t} : ${st}`, unite: unite && uniteValide(unite) ? unite : null }))
          }
          continue
        }
        series.push(planSerie(b, ep, page.titre, anomalies))
        continue
      }
      const r = b.type === 'separateur' ? '' : b.texte.trim()
      if (r) anomalies.push({ page: page.titre, bloc: b.id, message: `Texte hors concept non importé : « ${r.slice(0, 80)} ».`, bloquante: false })
      if (b.enfants.length) visiter(b.enfants, ep)
    }
  }
  visiter(page.blocs, null)
  return series
}

/** Le Note.cours d'une série importée (celui du lot 2, concept = le titre du toggle de Brice). */
export const coursDeLaSerieImportee = (tagId: string, s: Pick<PlanSerie, 'concept' | 'unites'>) => coursDeLaSerie(tagId, s.concept, s.unites)

// ── Le concept d'une série : retrouver ou créer son tag ─────────────────────

export interface TagConnu { id: string; name: string; category: string | null; termeId: string | null }

export type TagResolu =
  | { type: 'existant'; tagId: string; nom: string; par: 'nom' | 'glossaire' }
  | { type: 'creer'; nom: string; termeId: string | null }

/**
 * Comme resoudreConcept (concepts/synthese-serveur.ts) : le tag du membre dont
 * le nom normalisé est celui du concept (hors catégories qui ne sont pas des
 * concepts) ; sinon, si le glossaire reconnaît le concept (un seul sens), le tag
 * déjà relié à ce terme (TagSens) ou nommé comme lui ; sinon un tag à créer,
 * nommé du concept normalisé, relié au terme s'il y en a un seul.
 */
export function resoudreTag(concept: string, tags: TagConnu[], termes: TermeIndex[]): TagResolu {
  const concepts = tags.filter(t => !(t.category && CATEGORIES_HORS_CONCEPT.has(t.category)))
  const cle = normaliser(concept)
  const parNom = concepts.find(t => normaliser(t.name) === cle)
  if (parNom) return { type: 'existant', tagId: parNom.id, nom: parNom.name, par: 'nom' }
  const sens = trouverTermes(concept, termes)
  if (sens.length === 1) {
    const terme = sens[0]
    const relie = concepts.find(t => t.termeId === terme.id) ?? concepts.find(t => normaliser(t.name) === normaliser(terme.terme))
    if (relie) return { type: 'existant', tagId: relie.id, nom: relie.name, par: 'glossaire' }
  }
  return { type: 'creer', nom: cle, termeId: sens.length === 1 ? sens[0].id : null }
}

// ── Idempotence : ce qui manque ───────────────────────────────────────────

export interface BlocExistant { extensionMessageId: string | null; order: number; type: string }

/**
 * Les blocs du plan qui ne sont pas encore dans la note. Un bloc est déjà là
 * si un Message porte la même clé (extensionMessageId) et, pour une capture,
 * la même place (order) : les captures d'une même journée partagent la clé
 * de leur lot. Rien de déjà posé n'est réécrit.
 */
export function blocsManquants(plan: BlocAEcrire[], existants: BlocExistant[]): BlocAEcrire[] {
  // Note de cours : la clé « notion:<id> » suffit. Devoir et série : la clé du
  // lot plus la place pour une capture, et une place déjà prise (une capture
  // ajoutée à la main depuis) n'est jamais écrasée.
  const cle = (ext: string, type: string, order: number) => (ext.startsWith(PREFIXE) || type !== 'image' ? ext : `${ext}#${order}`)
  const cles = new Set(existants.filter(m => m.extensionMessageId).map(m => cle(m.extensionMessageId as string, m.type, m.order)))
  const places = new Set(existants.map(m => m.order))
  return plan.filter(b => {
    if (cles.has(cle(b.idExt, b.type, b.ordre))) return false
    return b.idExt.startsWith(PREFIXE) || b.type !== 'image' || !places.has(b.ordre)
  })
}

// ── Le plan complet ───────────────────────────────────────────────────────

export interface Plan {
  episodes: PlanEpisode[]
  devoirs: PlanDevoir[]
  series: PlanSerie[]
  racines: PageNotion[]
  anomalies: Anomalie[]
  /** Images des pages lues (hors racines) et combien le plan en reprend. */
  imagesPage: number
  imagesReprises: number
}

/** Les images d'une page avec leur chemin (titres des toggles et titres qui les contiennent). */
export function imagesAvecChemin(blocs: BlocNotion[], chemin: string[] = [], acc: { id: string; chemin: string }[] = []) {
  for (const b of blocs) {
    if (b.type === 'image') acc.push({ id: b.id, chemin: [...chemin, b.legende?.trim() ? `image « ${b.legende.trim().slice(0, 60)} »` : 'image'].join(' > ') })
    const t = b.texte.replace(/\s+/g, ' ').trim()
    const suite = (b.type === 'toggle' || estTitre(b) || b.type === 'liste') && t ? [...chemin, t.slice(0, 60)] : chemin
    imagesAvecChemin(b.enfants, suite, acc)
  }
  return acc
}

export function planifier(pages: PageNotion[], anomaliesLecture: Anomalie[] = []): Plan {
  const anomalies = [...anomaliesLecture]
  const episodes: PlanEpisode[] = []
  const devoirs: PlanDevoir[] = []
  const series: PlanSerie[] = []
  const racines: PageNotion[] = []
  for (const p of pages) {
    if (p.sorte === 'episode') episodes.push(planEpisode(p, episodes.length + 1))
    else if (p.sorte === 'devoir') devoirs.push(planDevoir(p, anomalies))
    else if (p.sorte === 'backtest') series.push(...plansBacktest(p, anomalies))
    else racines.push(p)
  }
  const titres = new Map<string, number>()
  for (const e of episodes) titres.set(e.titre.toLowerCase(), (titres.get(e.titre.toLowerCase()) ?? 0) + 1)
  for (const [t, n] of titres) {
    if (n > 1) anomalies.push({ page: t, message: `${n} épisodes portent le titre « ${t} » : l'épisode se retrouve par son titre, renommer avant l'import.`, bloquante: true })
  }
  for (const e of episodes) if (!e.video) anomalies.push({ page: e.titre, message: 'Épisode sans vidéo : la note pointe vers la page Notion.', bloquante: false })
  // Chaque image de la page doit arriver quelque part : celle qui manque au plan
  // est nommée et bloque l'écriture.
  const reprises = new Set([...episodes.map(e => e.blocs), ...devoirs.map(d => d.blocs), ...series.map(s => s.blocs)].flat()
    .filter(b => b.type === 'image' && b.image).map(b => (b.image as { idNotion: string }).idNotion))
  let imagesPage = 0
  let imagesReprises = 0
  for (const p of pages) {
    if (p.sorte === 'racine') continue
    for (const img of imagesAvecChemin(p.blocs)) {
      imagesPage++
      if (reprises.has(img.id)) imagesReprises++
      else anomalies.push({ page: p.titre, bloc: img.id, message: `Image non reprise : ${img.chemin}.`, bloquante: true })
    }
  }
  return { episodes, devoirs, series, racines, anomalies, imagesPage, imagesReprises }
}

export interface Compte {
  formations: number
  episodes: number
  notes: number
  devoirs: number
  series: number
  journees: number
  /** Captures des journées des séries. */
  captures: number
  /** Images des « Notes : » reprises en captures du concept. */
  imagesNotes: number
  blocs: number
  images: number
  /** Images des pages lues et combien le plan en reprend. */
  imagesPage: number
  imagesReprises: number
  concepts: number
  anomalies: number
  bloquantes: number
}

export function compter(plan: Plan): Compte {
  const tous = [...plan.episodes.map(e => e.blocs), ...plan.devoirs.map(d => d.blocs), ...plan.series.map(s => s.blocs)].flat()
  const images = tous.filter(b => b.type === 'image').length
  return {
    formations: plan.episodes.length || plan.devoirs.length ? 1 : 0,
    episodes: plan.episodes.length,
    notes: plan.episodes.length + plan.devoirs.length + plan.series.length,
    devoirs: plan.devoirs.length,
    series: plan.series.length,
    journees: plan.series.reduce((t, s) => t + s.jours[0] + s.jours[1], 0),
    captures: plan.series.reduce((t, s) => t + s.blocs.filter(b => b.type === 'image').length - s.imagesNotes, 0),
    imagesNotes: plan.series.reduce((t, s) => t + s.imagesNotes, 0),
    blocs: tous.length,
    images,
    imagesPage: plan.imagesPage,
    imagesReprises: plan.imagesReprises,
    concepts: new Set(plan.series.map(s => normaliser(s.concept))).size,
    anomalies: plan.anomalies.length,
    bloquantes: plan.anomalies.filter(a => a.bloquante).length,
  }
}

// ── Les arguments du script ───────────────────────────────────────────────

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

export interface Arguments { fichier: string; userId: string; vrai: boolean }

/**
 * `<fichier.json> --user <uuid> [--essai | --vrai]`. L'essai est le défaut.
 * Sans userId valable : erreur, rien ne tourne (et rien ne s'écrit).
 */
export function lireArguments(argv: string[]): Arguments | { erreur: string } {
  let fichier = ''
  let userId = ''
  let vrai = false
  let essai = false
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i]
    if (a === '--vrai') vrai = true
    else if (a === '--essai') essai = true
    else if (a === '--user' || a === '--userId') userId = argv[++i] ?? ''
    else if (a.startsWith('--user=')) userId = a.slice(7)
    else if (a.startsWith('--')) return { erreur: `Option inconnue : ${a}` }
    else if (!fichier) fichier = a
    else return { erreur: `Argument en trop : ${a}` }
  }
  if (vrai && essai) return { erreur: '--essai et --vrai ensemble : choisir.' }
  if (!fichier) return { erreur: 'Fichier JSON manquant.' }
  if (!UUID.test(userId)) return { erreur: 'userId cible manquant ou invalide (--user <uuid>) : le script refuse de tourner sans lui.' }
  return { fichier, userId: userId.toLowerCase(), vrai }
}
