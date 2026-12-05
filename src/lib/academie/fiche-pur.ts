// La fiche de cours CACHEE d'une lecon (05/12/2026) : la logique pure des
// routes GET /api/academie/fiche et /api/academie/fiche/image (servies au
// Carnet du Trader), et de scripts/ecrire-fiche-cours.mjs (depot d'une fiche).
//
// Aucun import de serveur ici : le verificateur (scripts/verifier-fiche-cours.mjs)
// et le script de depot chargent ce fichier tel quel.

/** Le bucket Supabase Storage des images de fiche : le bucket PRIVE de l'academie (pieces jointes protegees). */
export const BUCKET_IMAGES_FICHE = 'academie-ressources'

/** L'origine publique du Journal : les url d'image servies sont TOUJOURS absolues en https. */
export const ORIGINE_JOURNAL = 'https://journal.aoknowledge.com'

/** L'en-tete que le Carnet envoie (informatif : la route ne l'exige pas, le jeton fait foi). */
export const SOURCE_EXTENSION = 'trading-notes-extension'

/** Les deux identifiants du Carnet (Chrome Web Store et chargement local), memes valeurs que connexion-adresse-pur.ts. */
const ORIGINES_CARNET = new Set([
  'chrome-extension://phajegonlmgnjkkfdooedoddnmgpheic',
  'chrome-extension://klggbgjkojkcblgodajdjhhineocchbe',
])

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i
const SLUG = /^[a-z0-9]+(-[a-z0-9]+)*$/

export type StatutFiche = 'brouillon' | 'relue'
export type ImageFiche = { cle: string; alt: string }

/** Une ligne de academie_fiches telle que la rend $queryRaw. */
export type LigneFiche = {
  id: string
  lecon_id: string
  titre: string
  contenu: string | null
  images: unknown
  statut: string
  maj_le: Date | string | null
}

export type FicheServie = {
  id: string
  leconId: string
  titre: string
  contenu: string
  images: { url: string; alt: string }[]
  statut: StatutFiche
  majLe: string | null
}

// ---------------------------------------------------------------------------
// La demande et le choix de la lecon
// ---------------------------------------------------------------------------

export type DemandeFiche = { leconId: string | null; module: string | null; lecon: string | null }

export const estUuid = (v: unknown): v is string => typeof v === 'string' && UUID.test(v)

/** ?module=<slug>&lecon=<slug>[&leconId=<uuid>] ; null si rien d'utilisable. */
export function lireDemandeFiche(params: URLSearchParams): DemandeFiche | null {
  const brut = (k: string) => (params.get(k) ?? '').trim()
  const leconId = estUuid(brut('leconId')) ? brut('leconId').toLowerCase() : null
  const slugModule = SLUG.test(brut('module')) && brut('module').length <= 120 ? brut('module') : null
  const lecon = SLUG.test(brut('lecon')) && brut('lecon').length <= 120 ? brut('lecon') : null
  if (!leconId && !(slugModule && lecon)) return null
  return { leconId, module: slugModule, lecon }
}

type CatalogueMinimal = {
  modules: readonly { id: string; slug: string }[]
  lecons: readonly { id: string; moduleId: string; slug: string }[]
}

/**
 * L'id de la lecon demandee : leconId valide d'abord (sans consulter le
 * catalogue, la route lit la lecon fraiche et juge), sinon slug du module +
 * slug de la lecon dans le catalogue visible. null si introuvable.
 */
export function choisirLecon(d: DemandeFiche, catalogue: CatalogueMinimal | null): string | null {
  if (d.leconId) return d.leconId
  if (!d.module || !d.lecon || !catalogue) return null
  const mod = catalogue.modules.find(m => m.slug === d.module)
  if (!mod) return null
  return catalogue.lecons.find(l => l.moduleId === mod.id && l.slug === d.lecon)?.id ?? null
}

/** Le catalogue n'est utile que sans leconId valide. */
export const besoinDuCatalogue = (d: DemandeFiche) => !d.leconId

// ---------------------------------------------------------------------------
// L'issue de la route : 204 identique pour tout ce qui ne se sert pas
// ---------------------------------------------------------------------------

export type IssueFiche =
  | { status: 204 }
  | { status: 429; corps: { refus: 'quota' } }
  | { status: 200; corps: { fiche: FicheServie } }

/**
 * La decision, dans cet ordre : lecon trouvee et ouverte pour ce compte,
 * fiche presente, quota. Lecon introuvable, pas d'acces, pas de fiche (ou
 * table absente) : le MEME 204 sans corps, rien a deviner. quotaOk n'est
 * consulte (et le compteur lu) qu'une fois la fiche trouvee.
 */
export function issueFiche(e: {
  leconOuverte: boolean
  fiche: LigneFiche | null
  quotaOk: boolean | null
  origine: string
}): IssueFiche {
  if (!e.leconOuverte || !e.fiche) return { status: 204 }
  if (e.quotaOk !== true) return { status: 429, corps: { refus: 'quota' } }
  return { status: 200, corps: { fiche: ficheServie(e.fiche, e.origine) } }
}

/** Le statut d'une lecon (et de son module) qui laisse servir une fiche : publie seulement. */
export const leconServable = (l: { statut: string; moduleStatut: string } | null) =>
  !!l && l.statut === 'publie' && l.moduleStatut === 'publie'

// ---------------------------------------------------------------------------
// Les images : cles, url absolues, types
// ---------------------------------------------------------------------------

const EXTENSIONS: Record<string, string> = {
  png: 'image/png',
  jpg: 'image/jpeg',
  jpeg: 'image/jpeg',
  webp: 'image/webp',
}

/** Une cle de Storage sure : segments [a-z0-9._-], pas de « .. », extension d'image. */
export function cleValide(cle: unknown): cle is string {
  if (typeof cle !== 'string' || cle.length === 0 || cle.length > 300) return false
  if (cle.startsWith('/') || cle.includes('..') || cle.includes('//')) return false
  if (!/^[A-Za-z0-9._\/-]+$/.test(cle)) return false
  return typeImage(cle) !== null
}

/** Le Content-Type d'une cle d'apres son extension, null hors png / jpeg / webp. */
export function typeImage(cle: string): string | null {
  const ext = cle.split('.').pop()?.toLowerCase() ?? ''
  return EXTENSIONS[ext] ?? null
}

/** Les images de la ligne, nettoyees : cles valides, sans doublon, alt en texte. */
export function imagesPropres(images: unknown): ImageFiche[] {
  if (!Array.isArray(images)) return []
  const vues = new Set<string>()
  const sortie: ImageFiche[] = []
  for (const i of images) {
    const o = (i ?? {}) as { cle?: unknown; alt?: unknown }
    if (!cleValide(o.cle) || vues.has(o.cle)) continue
    vues.add(o.cle)
    sortie.push({ cle: o.cle, alt: typeof o.alt === 'string' ? o.alt.slice(0, 300) : '' })
  }
  return sortie
}

/** La cle demandee figure-t-elle dans les images de la fiche ? */
export const cleAutorisee = (images: unknown, cle: unknown): cle is string =>
  cleValide(cle) && imagesPropres(images).some(i => i.cle === cle)

/**
 * L'origine des url d'image : FICHE_ORIGINE_PUBLIQUE si c'est une origine
 * https, sinon https://journal.aoknowledge.com. En dev seulement (NODE_ENV
 * different de production), une origine http://localhost[:port] est toleree.
 * Jamais derivee de la requete : pas de http ni d'hote force par un en-tete.
 */
export function origineImages(env: Record<string, string | undefined>): string {
  const brut = (env.FICHE_ORIGINE_PUBLIQUE ?? '').trim().replace(/\/+$/, '')
  if (/^https:\/\/[a-z0-9.-]+(:\d+)?$/i.test(brut)) return brut
  if (env.NODE_ENV !== 'production' && /^http:\/\/localhost(:\d+)?$/i.test(brut)) return brut
  return ORIGINE_JOURNAL
}

/** L'url absolue d'une image de fiche (GET, meme Bearer que la fiche). */
export function urlImage(origine: string, ficheId: string, cle: string): string {
  return `${origine}/api/academie/fiche/image?id=${encodeURIComponent(ficheId)}&cle=${encodeURIComponent(cle)}`
}

/** Une url servie au Carnet est-elle absolue en https ? (le Carnet ecarte le reste) */
export const estHttpsAbsolue = (u: string) => /^https:\/\/[^/\s]+\/\S*$/i.test(u)

// Une image Markdown : ![alt](cible) ou ![alt](cible "titre").
const IMAGE_MD = /!\[([^\]]*)\]\(\s*<?([^)\s>]+)>?(\s+"[^"]*")?\s*\)/g

/**
 * Le contenu servi : chaque image Markdown dont la cible est une cle de la
 * fiche est reecrite vers son url absolue. Une cible qui n'est pas une cle
 * listee reste telle quelle (le Carnet l'ecartera si elle n'est pas en https).
 */
export function contenuAvecUrls(contenu: string, images: ImageFiche[], urlDe: (cle: string) => string): string {
  const cles = new Set(images.map(i => i.cle))
  return contenu.replace(IMAGE_MD, (tout, alt: string, cible: string, titre: string | undefined) =>
    cles.has(cible) ? `![${alt}](${urlDe(cible)}${titre ?? ''})` : tout)
}

const dateIso = (d: Date | string | null): string | null => {
  if (!d) return null
  const t = d instanceof Date ? d : new Date(d)
  return Number.isNaN(t.getTime()) ? null : t.toISOString()
}

/** La fiche telle que le Carnet la recoit. Un statut inconnu est servi comme 'brouillon'. */
export function ficheServie(l: LigneFiche, origine: string): FicheServie {
  const images = imagesPropres(l.images)
  const urlDe = (cle: string) => urlImage(origine, l.id, cle)
  return {
    id: l.id,
    leconId: l.lecon_id,
    titre: l.titre,
    contenu: contenuAvecUrls(l.contenu ?? '', images, urlDe),
    images: images.map(i => ({ url: urlDe(i.cle), alt: i.alt })),
    statut: l.statut === 'relue' ? 'relue' : 'brouillon',
    majLe: dateIso(l.maj_le),
  }
}

// ---------------------------------------------------------------------------
// Base et CORS
// ---------------------------------------------------------------------------

/** Table ou colonne absente (migration pas appliquee) : 42P01, 42703, P2021, P2022. */
export function estTableAbsente(err: unknown): boolean {
  if (!err) return false
  const e = err as { code?: unknown; meta?: { code?: unknown }; message?: unknown }
  const codes = [e.code, e.meta?.code].map(c => String(c ?? ''))
  if (codes.some(c => ['42P01', '42703', 'P2021', 'P2022'].includes(c))) return true
  const message = String(e.message ?? (typeof err === 'string' ? err : ''))
  return /42P01|42703/.test(message) || (/academie_fiches/.test(message) && /does not exist/.test(message))
}

/** CORS des deux routes : le Carnet seulement (ses fetch MV3 passent outre, le preflight reste propre). */
export function corsFiche(origin: string | null): Record<string, string> {
  if (!origin || !ORIGINES_CARNET.has(origin)) return {}
  return {
    'Access-Control-Allow-Origin': origin,
    'Access-Control-Allow-Methods': 'GET, OPTIONS',
    'Access-Control-Allow-Headers': 'Authorization, X-Extension-Source',
    'Access-Control-Max-Age': '86400',
    Vary: 'Origin',
  }
}

// ---------------------------------------------------------------------------
// Le depot (scripts/ecrire-fiche-cours.mjs) : en-tete, titre, liens d'image
// ---------------------------------------------------------------------------

/** L'uuid de la ligne « id Académie : <uuid> » de l'en-tete, null sinon. */
// ---------------------------------------------------------------------------
// La partie test d'une fiche (choix A de Brice, 05/12/2026). Dans
// 04-fiche-eleve.md, l'orchestre l'encadre :
//   <!-- test:debut statut=valide -->  (ou statut=non-valide)
//   ## Ce que le test a montre
//   ...
//   <!-- test:fin -->
// valide : le contenu reste, les deux commentaires partent. Tout le reste
// (non-valide, statut absent ou inconnu, debut sans fin) : le bloc entier
// part, commentaires compris. Plusieurs blocs : chacun a part. Le filtre se
// fait AVANT l'ecriture : une partie non validee n'entre jamais en base.
// ---------------------------------------------------------------------------

const BALISE_DEBUT = /^\s*<!--\s*test:debut(?:\s+statut=([a-z-]+))?\s*-->\s*$/i
const BALISE_FIN = /^\s*<!--\s*test:fin\s*-->\s*$/i

export type BlocTest = { statut: string | null; garde: boolean; ferme: boolean }

export function filtrerPartiesTest(md: string): { md: string; blocs: BlocTest[] } {
  const lignes = md.split('\n')
  const sortie: string[] = []
  const blocs: BlocTest[] = []
  let i = 0
  while (i < lignes.length) {
    const d = BALISE_DEBUT.exec(lignes[i])
    if (!d) {
      if (!BALISE_FIN.test(lignes[i])) sortie.push(lignes[i]) // une fin orpheline part seule
      i++
      continue
    }
    let j = i + 1
    while (j < lignes.length && !BALISE_DEBUT.test(lignes[j]) && !BALISE_FIN.test(lignes[j])) j++
    const ferme = j < lignes.length && BALISE_FIN.test(lignes[j])
    const statut = d[1]?.toLowerCase() ?? null
    const garde = ferme && statut === 'valide'
    blocs.push({ statut, garde, ferme })
    if (garde) sortie.push(...lignes.slice(i + 1, j))
    i = ferme ? j + 1 : j // sans fin : on retire jusqu'au debut suivant ou la fin du fichier
  }
  return { md: sortie.join('\n').replace(/\n{3,}/g, '\n\n'), blocs }
}

/**
 * Le corps de la fiche, sans l'en-tete interne du Testeur (05/12/2026) : le
 * premier titre « # ... » (deja dans la colonne titre), la ligne « id
 * Academie : ... » et tout paragraphe qui commence par « Reserve du Testeur ».
 * Le reste est garde tel quel.
 */
export function corpsDeFiche(md: string): string {
  const paragraphes = md.replace(/\r\n/g, '\n').split(/\n[ \t]*\n/)
  let titreVu = false
  const gardes = paragraphes.map(p => p.split('\n').filter(l => {
    if (!titreVu && /^#\s+\S/.test(l)) { titreVu = true; return false }
    return !/^\s*id\s+acad[ée]mie\s*:/i.test(l)
  }).join('\n')).filter(p => p.trim() && !/^\s*r[ée]serve du testeur\b/i.test(p))
  return gardes.join('\n\n').trim() + '\n'
}

export function lireIdAcademie(md: string): string | null {
  const m = md.match(/^[\s>*_-]*id\s+acad[eé]mie\s*\**\s*:\s*\**\s*`?([0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12})`?/im)
  return m ? m[1].toLowerCase() : null
}

/** Le premier titre de niveau 1 (« # Titre »), null sinon. */
export function titreDuMarkdown(md: string): string | null {
  const m = md.match(/^#[ \t]+(.+?)[ \t#]*$/m)
  return m ? m[1].trim() : null
}

/** Une cible d'image relative au dossier de la fiche (ni http, ni data:, ni absolue). */
export const cibleRelative = (c: string) => !/^([a-z][a-z0-9+.-]*:|\/|#)/i.test(c)

/** %20 et accents encodes decodes ; une sequence % invalide reste telle quelle. */
function decoder(c: string): string {
  try { return decodeURIComponent(c) } catch { return c }
}

/** Les images relatives du Markdown, dans l'ordre, sans doublon : [{ chemin, alt }]. */
export function imagesRelatives(md: string): { chemin: string; alt: string }[] {
  const vus = new Set<string>()
  const sortie: { chemin: string; alt: string }[] = []
  for (const m of md.matchAll(IMAGE_MD)) {
    const chemin = decoder(m[2])
    if (!cibleRelative(chemin) || vus.has(chemin)) continue
    vus.add(chemin)
    sortie.push({ chemin, alt: m[1].trim() })
  }
  return sortie
}

/** Un nom de fichier sur pour une cle : minuscules, [a-z0-9-], sans accent. */
export function nomPropre(nom: string): string {
  const base = nom.replace(/\.[^.\/]+$/, '').split('/').pop() ?? ''
  const propre = base.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase()
    .replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 80)
  return propre || 'image'
}

/**
 * Les cles de Storage des images d'une lecon : fiches/<leconId>/<nom>.webp,
 * stables (meme fichier source = meme cle, une mise a jour ecrase), uniques
 * (-2, -3 sur un nom deja pris).
 */
export function clesDesImages(leconId: string, chemins: string[], ext = 'webp'): Map<string, string> {
  const prises = new Set<string>()
  const sortie = new Map<string, string>()
  for (const chemin of chemins) {
    const nom = nomPropre(chemin)
    let cle = `fiches/${leconId}/${nom}.${ext}`
    for (let i = 2; prises.has(cle); i++) cle = `fiches/${leconId}/${nom}-${i}.${ext}`
    prises.add(cle)
    sortie.set(chemin, cle)
  }
  return sortie
}

/** Le contenu a enregistrer : chaque image relative pointe sur sa cle (la route la rend absolue au service). */
export function reecrireLiensImages(md: string, cles: Map<string, string>): string {
  return md.replace(IMAGE_MD, (tout, alt: string, cible: string, titre: string | undefined) => {
    const cle = cles.get(decoder(cible))
    return cle ? `![${alt}](${cle}${titre ?? ''})` : tout
  })
}
