// Le quiz du jour (07/12/2026, lot 6 de la méthode Notion). Le trader revoit
// ce qu'il a LUI-MÊME observé : une carte = une de ses captures qui porte un
// texte de lui (la phrase du bloc d'une étude de prix, d'un backtest, d'un
// rejeu, d'un devoir, ou le texte qu'il a tapé sous la capture dans le Carnet,
// ou à défaut la phrase d'un jugement A/B/C posé sur la capture) et/ou un tag
// de concept.
//
// Deux questions en V1 :
//   « phrase »  : la capture, « Qu'est-ce que tu y voyais ? ». Il retourne la
//                 carte, lit SA phrase, puis dit « je savais » ou « à revoir ».
//   « concept » : la capture, « Quel concept ? », 3 ou 4 choix pris parmi SES
//                 tags, corrigé tout seul.
//
// Espacement façon Leitner : boîtes de 1, 2, 4, 7, 15 et 30 jours. « Je
// savais » fait monter d'une boîte, « à revoir » renvoie en boîte 1. Une
// session = 10 cartes au plus, les échues d'abord, puis des nouvelles (10
// nouvelles par jour au plus, pour que le quiz du jour se termine).
//
// Gamification : points, série de jours consécutifs, une médaille par palier de
// cartes sues.
//
// Lot B (07/12/2026, demande de Brice du 06/12 : « un quiz qui se base sur ses
// notes de cours et lui demande de se tester pour voir s'il se rappelle de ses
// propres écrits ») : des cartes « cours », sans capture. Une carte = un bloc
// de texte de lui (Message type « text ») d'une note de leçon de l'Académie,
// d'un épisode d'une formation hors Académie (import Notion compris), d'un
// devoir, ou un bloc qu'il a tagué d'un concept. La carte montre la leçon et
// le premier tiers de sa phrase (« Complète ta phrase »), puis SON texte. Elle
// se stocke comme une carte « phrase » sur le Message du bloc : AUCUNE
// migration (la contrainte CHECK et la clé (userId, messageId, type) restent ;
// une capture et un bloc de texte n'ont jamais le même Message.id).
//
// Aucune Note n'est créée par le quiz : rien à exclure du Carnet ni du
// calendrier. Module PUR : aucune base, aucun réseau. Testé par
// scripts/verifier-quiz.mjs.

import { decalerJour, jourParis } from './journal-du-jour-pur'

export type TypeQuestion = 'phrase' | 'concept'
export const TYPES_QUESTION: readonly TypeQuestion[] = ['phrase', 'concept']

/** D'où vient la carte : une capture, ou un bloc de texte de ses notes de cours. */
export type GenreCarte = 'capture' | 'cours'
/** Le filtre de /quiz : « Tout / Captures / Notes de cours ». */
export type FiltreQuiz = 'tout' | 'captures' | 'cours'
export const FILTRES_QUIZ: readonly { cle: FiltreQuiz; libelle: string }[] = [
  { cle: 'tout', libelle: 'Tout' },
  { cle: 'captures', libelle: 'Captures' },
  { cle: 'cours', libelle: 'Notes de cours' },
]
export const lireFiltre = (v: unknown): FiltreQuiz => (v === 'captures' || v === 'cours' ? v : 'tout')

/** Les boîtes de Leitner, en jours. Boîte 1 = demain. */
export const INTERVALLES = [1, 2, 4, 7, 15, 30] as const
export const BOITE_MAX = INTERVALLES.length
export const SESSION_MAX = 10
export const NOUVELLES_PAR_JOUR = 10
export const CHOIX_MAX = 4
export const PHRASE_QUIZ_MAX = 600
/** En dessous, ce n'est pas une phrase de lecture (« suite », « ok ») : pas de question « phrase ». */
export const PHRASE_QUIZ_MIN = 12

export const POINTS_SU = 10
export const POINTS_A_REVOIR = 2

export interface Medaille { seuil: number; nom: string; couleur: string }
/** Une médaille par palier de cartes sues (toutes sessions confondues). */
export const MEDAILLES: readonly Medaille[] = [
  { seuil: 10, nom: 'Bronze', couleur: '#b7791f' },
  { seuil: 50, nom: 'Argent', couleur: '#94a3b8' },
  { seuil: 200, nom: 'Or', couleur: '#d4a017' },
  { seuil: 500, nom: 'Platine', couleur: '#5eead4' },
] as const

// ── Lecture des notes ───────────────────────────────────────────────────────

export interface MessageQuiz {
  id: string
  type: string
  content: string
  order: number
  extensionMessageId: string | null
  tags: string[]
}

export interface NoteQuiz {
  id: string
  title: string
  /** Le jour de la note (heure de Paris), pour situer la capture. */
  jour: string | null
  messages: MessageQuiz[]
}

export interface CandidatQuiz {
  messageId: string
  noteId: string
  noteTitre: string
  jour: string | null
  /** Absent : capture. */
  genre?: GenreCarte
  /** La capture ; null pour une carte de cours. */
  image: string | null
  phrase: string | null
  tags: string[]
  /** Capture : le bloc de texte d'où vient sa phrase (il ne refait pas une carte de cours). */
  sourceId?: string | null
  /** Carte de cours : la leçon, l'épisode, le devoir ou le concept. */
  contexte?: string | null
  /** Carte de cours : le début de sa phrase. */
  amorce?: string | null
}

export const genreDe = (c: { genre?: GenreCarte }): GenreCarte => c.genre ?? 'capture'

const ENTITES: Record<string, string> = { '&amp;': '&', '&lt;': '<', '&gt;': '>', '&quot;': '"', '&#39;': "'", '&nbsp;': ' ' }

/** Le texte d'un bloc, sans balise ni espace en trop. */
export function texteBrut(contenu: string | null | undefined): string {
  if (!contenu) return ''
  return contenu
    .replace(/<br\s*\/?>/gi, '\n')
    .replace(/<\/(p|div|li|h[1-6])>/gi, '\n')
    .replace(/<[^>]*>/g, '')
    .replace(/&(amp|lt|gt|quot|#39|nbsp);/g, e => ENTITES[e] ?? e)
    .replace(/[ \t]+/g, ' ')
    .replace(/\n\s*\n+/g, '\n')
    .trim()
}

/** L'adresse d'une capture : le contenu brut (Carnet, étude) ou le src d'une balise img. */
export function adresseImage(contenu: string | null | undefined): string | null {
  if (!contenu) return null
  const t = contenu.trim()
  if (/^https?:\/\/\S+$/i.test(t)) return t
  const m = t.match(/<img[^>]*\ssrc=["']([^"']+)["']/i)
  return m && /^https?:\/\//i.test(m[1]) ? m[1] : null
}

/**
 * Le bloc structuré d'une capture (« etude-prix:1W:capture »,
 * « rejeu:e3:capture », « backtest:j2u0:capture », « devoir:x:capture ») :
 * son préfixe « source:clé: », ou null pour une capture ordinaire.
 */
export function prefixeBloc(ext: string | null | undefined): string | null {
  if (!ext) return null
  const m = ext.match(/^([a-z-]+:[^:]+:)capture(?::.*)?$/i)
  return m ? m[1] : null
}

const ROLES_TEXTE = new Set(['phrase', 'verdict', 'texte'])

/** La ligne de contexte du Carnet (« 📅 28/09/2026 12:55:01 • 🌐 MNQ1! ... », « --- Capture: MESM2026 1M --- »), parfois rangée en texte dans les anciennes notes. */
export const estLigneMeta = (texte: string) => /^\s*(📅\s*\d{2}\/\d{2}\/\d{4}|-{2,}\s*Capture\s*:)/iu.test(texte)

/** Un texte qui peut servir de phrase : ni vide, ni ligne de contexte. */
const texteDeLui = (contenu: string) => {
  const t = texteBrut(contenu)
  return t && !estLigneMeta(t) ? t : ''
}

/**
 * Les cartes possibles d'une note : chaque capture qui porte un texte de lui
 * ou un tag. La phrase vient, dans l'ordre :
 *   1. du bloc structuré (même « source:clé: », rôle phrase, verdict ou texte) ;
 *   2. sinon du premier texte qui suit la capture, avant la capture suivante
 *      (le Carnet range « image, meta, texte ») ;
 *   3. sinon de la phrase d'un jugement A/B/C posé sur la capture
 *      (Annotation.messageRef = Message.id ou extensionMessageId).
 * Les tags : ceux de la capture et ceux de sa phrase.
 */
export function extraireCandidats(note: NoteQuiz, jugements: ReadonlyMap<string, string> = new Map()): CandidatQuiz[] {
  const msgs = [...note.messages].sort((a, b) => a.order - b.order)
  const parExt = new Map<string, MessageQuiz>()
  for (const m of msgs) if (m.extensionMessageId) parExt.set(m.extensionMessageId, m)
  const sortie: CandidatQuiz[] = []
  msgs.forEach((m, i) => {
    if (m.type !== 'image') return
    const image = adresseImage(m.content)
    if (!image) return
    let source: MessageQuiz | null = null
    const prefixe = prefixeBloc(m.extensionMessageId)
    if (prefixe) {
      for (const r of ROLES_TEXTE) {
        const s = parExt.get(prefixe + r)
        if (s && texteDeLui(s.content)) { source = s; break }
      }
    } else {
      for (let j = i + 1; j < msgs.length; j++) {
        const s = msgs[j]
        if (s.type === 'image') break
        if (s.type === 'text' && !prefixeBloc(s.extensionMessageId) && texteDeLui(s.content)) { source = s; break }
      }
    }
    let phrase = source ? texteDeLui(source.content) : ''
    if (phrase.length < PHRASE_QUIZ_MIN) phrase = (jugements.get(m.id) ?? (m.extensionMessageId ? jugements.get(m.extensionMessageId) : undefined) ?? '').trim()
    if (phrase.length < PHRASE_QUIZ_MIN) phrase = ''
    const tags = [...new Set([...m.tags, ...(source?.tags ?? [])].map(t => t.trim()).filter(Boolean))]
    if (!phrase && tags.length === 0) return
    sortie.push({
      messageId: m.id,
      noteId: note.id,
      noteTitre: note.title,
      jour: note.jour,
      image,
      phrase: phrase ? phrase.slice(0, PHRASE_QUIZ_MAX) : null,
      tags,
      sourceId: source?.id ?? null,
    })
  })
  return sortie
}

// ── Cartes de cours (lot B) ─────────────────────────────────────────────────

/** En dessous, un bloc de cours ne fait pas de carte (« Episode 12 », « OK vu »). */
export const COURS_TEXTE_MIN = 40
/** L'amorce : le premier tiers de la phrase, coupé à un mot, jamais plus long. */
export const AMORCE_MAX = 120
export const AMORCE_MIN = 12

/** Un bloc qui n'est qu'un titre (h1 à h6). */
export const estTitreSeul = (contenu: string) =>
  /^\s*<h[1-6][^>]*>[\s\S]*<\/h[1-6]>\s*$/i.test(contenu) && !/<\/h[1-6]>[\s\S]*<h[1-6]/i.test(contenu)

/** Un bloc qui n'est qu'un lien : adresse nue, ou une balise a seule. */
export function estLienNu(contenu: string): boolean {
  const html = contenu.trim()
  if (/^(<p[^>]*>\s*)?<a\s[^>]*>[^<]*<\/a>(\s*<\/p>)?$/i.test(html)) return true
  return sansAdresses(texteBrut(html)).replace(/[\s\-–:|•]+/g, '').length === 0
}

/** Le texte sans les adresses, pour juger de sa longueur. */
const sansAdresses = (t: string) => t.replace(/https?:\/\/\S+/gi, '').replace(/\s+/g, ' ').trim()

/**
 * L'amorce d'une phrase : son premier tiers, coupé à la fin d'un mot, entre
 * AMORCE_MIN et AMORCE_MAX caractères. null si la phrase est trop courte pour
 * laisser quelque chose à compléter.
 */
export function amorcer(texte: string): string | null {
  const t = texte.replace(/\s+/g, ' ').trim()
  if (t.length < COURS_TEXTE_MIN) return null
  const cible = Math.min(AMORCE_MAX, Math.max(AMORCE_MIN, Math.round(t.length / 3)))
  let fin = t.lastIndexOf(' ', cible)
  if (fin < AMORCE_MIN) {
    fin = t.indexOf(' ', cible)
    if (fin < 0 || fin > AMORCE_MAX) return null
  }
  const amorce = t.slice(0, fin).replace(/[\s,;:(\-–]+$/, '')
  return amorce.length >= AMORCE_MIN && t.length - amorce.length >= 10 ? amorce : null
}

/** Les blocs d'un devoir qui ne sont pas de lui : titre français et lien de la vidéo. */
const estEnTeteDevoir = (ext: string | null) => !!ext && /^devoir:(titre-fr|video):/.test(ext)
/** Les blocs des séries d'étude (étude de prix, backtest, rejeu) : des phrases de capture, pas des notes de cours. */
const estBlocSerie = (ext: string | null) => !!ext && /^(etude-prix|backtest|rejeu):/.test(ext)

/**
 * Les cartes de cours d'une note : chaque bloc de texte de lui assez long, ni
 * titre seul, ni lien nu, ni ligne de contexte, ni en-tête de devoir, ni phrase
 * déjà portée par une capture (exclus = les sourceId des captures).
 * seulementTagues : ne garder que les blocs qui portent un tag (ses notes de
 * concept, prises hors cours).
 */
export function extraireCartesCours(
  note: NoteQuiz,
  opts: { contexte: string; exclus?: ReadonlySet<string>; seulementTagues?: boolean },
): CandidatQuiz[] {
  const sortie: CandidatQuiz[] = []
  for (const m of [...note.messages].sort((a, b) => a.order - b.order)) {
    if (m.type !== 'text' || opts.exclus?.has(m.id)) continue
    if (opts.seulementTagues && m.tags.length === 0) continue
    if (estEnTeteDevoir(m.extensionMessageId) || estBlocSerie(m.extensionMessageId)) continue
    if (estTitreSeul(m.content) || estLienNu(m.content)) continue
    const texte = texteDeLui(m.content)
    if (!texte || sansAdresses(texte).length < COURS_TEXTE_MIN) continue
    const phrase = texte.slice(0, PHRASE_QUIZ_MAX)
    const amorce = amorcer(phrase)
    if (!amorce) continue
    sortie.push({
      messageId: m.id,
      noteId: note.id,
      noteTitre: note.title,
      jour: note.jour,
      genre: 'cours',
      image: null,
      phrase,
      tags: [...new Set(m.tags.map(t => t.trim()).filter(Boolean))],
      contexte: opts.contexte,
      amorce,
    })
  }
  return sortie
}

// ── Leitner ─────────────────────────────────────────────────────────────────

export interface CarteQuiz {
  messageId: string
  type: TypeQuestion
  /** 0 = jamais réussie ; 1 à BOITE_MAX = la boîte de Leitner. */
  boite: number
  prochaineAt: string
  vues: number
  reussites: number
  createdAt: string
}

/** L'instant d'un jour : midi UTC, toujours ce jour-là à Paris. */
export const instantDuJour = (jour: string) => new Date(`${jour}T12:00:00.000Z`)

/** La boîte et le prochain passage après une réponse. */
export function apresReponse(boite: number, su: boolean, jour: string): { boite: number; prochainJour: string } {
  const b = su ? Math.min(Math.max(0, Math.floor(boite)) + 1, BOITE_MAX) : 1
  return { boite: b, prochainJour: decalerJour(jour, INTERVALLES[b - 1]) }
}

/** Une carte est échue si son jour de passage est aujourd'hui ou passé. */
export function estEchue(prochaineAt: string | Date, jour: string): boolean {
  const j = jourParis(prochaineAt)
  return j !== null && j <= jour
}

// ── Tirage ──────────────────────────────────────────────────────────────────

export type Alea = () => number

/** Un hasard reproductible (mulberry32), pour les tests et un tirage stable par jour. */
export function aleaGraine(graine: string | number): Alea {
  let h = typeof graine === 'number' ? graine >>> 0 : 2166136261
  if (typeof graine === 'string') for (let i = 0; i < graine.length; i++) h = Math.imul(h ^ graine.charCodeAt(i), 16777619) >>> 0
  return () => {
    h = (h + 0x6d2b79f5) >>> 0
    let t = h
    t = Math.imul(t ^ (t >>> 15), t | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

export function melanger<T>(liste: readonly T[], alea: Alea): T[] {
  const t = [...liste]
  for (let i = t.length - 1; i > 0; i--) {
    const j = Math.floor(alea() * (i + 1))
    ;[t[i], t[j]] = [t[j], t[i]]
  }
  return t
}

const norm = (s: string) => s.trim().toLowerCase()

/**
 * Les choix d'une question « concept » : un des tags de la capture, et 2 ou 3
 * autres de SES tags qu'elle ne porte pas. Null s'il n'y a pas au moins 2
 * leurres (3 choix minimum).
 */
export function tirerChoix(tagsCarte: readonly string[], tousTags: readonly string[], alea: Alea, n: number = CHOIX_MAX): { choix: string[]; bonne: string } | null {
  if (tagsCarte.length === 0) return null
  const siens = new Set(tagsCarte.map(norm))
  const vus = new Set<string>()
  const leurres: string[] = []
  for (const t of tousTags) {
    const k = norm(t)
    if (!k || siens.has(k) || vus.has(k)) continue
    vus.add(k)
    leurres.push(t.trim())
  }
  if (leurres.length < 2) return null
  const bonne = tagsCarte[Math.floor(alea() * tagsCarte.length)]
  const pris = melanger(leurres, alea).slice(0, Math.max(2, Math.min(n, CHOIX_MAX) - 1))
  return { choix: melanger([bonne, ...pris], alea), bonne }
}

export interface QuestionQuiz {
  cle: string
  messageId: string
  type: TypeQuestion
  genre: GenreCarte
  /** La capture ; null pour une carte de cours. */
  image: string | null
  noteId: string
  noteTitre: string
  jour: string | null
  /** La phrase de lui : la réponse d'une question « phrase », le rappel d'une question « concept ». */
  phrase: string | null
  /** Carte de cours : la leçon ou l'épisode, et le début de sa phrase. */
  contexte: string | null
  amorce: string | null
  choix: string[] | null
  bonne: string | null
  nouvelle: boolean
  boite: number
}

export const cleCarte = (messageId: string, type: TypeQuestion) => `${messageId}:${type}`

/** Les types de question qu'une carte permet. Une carte de cours, sans capture : la phrase seule. */
export function typesPossibles(c: CandidatQuiz, tousTags: readonly string[]): TypeQuestion[] {
  const t: TypeQuestion[] = []
  if (c.phrase && (genreDe(c) === 'capture' || c.amorce)) t.push('phrase')
  if (genreDe(c) === 'capture' && c.tags.length > 0 && tirerChoix(c.tags, tousTags, () => 0) !== null) t.push('concept')
  return t
}

/** Deux listes mêlées une à une (la première prise au hasard), le reste à la suite. */
export function entrelacer<T>(a: readonly T[], b: readonly T[], alea: Alea): T[] {
  const [x, y] = alea() < 0.5 ? [a, b] : [b, a]
  const sortie: T[] = []
  for (let i = 0; i < Math.max(x.length, y.length); i++) {
    if (i < x.length) sortie.push(x[i])
    if (i < y.length) sortie.push(y[i])
  }
  return sortie
}

export const garderGenre = (filtre: FiltreQuiz) => (c: { genre?: GenreCarte }) =>
  filtre === 'tout' || (filtre === 'captures' ? genreDe(c) === 'capture' : genreDe(c) === 'cours')

/** Les nouvelles cartes déjà ouvertes aujourd'hui (plafond du jour). */
export const nouvellesDuJour = (cartes: readonly CarteQuiz[], jour: string) =>
  cartes.filter(c => jourParis(c.createdAt) === jour).length

/**
 * La session du jour : les cartes échues d'abord (les plus en retard, puis les
 * plus basses boîtes), puis des nouvelles, SESSION_MAX au plus, et pas plus de
 * NOUVELLES_PAR_JOUR nouvelles ouvertes dans la journée. Une carte dont la
 * capture ne porte plus de texte ni de tag est sautée.
 * Lot B : les nouvelles de captures et de cours se mêlent une à une (sinon
 * ses ~2 000 blocs de cours noieraient ses captures), sous le même plafond.
 * filtre : « captures » ou « cours » ne garde que ce genre, échues comprises.
 */
export function composerSession(args: {
  candidats: readonly CandidatQuiz[]
  cartes: readonly CarteQuiz[]
  tousTags: readonly string[]
  jour: string
  alea: Alea
  max?: number
  filtre?: FiltreQuiz
}): QuestionQuiz[] {
  const { cartes, tousTags, jour, alea } = args
  const candidats = args.candidats.filter(garderGenre(args.filtre ?? 'tout'))
  const max = args.max ?? SESSION_MAX
  const parMessage = new Map(candidats.map(c => [c.messageId, c]))
  const connues = new Set(cartes.map(c => cleCarte(c.messageId, c.type)))
  const questions: QuestionQuiz[] = []

  const faire = (c: CandidatQuiz, type: TypeQuestion, nouvelle: boolean, boite: number): QuestionQuiz | null => {
    let choix: string[] | null = null
    let bonne: string | null = null
    if (type === 'phrase' && !c.phrase) return null
    if (type === 'concept') {
      const t = tirerChoix(c.tags, tousTags, alea)
      if (!t) return null
      choix = t.choix
      bonne = t.bonne
    }
    if (genreDe(c) === 'cours' && (type !== 'phrase' || !c.amorce)) return null
    return {
      cle: cleCarte(c.messageId, type), messageId: c.messageId, type, genre: genreDe(c), image: c.image,
      noteId: c.noteId, noteTitre: c.noteTitre, jour: c.jour, phrase: c.phrase,
      contexte: c.contexte ?? null, amorce: c.amorce ?? null, choix, bonne, nouvelle, boite,
    }
  }

  const echues = cartes
    .filter(c => estEchue(c.prochaineAt, jour))
    .sort((a, b) => (a.prochaineAt < b.prochaineAt ? -1 : a.prochaineAt > b.prochaineAt ? 1 : a.boite - b.boite))
  for (const carte of echues) {
    if (questions.length >= max) break
    const c = parMessage.get(carte.messageId)
    if (!c) continue
    const q = faire(c, carte.type, false, carte.boite)
    if (q) questions.push(q)
  }

  let place = Math.min(max - questions.length, Math.max(0, NOUVELLES_PAR_JOUR - nouvellesDuJour(cartes, jour)))
  if (place <= 0) return questions
  // Une seule question par capture dans une session, et les deux types mêlés.
  const dejaLa = new Set(questions.map(q => q.messageId))
  // On ne passe en revue que ce qui peut entrer (place x 4 par genre au plus,
  // pour ne pas tirer les choix de milliers de blocs à chaque accueil).
  const tirer = (liste: readonly CandidatQuiz[]) => {
    const pris: { c: CandidatQuiz; type: TypeQuestion }[] = []
    for (const c of melanger(liste, alea)) {
      if (pris.length >= place * 4) break
      if (dejaLa.has(c.messageId)) continue
      const types = typesPossibles(c, tousTags).filter(t => !connues.has(cleCarte(c.messageId, t)))
      if (types.length === 0) continue
      pris.push({ c, type: types[Math.floor(alea() * types.length)] })
    }
    return pris
  }
  const possibles = entrelacer(
    tirer(candidats.filter(c => genreDe(c) === 'capture')),
    tirer(candidats.filter(c => genreDe(c) === 'cours')),
    alea,
  )
  for (const { c, type } of possibles) {
    if (place <= 0) break
    const q = faire(c, type, true, 0)
    if (!q) continue
    questions.push(q)
    place--
  }
  return questions
}

// ── Série, points, médailles ────────────────────────────────────────────────

export interface ProfilQuiz {
  points: number
  serie: number
  meilleureSerie: number
  /** Le dernier jour (heure de Paris) où il a répondu à une carte. */
  dernierJour: string | null
  sues: number
  vues: number
}

export const PROFIL_VIDE: ProfilQuiz = { points: 0, serie: 0, meilleureSerie: 0, dernierJour: null, sues: 0, vues: 0 }

/** La série affichée : elle tient si le dernier jour est aujourd'hui ou hier. */
export function serieEnCours(p: ProfilQuiz, jour: string): number {
  if (!p.dernierJour) return 0
  return p.dernierJour === jour || p.dernierJour === decalerJour(jour, -1) ? p.serie : 0
}

/** Le profil après une réponse. */
export function profilApres(p: ProfilQuiz, su: boolean, jour: string): ProfilQuiz {
  let serie = p.serie
  if (p.dernierJour !== jour) serie = p.dernierJour === decalerJour(jour, -1) ? p.serie + 1 : 1
  return {
    points: p.points + (su ? POINTS_SU : POINTS_A_REVOIR),
    serie,
    meilleureSerie: Math.max(p.meilleureSerie, serie),
    dernierJour: jour,
    sues: p.sues + (su ? 1 : 0),
    vues: p.vues + 1,
  }
}

export const medaillesDe = (sues: number) => MEDAILLES.filter(m => sues >= m.seuil)

/** Les médailles franchies entre deux comptes de cartes sues. */
export const medaillesFranchies = (avant: number, apres: number) =>
  MEDAILLES.filter(m => avant < m.seuil && apres >= m.seuil)

/** La prochaine médaille et ce qu'il reste à faire, null quand tout est gagné. */
export function prochaineMedaille(sues: number): { medaille: Medaille; reste: number } | null {
  const m = MEDAILLES.find(x => sues < x.seuil)
  return m ? { medaille: m, reste: m.seuil - sues } : null
}

/** « 1 carte », « 3 cartes ». */
export const libelleCartes = (n: number) => `${n} carte${n > 1 ? 's' : ''}`
