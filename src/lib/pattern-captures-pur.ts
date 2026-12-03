// Captures d'une fiche pattern (03/12/2026) : le déclencheur montré, pas
// seulement écrit. La fiche garde une liste d'URLs d'images (Pattern.captures).
// Deux sources : une capture déjà dans ses notes, ou une neuve envoyée par
// POST /api/patterns/capture sous `${userId}/patterns/` du bucket
// extension-images. Module PUR : scripts/verifier-pattern-captures.mjs.

export const MAX_CAPTURES = 12
export const MAX_RECENTES = 24
export const MAX_OCTETS = 8_000_000

/** Types d'image acceptés à l'envoi, avec leur extension de fichier. */
export const TYPES_IMAGE: Record<string, string> = {
  'image/png': 'png',
  'image/jpeg': 'jpg',
  'image/webp': 'webp',
  'image/gif': 'gif',
}

/** Préfixe public du stockage d'un membre : tout ce qu'il a envoyé vit dessous. */
export function prefixeStockage(supabaseUrl: string, userId: string): string {
  return `${supabaseUrl.replace(/\/+$/, '')}/storage/v1/object/public/extension-images/${userId}/`
}

function estHttps(s: string): boolean {
  try { return new URL(s).protocol === 'https:' } catch { return false }
}

export type ListeLue =
  | { ok: true; captures: string[] }
  | { ok: false; erreur: string }

/**
 * Forme de la liste : un tableau de chaînes https, sans doublon (le premier
 * gardé, l'ordre conservé), 12 au plus. Les espaces autour sont retirés.
 */
export function normaliserCaptures(brut: unknown): ListeLue {
  if (!Array.isArray(brut)) return { ok: false, erreur: 'captures doit être une liste' }
  const vues = new Set<string>()
  const captures: string[] = []
  for (const v of brut) {
    if (typeof v !== 'string') return { ok: false, erreur: 'chaque capture doit être une adresse' }
    const s = v.trim()
    if (!estHttps(s)) return { ok: false, erreur: 'chaque capture doit être une adresse https' }
    if (vues.has(s)) continue
    vues.add(s)
    captures.push(s)
  }
  if (captures.length > MAX_CAPTURES) return { ok: false, erreur: `${MAX_CAPTURES} captures au plus par fiche` }
  return { ok: true, captures }
}

/**
 * Appartenance : une URL est à lui si elle est sous son préfixe de stockage,
 * ou si elle figure parmi les captures de ses propres notes. `dejaSurLaFiche`
 * garde acceptées celles que la fiche porte déjà (validées à leur ajout ; une
 * note supprimée depuis ne doit pas bloquer le retrait d'une autre capture).
 */
export function estAuMembre(
  url: string,
  ctx: { prefixe: string; capturesNotes: ReadonlySet<string>; dejaSurLaFiche?: ReadonlySet<string> },
): boolean {
  if (url.startsWith(ctx.prefixe) && !url.slice(ctx.prefixe.length).includes('..')) return true
  if (ctx.capturesNotes.has(url)) return true
  return ctx.dejaSurLaFiche?.has(url) ?? false
}

/** Les URLs de la liste qui ne lui appartiennent pas (vide = tout est accepté). */
export function capturesRefusees(
  captures: readonly string[],
  ctx: { prefixe: string; capturesNotes: ReadonlySet<string>; dejaSurLaFiche?: ReadonlySet<string> },
): string[] {
  return captures.filter(u => !estAuMembre(u, ctx))
}

/** Les URLs à chercher dans ses notes : celles qui ne sont ni sous son préfixe ni déjà sur la fiche. */
export function aChercherDansLesNotes(captures: readonly string[], prefixe: string, dejaSurLaFiche: ReadonlySet<string>): string[] {
  return captures.filter(u => !u.startsWith(prefixe) && !dejaSurLaFiche.has(u))
}

export type ImageLue =
  | { ok: true; mime: string; ext: string; octets: Buffer }
  | { ok: false; erreur: string; statut: number }

/** Lit une data URL d'image (base64), types image seulement, 8 Mo au plus. */
export function lireDataUrlImage(brut: unknown): ImageLue {
  if (typeof brut !== 'string') return { ok: false, erreur: 'Image manquante', statut: 400 }
  const m = brut.match(/^data:([a-z0-9.+/-]+);base64,([\s\S]*)$/i)
  if (!m) return { ok: false, erreur: 'Format d\'image non reconnu', statut: 400 }
  const mime = m[1].toLowerCase()
  const ext = TYPES_IMAGE[mime]
  if (!ext) return { ok: false, erreur: 'Seules les images PNG, JPEG, WebP ou GIF sont acceptées', statut: 415 }
  // Taille avant décodage : 4 caractères base64 = 3 octets.
  if (Math.floor(m[2].length * 3 / 4) > MAX_OCTETS + 3) return { ok: false, erreur: 'Image trop lourde (8 Mo au plus)', statut: 413 }
  const octets = Buffer.from(m[2], 'base64')
  if (octets.length === 0) return { ok: false, erreur: 'Image vide', statut: 400 }
  if (octets.length > MAX_OCTETS) return { ok: false, erreur: 'Image trop lourde (8 Mo au plus)', statut: 413 }
  return { ok: true, mime, ext, octets }
}

/**
 * Captures récentes de ses notes, à proposer dans « Depuis mes notes » :
 * blocs déjà triés du plus récent au plus ancien, https seulement, sans
 * doublon, 24 au plus.
 */
export function capturesRecentes<T extends { src: string | null }>(blocs: readonly T[], max = MAX_RECENTES): (T & { src: string })[] {
  const vues = new Set<string>()
  const out: (T & { src: string })[] = []
  for (const b of blocs) {
    if (!b.src || !estHttps(b.src) || vues.has(b.src)) continue
    vues.add(b.src)
    out.push(b as T & { src: string })
    if (out.length >= max) break
  }
  return out
}
