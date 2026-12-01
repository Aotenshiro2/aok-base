// Glossaire du Journal (01/12/2026, go de Brice : V1, V2 et V3).
// Table GlossaireTerme, clé nomNormalise comme ConceptLecon : les leçons d'un
// terme sont les liens 'valide' de ConceptLecon / ConceptFormation pour ce nom
// (même circuit propose / valide, écran /cours/liens). Un membre ne voit que les
// termes 'valide' ; les pages du PDF et les leçons ne s'affichent que s'il a
// accès à leur formation (formationsAccessibles, toutes pour l'équipe).
import { prisma } from '@/lib/db'
import { formationsAccessibles, porteDuMembreServeur } from '@/lib/cours-catalogue'
import { urlLecon } from '@/lib/cours-pur'
import { trouverTermes, type StatutTerme, type TermeGlossaire } from '@/lib/glossaire-pur'

type Ligne = {
  id: string; terme: string; nomNormalise: string; synonymes: string[]; anglais: string | null
  definition: string; explication: string | null; passages: string[]
}

const versTerme = (t: Ligne): TermeGlossaire => ({
  id: t.id, terme: t.terme, nomNormalise: t.nomNormalise, synonymes: t.synonymes, anglais: t.anglais,
  definition: t.definition, explication: t.explication, nbPages: t.passages.length,
})

/** Les termes validés, de A à Z. Liste vide si la base flanche. */
export async function termesValides(): Promise<TermeGlossaire[]> {
  try {
    const rows = await prisma.glossaireTerme.findMany({
      where: { statut: 'valide' },
      select: { id: true, terme: true, nomNormalise: true, synonymes: true, anglais: true, definition: true, explication: true, passages: true },
    })
    return rows.map(versTerme).sort((a, b) => a.terme.localeCompare(b.terme, 'fr'))
  } catch {
    return []
  }
}

/** Les termes validés qui correspondent à ce nom de concept (nom, synonyme ou nom
 *  anglais, aux accents et au pluriel près). Plusieurs quand le mot a plusieurs
 *  sens (« macro »). Vide sinon. */
export async function termesDuConcept(nomConcept: string): Promise<TermeGlossaire[]> {
  return trouverTermes(nomConcept, await termesValides())
}

export type PageDuTerme = { page: number; document: string; url: string }
export type LeconDuTerme = { titre: string; formation: string; url: string; genre: 'formation' | 'lecon' }
export type DetailTerme = {
  pages: PageDuTerme[]
  lecons: LeconDuTerme[]
  /** Pages ou leçons existent mais le membre n'a pas accès à leur formation. */
  horsAcces: number
}

/** Au clic : les pages du PDF et les leçons d'un terme validé, filtrées par
 *  l'accès du membre. null si le terme n'existe pas ou n'est pas validé. */
export async function detailTerme(id: string, userId: string, email: string | null): Promise<DetailTerme | null> {
  const t = await prisma.glossaireTerme.findFirst({ where: { id, statut: 'valide' }, select: { nomNormalise: true, passages: true } })
  if (!t) return null
  const [acces, porte, pages, formations, lecons] = await Promise.all([
    formationsAccessibles(userId, email),
    porteDuMembreServeur(userId),
    t.passages.length
      ? prisma.$queryRaw<{ page: number; document: string; module_id: string | null; module_slug: string; lecon_slug: string }[]>`
          select p.page, coalesce(p.document, p.lecon_titre) as document, m.id::text as module_id, p.module_slug, p.lecon_slug
          from public.academie_passages p
          left join public.academie_modules m on m.slug = p.module_slug and m.statut = 'publie'
          where p.id = any(${t.passages}::text[]) and p.page is not null
          order by p.page`
      : Promise.resolve([]),
    prisma.$queryRaw<{ id: string; titre: string; slug: string; lecons: bigint }[]>`
      select m.id::text as id, m.titre, m.slug,
             (select count(*) from public.academie_lecons l where l.module_id = m.id and l.statut = 'publie') as lecons
      from public."ConceptFormation" cf
      join public.academie_modules m on m.id = cf."moduleId" and m.statut = 'publie'
      where cf."nomNormalise" = ${t.nomNormalise} and cf.statut = 'valide'
      order by m.ordre nulls last, m.titre
      limit 6`,
    prisma.$queryRaw<{ titre: string; formation: string; module_id: string; module_slug: string; lecon_slug: string }[]>`
      select l.titre, m.titre as formation, m.id::text as module_id, m.slug as module_slug, l.slug as lecon_slug
      from public."ConceptLecon" cl
      join public.academie_lecons l on l.id = cl."leconId" and l.statut = 'publie'
      join public.academie_modules m on m.id = l.module_id and m.statut = 'publie'
      where cl."nomNormalise" = ${t.nomNormalise} and cl.statut = 'valide'
      order by (cl.trouve = 'titre') desc nulls last, cl.score desc nulls last, l.titre
      limit 12`,
  ])
  let horsAcces = 0
  const ouvert = (moduleId: string | null) => {
    if (moduleId && acces.has(moduleId)) return true
    horsAcces++
    return false
  }
  const modulesMontres = new Set<string>()
  const detail: DetailTerme = { pages: [], lecons: [], horsAcces: 0 }
  for (const p of pages) {
    if (!ouvert(p.module_id)) continue
    detail.pages.push({ page: p.page, document: p.document, url: urlLecon(porte, p.module_slug, p.lecon_slug) })
  }
  for (const f of formations) {
    if (!ouvert(f.id)) continue
    modulesMontres.add(f.id)
    const n = Number(f.lecons)
    detail.lecons.push({ titre: f.titre, formation: `Formation entière · ${n} leçon${n > 1 ? 's' : ''}`, url: `/cours#f-${f.slug}`, genre: 'formation' })
  }
  for (const l of lecons) {
    if (modulesMontres.has(l.module_id)) continue
    if (!ouvert(l.module_id)) continue
    detail.lecons.push({ titre: l.titre, formation: l.formation, url: urlLecon(porte, l.module_slug, l.lecon_slug), genre: 'lecon' })
  }
  detail.horsAcces = horsAcces
  return detail
}

// ── Équipe ─────────────────────────────────────────────────────────────────

export type TermeEquipe = TermeGlossaire & { source: string; statut: StatutTerme; origine: string | null; lecons: number }

/** Tous les termes pour l'écran de l'équipe, les « à voir » d'abord. */
export async function termesEquipe(): Promise<TermeEquipe[]> {
  const [rows, lecons] = await Promise.all([
    prisma.glossaireTerme.findMany({
      select: { id: true, terme: true, nomNormalise: true, synonymes: true, anglais: true, definition: true, explication: true, passages: true, source: true, statut: true, origine: true },
    }),
    prisma.$queryRaw<{ nom: string; n: bigint }[]>`
      select "nomNormalise" as nom, count(*) as n from public."ConceptLecon" where statut = 'valide' group by 1`,
  ])
  const parNom = new Map(lecons.map(l => [l.nom, Number(l.n)]))
  const ordre: Record<string, number> = { propose: 0, valide: 1, ecarte: 2 }
  return rows
    .map(r => ({ ...versTerme(r), source: r.source, statut: r.statut as StatutTerme, origine: r.origine, lecons: parNom.get(r.nomNormalise) ?? 0 }))
    .sort((a, b) => (ordre[a.statut] ?? 9) - (ordre[b.statut] ?? 9) || a.terme.localeCompare(b.terme, 'fr'))
}

/** Pose un statut sur des termes (équipe seulement, vérifié par l'appelant). */
export async function poserStatutTermes(ids: string[], statut: StatutTerme, userId: string): Promise<number> {
  const r = await prisma.glossaireTerme.updateMany({
    where: { id: { in: ids } },
    data: { statut, validePar: statut === 'propose' ? null : userId, valideLe: statut === 'propose' ? null : new Date() },
  })
  return r.count
}

export type Correction = { terme?: string; definition?: string; explication?: string | null; synonymes?: string[] }

/** Corrige un terme (équipe seulement). Le nom normalisé suit le terme : un nom
 *  déjà pris par un autre terme est refusé (renvoie false). */
export async function corrigerTerme(id: string, c: Correction, userId: string): Promise<boolean> {
  const data: Record<string, unknown> = { validePar: userId }
  if (c.terme) {
    const nom = c.terme.trim().toLowerCase()
    const autre = await prisma.glossaireTerme.findFirst({ where: { nomNormalise: nom, NOT: { id } }, select: { id: true } })
    if (autre) return false
    data.terme = c.terme
    data.nomNormalise = nom
  }
  if (c.definition) data.definition = c.definition
  if (c.explication !== undefined) data.explication = c.explication
  if (c.synonymes) data.synonymes = c.synonymes
  const r = await prisma.glossaireTerme.updateMany({ where: { id }, data })
  return r.count === 1
}
