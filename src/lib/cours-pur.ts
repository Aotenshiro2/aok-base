// Cours d'une note du Carnet (30/11/2026) : la leçon ou la vidéo sur laquelle
// la note a été prise. Envoyé par le Carnet (>= 1.12.0) dans POST /api/notes,
// stocké dans Note.cours (jsonb). Le Journal marche avec toute formation ;
// l'Académie AOK en est seulement le cas le plus riche (leconId rapproché par
// les slugs de l'URL https://aoknowledge.com/academie/<module>/<lecon>).
// Fonctions pures : aucune base, aucun réseau.

export type PlateformeCours = 'academie' | 'skool' | 'youtube' | 'autre'

export type CoursNote = {
  plateforme: PlateformeCours
  formation?: string
  lecon: string
  url: string
  leconId?: string
  positionSec?: number
  // Cours libres (lot 1, 06/12/2026) : cours choisi à la main dans le Carnet
  // (remplace le cours déjà stocké), et rattachement à une formation libre
  // (CoursLibre.id) et à un de ses épisodes (CoursLibreEpisode.id).
  manuel?: boolean
  coursLibreId?: string
  episodeId?: string
}

const PLATEFORMES: PlateformeCours[] = ['academie', 'skool', 'youtube', 'autre']
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

function texte(v: unknown, max: number): string | undefined {
  if (typeof v !== 'string') return undefined
  const t = v.replace(/\s+/g, ' ').trim()
  return t ? t.slice(0, max) : undefined
}

/** Valide et borne le champ `cours` reçu du Carnet. null si absent ou inutilisable. */
export function nettoyerCours(brut: unknown): CoursNote | null {
  if (!brut || typeof brut !== 'object' || Array.isArray(brut)) return null
  const o = brut as Record<string, unknown>
  const plateforme = PLATEFORMES.includes(o.plateforme as PlateformeCours) ? (o.plateforme as PlateformeCours) : 'autre'
  const lecon = texte(o.lecon, 300)
  const url = texte(o.url, 2000)
  if (!lecon || !url || !/^https?:\/\//i.test(url)) return null
  const cours: CoursNote = { plateforme, lecon, url }
  const formation = texte(o.formation, 300)
  if (formation) cours.formation = formation
  if (typeof o.leconId === 'string' && UUID.test(o.leconId)) cours.leconId = o.leconId.toLowerCase()
  if (typeof o.positionSec === 'number' && Number.isFinite(o.positionSec) && o.positionSec >= 0) {
    cours.positionSec = Math.floor(o.positionSec)
  }
  if (o.manuel === true) cours.manuel = true
  if (typeof o.coursLibreId === 'string' && UUID.test(o.coursLibreId)) cours.coursLibreId = o.coursLibreId.toLowerCase()
  if (typeof o.episodeId === 'string' && UUID.test(o.episodeId)) cours.episodeId = o.episodeId.toLowerCase()
  return cours
}

/** Slugs module et leçon d'une URL de leçon de l'Académie, sinon null.
 *  L'Académie a deux portes, même base : aoknowledge.com et melaniechart.com
 *  (academie.melaniechart.com, le site de Mélanie). */
export function slugsAcademie(url: string): { module: string; lecon: string } | null {
  let u: URL
  try { u = new URL(url) } catch { return null }
  if (!/(^|\.)(aoknowledge|melaniechart)\.com$/i.test(u.hostname)) return null
  const parts = u.pathname.split('/').filter(Boolean)
  if (parts.length !== 3 || parts[0] !== 'academie') return null
  const ok = (s: string) => /^[a-z0-9][a-z0-9-]*$/i.test(s)
  const [, module, lecon] = parts.map(p => decodeURIComponent(p))
  return ok(module) && ok(lecon) ? { module, lecon } : null
}

/** Libellé court affiché sur une note : « Formation · Leçon ». */
export function libelleCours(c: CoursNote): string {
  return c.formation ? `${c.formation} · ${c.lecon}` : c.lecon
}

/** Lit un Note.cours venu de la base (jsonb), en tolérant les vieux formats. */
export function lireCours(v: unknown): CoursNote | null {
  return nettoyerCours(v)
}

// ─── Base des cours (étape 1, 30/11/2026) ────────────────────────────────────
// Le catalogue vient de la base de l'Académie (academie_modules, _sections,
// _lecons), la même pour ses deux portes. Le Journal ne copie rien.

export const PORTE_AOK = 'https://aoknowledge.com'

/** Le site qui ouvre les leçons pour ce membre : celui de sa dernière note de
 *  cours prise sur l'Académie (urls de la plus récente à la plus ancienne),
 *  sinon aoknowledge.com (choix de Brice, 30/11). */
export function porteDuMembre(urls: string[]): string {
  for (const url of urls) {
    if (!slugsAcademie(url)) continue
    try { return new URL(url).origin } catch { /* suivante */ }
  }
  return PORTE_AOK
}

/** Adresse d'une leçon sur la porte donnée. */
export function urlLecon(porte: string, moduleSlug: string, leconSlug: string): string {
  return `${porte}/academie/${encodeURIComponent(moduleSlug)}/${encodeURIComponent(leconSlug)}`
}

/** Leçon précédente et suivante dans l'ordre de la formation (déjà triée). */
export function voisines<T extends { id: string }>(lecons: T[], id: string):
  { precedente: T | null; suivante: T | null; rang: number; total: number } | null {
  const i = lecons.findIndex(l => l.id === id)
  if (i < 0) return null
  return {
    precedente: i > 0 ? lecons[i - 1] : null,
    suivante: i < lecons.length - 1 ? lecons[i + 1] : null,
    rang: i + 1,
    total: lecons.length,
  }
}
