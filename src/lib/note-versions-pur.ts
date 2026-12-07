// Versions d'une note (07/12/2026), logique pure. Le côté base est dans
// note-versions-serveur.ts, la table dans
// prisma/migrations-manual/20261207180000_note_version.sql.
//
// La mécanique (validée par Brice le 07/12) :
// - une note reste modifiable ;
// - à la PREMIÈRE modification faite après la journée de la note (heure de
//   Paris), le Journal garde une copie figée de la note telle qu'elle était :
//   la « version du jour » (sorte 'jour', une seule par note) ;
// - les modifications suivantes vont dans un historique simple (sorte
//   'modif') : l'état de la note juste avant l'écriture, seulement s'il a
//   changé depuis la dernière entrée (empreinte), et au plus une entrée par
//   note toutes les 10 minutes (la plus récente remplace l'autre dans la
//   fenêtre).
import { createHash } from 'node:crypto'
import { jourParis } from '@/lib/journal-du-jour-pur'

export type SorteVersion = 'jour' | 'modif'

export interface BlocInstantane {
  ext: string | null
  type: string
  content: string
  order: number
  tradeRef: string | null
}

export interface JugementInstantane {
  id: string
  grade: string
  phrase: string
  causeCategory: string | null
  tradeRef: string | null
  messageRef: string | null
}

/** La copie d'une note : ce que le membre a écrit, rien de technique. */
export interface Instantane {
  titre: string
  trades: unknown
  /** HTML d'origine, gardé seulement pour une note sans bloc (anciennes notes). */
  contenu: string | null
  messages: BlocInstantane[]
  annotations: JugementInstantane[]
}

/** La note telle que lue en base (sous-ensemble). */
export interface NoteLue {
  title: string
  content: string | null
  trades: unknown
  messages: { extensionMessageId: string | null; type: string; content: string; order: number; tradeRef: string | null }[]
  annotations: { id: string; grade: string; phrase: string; causeCategory: string | null; tradeRef: string | null; messageRef: string | null }[]
}

export const FENETRE_MS = 10 * 60 * 1000

const cmp = (a: string, b: string) => (a < b ? -1 : a > b ? 1 : 0)

export function instantane(n: NoteLue): Instantane {
  const messages = [...n.messages]
    .sort((a, b) => a.order - b.order)
    .map(m => ({ ext: m.extensionMessageId ?? null, type: m.type, content: m.content, order: m.order, tradeRef: m.tradeRef ?? null }))
  const annotations = [...n.annotations]
    .map(a => ({ id: a.id, grade: a.grade, phrase: a.phrase, causeCategory: a.causeCategory ?? null, tradeRef: a.tradeRef ?? null, messageRef: a.messageRef ?? null }))
    .sort((a, b) => cmp(a.id, b.id))
  return {
    titre: n.title,
    trades: n.trades ?? null,
    contenu: messages.length === 0 ? (n.content ?? '') : null,
    messages,
    annotations,
  }
}

/** JSON aux clés triées : deux contenus égaux donnent la même chaîne. */
export function jsonStable(v: unknown): string {
  if (v === null || v === undefined || typeof v !== 'object') return JSON.stringify(v ?? null)
  if (Array.isArray(v)) return `[${v.map(jsonStable).join(',')}]`
  const o = v as Record<string, unknown>
  return `{${Object.keys(o).filter(k => o[k] !== undefined).sort().map(k => `${JSON.stringify(k)}:${jsonStable(o[k])}`).join(',')}}`
}

/** Empreinte du contenu (sha256 du JSON stable). */
export const empreinte = (i: Instantane) => createHash('sha256').update(jsonStable(i)).digest('hex')

/** Le jour d'une note (AAAA-MM-JJ, Paris) : sa date de capture, sinon sa première entrée en base. Même règle que le journal du jour et le calendrier. */
export const jourDeLaNote = (n: { createdAt: Date | string | null; firstSyncAt: Date | string | null }) => jourParis(n.createdAt ?? n.firstSyncAt)

/** La modification tombe-t-elle après la journée de la note, à l'heure de Paris ? */
export function apresSaJournee(jourNote: string | null, maintenant: Date): boolean {
  const j = jourParis(maintenant)
  return !!jourNote && !!j && j > jourNote
}

export interface EntreeConnue { id: string; sorte: SorteVersion; empreinte: string; createdAt: Date }

export type Decision =
  | { action: 'rien' }
  | { action: 'jour' }
  | { action: 'ajouter' }
  | { action: 'remplacer'; id: string }
  | { action: 'retirer'; id: string }

/**
 * Que faire de l'état ACTUEL de la note (juste avant une écriture) ?
 * `entrees` : les versions déjà gardées, de la plus ancienne à la plus récente.
 */
export function decider(p: { jourNote: string | null; maintenant: Date; entrees: EntreeConnue[]; empreinteActuelle: string }): Decision {
  if (!apresSaJournee(p.jourNote, p.maintenant)) return { action: 'rien' }
  const jour = p.entrees.find(e => e.sorte === 'jour')
  if (!jour) return { action: 'jour' }
  const derniere = p.entrees[p.entrees.length - 1]
  if (derniere.empreinte === p.empreinteActuelle) return { action: 'rien' }
  if (derniere.sorte === 'modif' && p.maintenant.getTime() - derniere.createdAt.getTime() < FENETRE_MS) {
    // Dans la fenêtre : la plus récente remplace. Revenue à l'état d'avant : l'entrée n'a plus lieu d'être.
    const avant = p.entrees[p.entrees.length - 2]
    if (avant && avant.empreinte === p.empreinteActuelle) return { action: 'retirer', id: derniere.id }
    return { action: 'remplacer', id: derniere.id }
  }
  return { action: 'ajouter' }
}

/**
 * Un PATCH de jugement change-t-il le contenu ? « reviewed » seul (la
 * relecture marquée) est technique : pas de version pour ça.
 */
export function patchJugementChangeContenu(b: { grade?: unknown; phrase?: unknown; causeCategory?: unknown }): boolean {
  return b.grade != null || (typeof b.phrase === 'string' && b.phrase.trim() !== '') || b.causeCategory !== undefined
}

/** Texte brut d'un bloc HTML, pour les résumés. */
export function texteBrut(html: string): string {
  return html.replace(/<br\s*\/?>/gi, ' ').replace(/<[^>]*>/g, ' ').replace(/&nbsp;/g, ' ').replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/\s+/g, ' ').trim()
}

const cleBloc = (m: BlocInstantane, i: number) => m.ext ?? `#${i}`
const pluriel = (n: number, un: string, plus: string) => `${n} ${n > 1 ? plus : un}`

export interface Changement {
  /** Les phrases du résumé : « Titre modifié », « 2 blocs modifiés »… */
  resume: string[]
  /** Ce qu'il y avait avant, pour les blocs texte modifiés ou retirés (borné). */
  avant: string[]
}

const IMAGES = new Set(['image', 'screenshot'])

/** Ce qui a changé entre deux états. */
export function comparer(a: Instantane, b: Instantane): Changement {
  const resume: string[] = []
  const avant: string[] = []
  if (a.titre !== b.titre) { resume.push('Titre modifié'); avant.push(`Titre : ${a.titre}`) }
  const parCleA = new Map(a.messages.map((m, i) => [cleBloc(m, i), m]))
  const parCleB = new Map(b.messages.map((m, i) => [cleBloc(m, i), m]))
  let modifies = 0, ajoutes = 0, retires = 0, imagesAjoutees = 0, imagesRetirees = 0
  for (const [k, m] of parCleA) {
    const n = parCleB.get(k)
    if (!n) {
      if (IMAGES.has(m.type)) imagesRetirees++
      else { retires++; const t = texteBrut(m.content); if (t) avant.push(t) }
    } else if (n.content !== m.content || n.type !== m.type || n.tradeRef !== m.tradeRef) {
      modifies++
      if (!IMAGES.has(m.type) && n.content !== m.content) { const t = texteBrut(m.content); if (t) avant.push(t) }
    }
  }
  for (const [k, m] of parCleB) if (!parCleA.has(k)) { if (IMAGES.has(m.type)) imagesAjoutees++; else ajoutes++ }
  if (modifies) resume.push(pluriel(modifies, 'bloc modifié', 'blocs modifiés'))
  if (ajoutes) resume.push(pluriel(ajoutes, 'bloc ajouté', 'blocs ajoutés'))
  if (retires) resume.push(pluriel(retires, 'bloc retiré', 'blocs retirés'))
  if (imagesAjoutees) resume.push(pluriel(imagesAjoutees, 'capture ajoutée', 'captures ajoutées'))
  if (imagesRetirees) resume.push(pluriel(imagesRetirees, 'capture retirée', 'captures retirées'))
  if (!modifies && !ajoutes && !retires && !imagesAjoutees && !imagesRetirees
    && jsonStable(a.messages.map(m => cleBloc(m, 0))) !== jsonStable(b.messages.map(m => cleBloc(m, 0)))) resume.push('Blocs réordonnés')
  if ((a.contenu ?? '') !== (b.contenu ?? '')) resume.push('Texte modifié')
  if (jsonStable(a.trades) !== jsonStable(b.trades)) resume.push('Trades modifiés')
  const jA = new Map(a.annotations.map(j => [j.id, j]))
  const jB = new Map(b.annotations.map(j => [j.id, j]))
  let jChanges = 0
  for (const [id, j] of jA) {
    const k = jB.get(id)
    if (!k || k.grade !== j.grade || k.phrase !== j.phrase || k.causeCategory !== j.causeCategory) {
      jChanges++
      avant.push(`Jugement ${j.grade} : ${j.phrase}`)
    }
  }
  for (const id of jB.keys()) if (!jA.has(id)) jChanges++
  if (jChanges) resume.push(jChanges > 1 ? `${jChanges} jugements A/B/C modifiés` : 'Jugement A/B/C modifié')
  if (resume.length === 0) resume.push('Modification mineure')
  return { resume, avant: avant.map(t => (t.length > 240 ? `${t.slice(0, 239)}…` : t)).slice(0, 8) }
}

const FORMAT_HEURE = new Intl.DateTimeFormat('fr-FR', { timeZone: 'Europe/Paris', day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' })
/** « 7 déc. 2026, 14:05 », heure de Paris. */
export const dateHeureParis = (d: Date | string) => FORMAT_HEURE.format(new Date(d))

export interface LigneHistorique { date: string; resume: string[]; avant: string[] }

/**
 * L'historique lisible : chaque état gardé comparé au précédent, puis l'état
 * actuel comparé au dernier gardé. `etats[0]` est la version du jour.
 * La date d'une ligne : l'instant où cet état a été constaté.
 */
export function historique(etats: { contenu: Instantane; date: Date | string }[], actuel: { contenu: Instantane; date: Date | string }): LigneHistorique[] {
  const lignes: LigneHistorique[] = []
  const suite = [...etats, actuel]
  for (let i = 1; i < suite.length; i++) {
    const avant = suite[i - 1].contenu, apres = suite[i].contenu
    if (jsonStable(avant) === jsonStable(apres)) continue
    lignes.push({ date: dateHeureParis(suite[i].date), ...comparer(avant, apres) })
  }
  return lignes
}

/**
 * Les écritures qui ne déclenchent JAMAIS de version (elles ne changent pas ce
 * que le membre a écrit). scripts/verifier-versions.mjs vérifie que ces
 * fichiers n'appellent pas la capture.
 */
export const ECRITURES_TECHNIQUES = [
  'src/lib/journal-du-jour-serveur.ts', // Message."rangement" (UT, étape de routine, métadonnées)
  'src/lib/cours-libre-serveur.ts', // Message."positionSec" (instant de la vidéo)
  'src/app/api/canvas', // réorganisation du canvas d'étude (copie de travail)
  'src/app/api/messages', // tags d'un bloc (MessageTag), hors de la copie
] as const
