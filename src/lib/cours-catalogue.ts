// Base des cours, étape 1 (30/11/2026) : le catalogue de l'Académie lu dans la
// base partagée (lecture seule, aucune table nouvelle), avec les notes de cours
// du membre rangées sous chaque leçon. Cadrage validé par Brice le 30/11 :
// toutes les formations publiées, repère « tu y as accès », leçons ouvertes sur
// la porte de sa dernière note de cours, sinon aoknowledge.com.
import { Prisma } from '@prisma/client'
import { prisma } from '@/lib/db'
import { lireCours, slugsAcademie, porteDuMembre, urlLecon, voisines } from '@/lib/cours-pur'

type Ligne = {
  module_id: string; module_slug: string; module_titre: string; parcours: string | null
  section_id: string | null; section_titre: string | null
  lecon_id: string; lecon_slug: string; lecon_titre: string; duree_s: number | null
}

export type NoteDeLecon = { id: string; titre: string; date: string }
export type LeconCatalogue = { id: string; slug: string; titre: string; dureeS: number | null; url: string; notes: NoteDeLecon[] }
export type SectionCatalogue = { id: string | null; titre: string | null; lecons: LeconCatalogue[] }
export type FormationCatalogue = {
  id: string; slug: string; titre: string; parcours: string | null
  acces: boolean; nbLecons: number; nbNotes: number; sections: SectionCatalogue[]
}

// Ordre d'une formation : sections dans leur ordre (leçons sans section en
// tête), puis leçons dans leur ordre. Même tri pour le catalogue et les voisines.
const TRI = Prisma.sql`order by m.ordre nulls last, m.titre, coalesce(s.ordre, -1), l.ordre, l.titre`

async function lignes(moduleId?: string): Promise<Ligne[]> {
  const filtre = moduleId ? Prisma.sql`and m.id = ${moduleId}::uuid` : Prisma.empty
  return prisma.$queryRaw<Ligne[]>`
    select m.id::text as module_id, m.slug as module_slug, m.titre as module_titre, m.parcours,
           s.id::text as section_id, s.titre as section_titre,
           l.id::text as lecon_id, l.slug as lecon_slug, l.titre as lecon_titre, l.duree_s
    from public.academie_modules m
    join public.academie_lecons l on l.module_id = m.id and l.statut = 'publie'
    left join public.academie_sections s on s.id = l.section_id
    where m.statut = 'publie' ${filtre}
    ${TRI}`
}

/** Formations ouvertes au membre : toutes pour un admin de l'Académie
 *  (profiles.role), sinon un accès en cours (non retiré, non échu) par une
 *  offre qui ouvre tout, ou qui contient la formation ou une de ses sections. */
export async function formationsAccessibles(userId: string, email: string | null): Promise<Set<string>> {
  try {
    const rows = await prisma.$queryRaw<{ id: string }[]>`
      select m.id::text as id
      from public.academie_modules m
      where m.statut = 'publie' and (
        exists (select 1 from public.profiles p where p.id = ${userId}::uuid and p.role::text = 'admin')
        or exists (
        select 1 from public.academie_acces a
        join public.academie_offres o on o.id = a.offre_id
        where (a.user_id = ${userId}::uuid or (${email}::text is not null and lower(a.email) = lower(${email}::text)))
          and a.retire_le is null
          and (a.fin is null or a.fin > now())
          and (o.ouvre_tout or exists (
            select 1 from public.academie_offre_contenus c
            where c.offre_id = o.id
              and (c.module_id = m.id or c.section_id in (select id from public.academie_sections where module_id = m.id))
          ))
        )
      )`
    return new Set(rows.map(r => r.id))
  } catch {
    return new Set()
  }
}

/** Notes de cours du membre, de la plus récente à la plus ancienne. */
async function notesDeCours(userId: string) {
  const notes = await prisma.note.findMany({
    where: { userId, deletedAt: null, cours: { not: Prisma.DbNull } },
    select: { id: true, title: true, cours: true, sourceUrl: true, lastModifiedAt: true },
    orderBy: { lastModifiedAt: 'desc' },
    take: 2000,
  })
  return notes.map(n => ({ ...n, c: lireCours(n.cours) })).filter(n => n.c)
}

export async function porteDuMembreServeur(userId: string): Promise<string> {
  const notes = await notesDeCours(userId)
  return porteDuMembre(notes.map(n => n.c!.url))
}

export async function catalogueCours(userId: string, email: string | null): Promise<{ porte: string; formations: FormationCatalogue[] }> {
  const [rows, acces, notes] = await Promise.all([lignes(), formationsAccessibles(userId, email), notesDeCours(userId)])
  const porte = porteDuMembre(notes.map(n => n.c!.url))

  // Notes rangées par leçon : leconId d'abord, sinon les slugs de l'URL.
  const parSlugs = new Map(rows.map(r => [`${r.module_slug}/${r.lecon_slug}`, r.lecon_id]))
  const notesParLecon = new Map<string, NoteDeLecon[]>()
  for (const n of notes) {
    const slugs = slugsAcademie(n.c!.url)
    const id = n.c!.leconId ?? (slugs ? parSlugs.get(`${slugs.module}/${slugs.lecon}`) : undefined)
    if (!id) continue
    const liste = notesParLecon.get(id) ?? []
    liste.push({ id: n.id, titre: n.title, date: n.lastModifiedAt.toISOString() })
    notesParLecon.set(id, liste)
  }

  const formations: FormationCatalogue[] = []
  for (const r of rows) {
    let f = formations[formations.length - 1]
    if (!f || f.id !== r.module_id) {
      f = { id: r.module_id, slug: r.module_slug, titre: r.module_titre, parcours: r.parcours, acces: acces.has(r.module_id), nbLecons: 0, nbNotes: 0, sections: [] }
      formations.push(f)
    }
    let s = f.sections[f.sections.length - 1]
    if (!s || s.id !== r.section_id) {
      s = { id: r.section_id, titre: r.section_titre, lecons: [] }
      f.sections.push(s)
    }
    const notesLecon = notesParLecon.get(r.lecon_id) ?? []
    s.lecons.push({ id: r.lecon_id, slug: r.lecon_slug, titre: r.lecon_titre, dureeS: r.duree_s, url: urlLecon(porte, r.module_slug, r.lecon_slug), notes: notesLecon })
    f.nbLecons++
    f.nbNotes += notesLecon.length
  }
  return { porte, formations }
}

export type LeconVoisine = { id: string; titre: string; url: string }
export type VoisinesCours = {
  formation: string; formationSlug: string; rang: number; total: number
  precedente: LeconVoisine | null; suivante: LeconVoisine | null
}

/** Leçon précédente et suivante d'une leçon, dans l'ordre de sa formation. */
export async function voisinesCours(userId: string, leconId: string): Promise<VoisinesCours | null> {
  const mod = await prisma.$queryRaw<{ module_id: string }[]>`
    select l.module_id::text as module_id from public.academie_lecons l where l.id = ${leconId}::uuid limit 1`
  if (!mod[0]) return null
  const [rows, porte] = await Promise.all([lignes(mod[0].module_id), porteDuMembreServeur(userId)])
  const liste = rows.map(r => ({ id: r.lecon_id, titre: r.lecon_titre, url: urlLecon(porte, r.module_slug, r.lecon_slug) }))
  const v = voisines(liste, leconId)
  if (!v || !rows[0]) return null
  return { formation: rows[0].module_titre, formationSlug: rows[0].module_slug, ...v }
}
