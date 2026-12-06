// Cours libres (lot 1, 06/12/2026) : une formation suivie hors de l'Académie
// (playlist YouTube, cours Skool, autre), avec ses épisodes et les notes du
// membre. Trois portes : un dossier du Carnet marqué « formation »
// (folderFormation dans POST /api/notes, origine 'carnet'), le geste « Ajouter
// une formation » de « Mes cours » (origine 'journal'), plus tard un import
// Notion (origine 'import_notion'). Tables CoursLibre et CoursLibreEpisode,
// migration prisma/migrations-manual/20261206180000_cours_libre.sql.
// Fonctions pures : aucune base, aucun réseau.
import { lireCours } from './cours-pur'

export type PlateformeLibre = 'youtube' | 'skool' | 'autre'
export type OrigineLibre = 'carnet' | 'journal' | 'import_notion'

export const PLATEFORMES_LIBRES: PlateformeLibre[] = ['youtube', 'skool', 'autre']
export const LIBELLE_PLATEFORME: Record<PlateformeLibre, string> = { youtube: 'YouTube', skool: 'Skool', autre: 'Autre' }

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

export function estUuid(v: unknown): v is string {
  return typeof v === 'string' && UUID.test(v)
}

function texte(v: unknown, max: number): string | undefined {
  if (typeof v !== 'string') return undefined
  const t = v.replace(/\s+/g, ' ').trim()
  return t ? t.slice(0, max) : undefined
}

function adresse(v: unknown): string | undefined {
  const u = texte(v, 2000)
  return u && /^https?:\/\//i.test(u) ? u : undefined
}

function plateforme(v: unknown): PlateformeLibre {
  return PLATEFORMES_LIBRES.includes(v as PlateformeLibre) ? (v as PlateformeLibre) : 'autre'
}

// ─── Réception du Carnet ─────────────────────────────────────────────────────

export type FolderFormation = { folderId: string; nom: string; plateforme: PlateformeLibre; url?: string; moduleSlug?: string }

/** Valide `folderFormation` reçu du Carnet. null si absent ou inutilisable
 *  (jamais d'erreur : la synchronisation de la note passe quand même). */
export function nettoyerFolderFormation(brut: unknown): FolderFormation | null {
  if (!brut || typeof brut !== 'object' || Array.isArray(brut)) return null
  const o = brut as Record<string, unknown>
  const folderId = texte(o.folderId, 200)
  const nom = texte(o.nom, 300)
  if (!folderId || !nom) return null
  const ff: FolderFormation = { folderId, nom, plateforme: plateforme(o.plateforme) }
  const url = adresse(o.url)
  if (url) ff.url = url
  const moduleSlug = texte(o.moduleSlug, 200)
  if (moduleSlug) ff.moduleSlug = moduleSlug
  return ff
}

/** Avec un moduleSlug, le dossier est une formation de l'Académie : la note
 *  reste sous elle, rien n'est créé. Sinon, upsert du cours libre du dossier. */
export function actionFolderFormation(ff: FolderFormation | null): 'upsert' | 'rien' {
  return ff && !ff.moduleSlug ? 'upsert' : 'rien'
}

/** Instant de la vidéo pour un bloc : entier >= 0, sinon null (ignoré). */
export function nettoyerPositionSec(v: unknown): number | null {
  if (typeof v !== 'number' || !Number.isFinite(v) || v < 0) return null
  return Math.min(Math.floor(v), 2_000_000_000)
}

/** Les positions à écrire, par id de bloc du Carnet (extensionMessageId). */
export function positionsDesBlocs(messages: unknown): { ext: string; p: number }[] {
  if (!Array.isArray(messages)) return []
  const out: { ext: string; p: number }[] = []
  for (const m of messages) {
    if (!m || typeof m !== 'object') continue
    const o = m as { id?: unknown; positionSec?: unknown }
    const p = nettoyerPositionSec(o.positionSec)
    if (typeof o.id === 'string' && o.id && p !== null) out.push({ ext: o.id, p })
  }
  return out
}

/** Le cours reçu est-il écrit sur la note existante ? Un cours manuel remplace
 *  celui déjà stocké ; sinon le cours n'est posé qu'une fois (jamais réécrit). */
export function coursAEcrire(existant: unknown, nouveau: { manuel?: boolean } | null): boolean {
  if (!nouveau) return false
  return existant == null || nouveau.manuel === true
}

// ─── Section d'une note dans une formation libre ────────────────────────────

export type FolderLigne = { id: string; name: string; parentId: string | null }

/** La note est-elle dans la formation du dossier `formationFolderId`, et sous
 *  quelle section ? undefined = hors formation ; null = à la racine de la
 *  formation ; sinon le nom du sous-dossier (une note = un épisode). */
export function sectionDeNote(noteFolderId: string | null | undefined, formationFolderId: string | null, folders: Map<string, FolderLigne>): string | null | undefined {
  if (!noteFolderId || !formationFolderId) return undefined
  if (noteFolderId === formationFolderId) return null
  const f = folders.get(noteFolderId)
  if (f && f.parentId === formationFolderId) return f.name.trim() || 'Sans nom'
  return undefined
}

// ─── Geste « Ajouter une formation » ────────────────────────────────────────

export function nettoyerNouvelleFormation(brut: unknown): { titre: string; plateforme: PlateformeLibre; url: string | null } | null {
  if (!brut || typeof brut !== 'object') return null
  const o = brut as Record<string, unknown>
  const titre = texte(o.titre, 300)
  if (!titre) return null
  return { titre, plateforme: plateforme(o.plateforme), url: adresse(o.url) ?? null }
}

export function nettoyerNouvelEpisode(brut: unknown): { titre: string; url: string | null; titreAnglais: string | null; section: string | null } | null {
  if (!brut || typeof brut !== 'object') return null
  const o = brut as Record<string, unknown>
  const titre = texte(o.titre, 300)
  if (!titre) return null
  return { titre, url: adresse(o.url) ?? null, titreAnglais: texte(o.titreAnglais, 300) ?? null, section: texte(o.section, 200) ?? null }
}

// ─── Panneau de « Mes cours » ───────────────────────────────────────────────

export type CoursLibreLigne = { id: string; titre: string; plateforme: string; url: string | null; folderId: string | null; origine: string; creeLe: string }
export type EpisodeLigne = { id: string; coursId: string; ordre: number; titre: string; titreAnglais: string | null; url: string | null; section: string | null }
export type NoteLigne = { id: string; titre: string; date: string; folderId: string | null; sourceUrl: string | null; cours: unknown }

export type NoteLibre = { id: string; titre: string; date: string }
export type EpisodeLibre = { id: string; titre: string; titreAnglais: string | null; url: string | null; noteId: string | null; notes: NoteLibre[] }
export type SectionLibre = { titre: string | null; episodes: EpisodeLibre[] }
export type FormationLibre = {
  id: string; titre: string; plateforme: PlateformeLibre; url: string | null; origine: OrigineLibre
  dossier: boolean; nbEpisodes: number; nbNotes: number; sections: SectionLibre[]
}

function grouper(episodes: { section: string | null; e: EpisodeLibre }[]): SectionLibre[] {
  const sections: SectionLibre[] = []
  for (const { section, e } of episodes) {
    let s = sections.find(x => x.titre === section)
    if (!s) { s = { titre: section, episodes: [] }; sections.push(s) }
    s.episodes.push(e)
  }
  // Sans section en tête, comme les leçons de l'Académie (tri stable).
  return sections.sort((a, b) => (a.titre === null ? 0 : 1) - (b.titre === null ? 0 : 1))
}

/** Une formation libre neuve, vide (réponse du geste de création). */
export function formationVide(c: CoursLibreLigne): FormationLibre {
  return construireFormationsLibres([c], [], [], [])[0]
}

/** Les formations libres du membre, avec leurs épisodes et ses notes :
 *  1. les épisodes prévus (à la main ou importés), dans leur ordre ;
 *  2. une note rattachée à la main (cours.coursLibreId) va sous son épisode
 *     (cours.episodeId), sinon elle est un épisode à elle seule ;
 *  3. une note du dossier de la formation, ou d'un de ses sous-dossiers (le
 *     nom du sous-dossier = la section), est un épisode ; aucune ligne
 *     CoursLibreEpisode n'est créée pour elle.
 *  Une note n'apparaît qu'une fois ; le rattachement à la main l'emporte. */
export function construireFormationsLibres(cours: CoursLibreLigne[], episodes: EpisodeLigne[], notes: NoteLigne[], folders: FolderLigne[]): FormationLibre[] {
  const parId = new Map(folders.map(f => [f.id, f]))
  const notesLues = notes.map(n => ({ ...n, c: lireCours(n.cours) }))
  const vues = new Set<string>()
  const formations: FormationLibre[] = []
  const tri = (a: NoteLigne, b: NoteLigne) => a.date.localeCompare(b.date)

  for (const c of cours) {
    const prevus = episodes.filter(e => e.coursId === c.id).sort((a, b) => a.ordre - b.ordre)
    const parEpisode = new Map<string, EpisodeLibre>()
    const liste: { section: string | null; e: EpisodeLibre }[] = []
    for (const e of prevus) {
      const ep: EpisodeLibre = { id: e.id, titre: e.titre, titreAnglais: e.titreAnglais, url: e.url, noteId: null, notes: [] }
      parEpisode.set(e.id, ep)
      liste.push({ section: e.section, e: ep })
    }

    const commeEpisode = (n: typeof notesLues[number], section: string | null) => {
      const url = n.c?.url ?? (n.sourceUrl && /^https?:\/\//i.test(n.sourceUrl) ? n.sourceUrl : null)
      liste.push({ section, e: { id: `note-${n.id}`, titre: n.titre, titreAnglais: null, url, noteId: n.id, notes: [] } })
    }

    // Rattachées à la main d'abord (la plus ancienne en premier).
    for (const n of notesLues.filter(x => x.c?.coursLibreId === c.id).sort(tri)) {
      vues.add(n.id)
      const ep = n.c?.episodeId ? parEpisode.get(n.c.episodeId) : undefined
      if (ep) ep.notes.push({ id: n.id, titre: n.titre, date: n.date })
      else commeEpisode(n, null)
    }
    // Puis le dossier de la formation et ses sous-dossiers.
    if (c.folderId) {
      for (const n of notesLues.filter(x => !vues.has(x.id) && !x.c?.coursLibreId).sort(tri)) {
        const section = sectionDeNote(n.folderId, c.folderId, parId)
        if (section === undefined) continue
        vues.add(n.id)
        commeEpisode(n, section)
      }
    }

    const nbNotes = liste.reduce((t, x) => t + (x.e.noteId ? 1 : 0) + x.e.notes.length, 0)
    formations.push({
      id: c.id, titre: c.titre, plateforme: plateforme(c.plateforme), url: c.url,
      origine: (['carnet', 'journal', 'import_notion'].includes(c.origine) ? c.origine : 'journal') as OrigineLibre,
      dossier: !!c.folderId, nbEpisodes: liste.length, nbNotes, sections: grouper(liste),
    })
  }
  return formations
}
