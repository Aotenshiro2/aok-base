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
