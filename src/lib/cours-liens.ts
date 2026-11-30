// Base des cours, étapes 2 et 3 (30/11/2026) : les liens concept -> leçon
// (table ConceptLecon). Pré-remplis par la recherche en 'propose', validés ou
// écartés par l'équipe (profiles.role = 'admin'). Un membre ne voit que les
// liens 'valide', de leçons et formations publiées, APRÈS ses propres notes.
import { prisma } from '@/lib/db'
import { roleAcademie } from '@/lib/academie/droits'
import { porteDuMembre, urlLecon } from '@/lib/cours-pur'
import { porteDuMembreServeur } from '@/lib/cours-catalogue'

export async function estEquipe(userId: string): Promise<boolean> {
  try { return (await roleAcademie(userId)) === 'admin' } catch { return false }
}

export type LeconDuConcept = { id: string; titre: string; formation: string; url: string; tesNotes: number }

/** Leçons validées qui enseignent ce concept, avec le nombre de notes de cours
 *  du membre sur chacune. Liste vide si rien n'est validé ou si la base flanche. */
export async function leconsDuConcept(userId: string, nomConcept: string): Promise<LeconDuConcept[]> {
  const nom = nomConcept.trim().toLowerCase()
  try {
    const rows = await prisma.$queryRaw<{ id: string; titre: string; formation: string; module_slug: string; lecon_slug: string }[]>`
      select l.id::text as id, l.titre, m.titre as formation, m.slug as module_slug, l.slug as lecon_slug
      from public."ConceptLecon" cl
      join public.academie_lecons l on l.id = cl."leconId" and l.statut = 'publie'
      join public.academie_modules m on m.id = l.module_id and m.statut = 'publie'
      where cl."nomNormalise" = ${nom} and cl."statut" = 'valide'
      order by (cl.trouve = 'titre') desc nulls last, cl.score desc nulls last, l.titre
      limit 20`
    if (rows.length === 0) return []
    const ids = rows.map(r => r.id)
    const [porte, notes] = await Promise.all([
      porteDuMembreServeur(userId),
      prisma.$queryRaw<{ lecon: string; n: bigint }[]>`
        select n.cours->>'leconId' as lecon, count(*) as n
        from public."Note" n
        where n."userId" = ${userId} and n."deletedAt" is null and n.cours->>'leconId' = any(${ids})
        group by 1`,
    ])
    const parLecon = new Map(notes.map(x => [x.lecon, Number(x.n)]))
    return rows.map(r => ({
      id: r.id, titre: r.titre, formation: r.formation,
      url: urlLecon(porte, r.module_slug, r.lecon_slug),
      tesNotes: parLecon.get(r.id) ?? 0,
    }))
  } catch {
    return []
  }
}

export type LienAValider = { id: string; leconId: string; titre: string; formation: string; url: string; trouve: string | null; score: number | null; statut: string }
export type ConceptAValider = { nom: string; membres: number; proposes: number; valides: number; liens: LienAValider[] }

/** Pour l'écran de l'équipe : les concepts qui ont au moins un lien, les plus
 *  employés par les membres d'abord. */
export async function liensAValider(): Promise<ConceptAValider[]> {
  const rows = await prisma.$queryRaw<{ id: string; nom: string; lecon_id: string; titre: string; formation: string; module_slug: string; lecon_slug: string; trouve: string | null; score: number | null; statut: string }[]>`
    select cl.id, cl."nomNormalise" as nom, l.id::text as lecon_id, l.titre, m.titre as formation,
           m.slug as module_slug, l.slug as lecon_slug, cl.trouve, cl.score, cl.statut
    from public."ConceptLecon" cl
    join public.academie_lecons l on l.id = cl."leconId"
    join public.academie_modules m on m.id = l.module_id
    order by cl."nomNormalise", (cl.trouve = 'titre') desc nulls last, cl.score desc nulls last`
  const membres = await prisma.$queryRaw<{ nom: string; n: bigint }[]>`
    select lower(btrim(name)) as nom, count(distinct "userId") as n from public."Tag" group by 1`
  const nbMembres = new Map(membres.map(m => [m.nom, Number(m.n)]))
  const porte = porteDuMembre([])
  const parNom = new Map<string, ConceptAValider>()
  for (const r of rows) {
    let c = parNom.get(r.nom)
    if (!c) { c = { nom: r.nom, membres: nbMembres.get(r.nom) ?? 0, proposes: 0, valides: 0, liens: [] }; parNom.set(r.nom, c) }
    if (r.statut === 'propose') c.proposes++
    if (r.statut === 'valide') c.valides++
    c.liens.push({ id: r.id, leconId: r.lecon_id, titre: r.titre, formation: r.formation, url: urlLecon(porte, r.module_slug, r.lecon_slug), trouve: r.trouve, score: r.score, statut: r.statut })
  }
  return [...parNom.values()].sort((a, b) => (b.proposes > 0 ? 1 : 0) - (a.proposes > 0 ? 1 : 0) || b.membres - a.membres || a.nom.localeCompare(b.nom))
}

/** Pose un statut sur des liens (équipe seulement, vérifié par l'appelant). */
export async function poserStatut(ids: string[], statut: 'valide' | 'rejete' | 'propose', userId: string): Promise<number> {
  const r = await prisma.conceptLecon.updateMany({
    where: { id: { in: ids } },
    data: { statut, validePar: statut === 'propose' ? null : userId, valideLe: statut === 'propose' ? null : new Date() },
  })
  return r.count
}
