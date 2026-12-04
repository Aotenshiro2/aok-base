// Base des cours, étapes 2 et 3 (30/11/2026) : les liens concept -> leçon
// (table ConceptLecon). Pré-remplis par la recherche en 'propose', validés ou
// écartés par l'équipe (profiles.role = 'admin'). Un membre ne voit que les
// liens 'valide', de leçons et formations publiées, APRÈS ses propres notes.
// Formations entières (table ConceptFormation, 30/11/2026, demande de Brice :
// « une personne devrait pouvoir trouver le module journaling ») : montrées
// AVANT les leçons ; une leçon d'une formation déjà proposée en entier n'est
// pas répétée ligne par ligne.
import { prisma } from '@/lib/db'
import { roleAcademie } from '@/lib/academie/droits'
import { porteDuMembre, urlLecon } from '@/lib/cours-pur'
import { porteDuMembreServeur } from '@/lib/cours-catalogue'
import { fusionnerConcepts, type ConceptAValider, type ConceptBrut } from '@/lib/cours-liens-tri'

export async function estEquipe(userId: string): Promise<boolean> {
  try { return (await roleAcademie(userId)) === 'admin' } catch { return false }
}

export type LeconDuConcept = {
  id: string; titre: string; formation: string; url: string; tesNotes: number
  /** 'formation' : toute une formation (lien vers /cours, dans le Journal) ; 'lecon' : une leçon (sur le site). */
  genre: 'formation' | 'lecon'
}

/** Formations entières puis leçons validées qui enseignent ce concept, avec le
 *  nombre de notes de cours du membre. Liste vide si rien n'est validé ou si la
 *  base flanche. */
export async function leconsDuConcept(userId: string, nomConcept: string): Promise<LeconDuConcept[]> {
  const nom = nomConcept.trim().toLowerCase()
  try {
    const formations = await prisma.$queryRaw<{ id: string; titre: string; slug: string; lecons: bigint }[]>`
      select m.id::text as id, m.titre, m.slug,
             (select count(*) from public.academie_lecons l where l.module_id = m.id and l.statut = 'publie') as lecons
      from public."ConceptFormation" cf
      join public.academie_modules m on m.id = cf."moduleId" and m.statut = 'publie'
      where cf."nomNormalise" = ${nom} and cf."statut" = 'valide'
      order by m.ordre nulls last, m.titre
      limit 6`
    const modIds = formations.map(f => f.id)
    const rows = await prisma.$queryRaw<{ id: string; titre: string; formation: string; module_slug: string; lecon_slug: string }[]>`
      select l.id::text as id, l.titre, m.titre as formation, m.slug as module_slug, l.slug as lecon_slug
      from public."ConceptLecon" cl
      join public.academie_lecons l on l.id = cl."leconId" and l.statut = 'publie'
      join public.academie_modules m on m.id = l.module_id and m.statut = 'publie'
      where cl."nomNormalise" = ${nom} and cl."statut" = 'valide' and m.id::text <> all(${modIds}::text[])
      order by (cl.trouve = 'titre') desc nulls last, cl.score desc nulls last, l.titre
      limit 20`
    if (formations.length === 0 && rows.length === 0) return []
    const ids = rows.map(r => r.id)
    const [porte, notes, notesFormation] = await Promise.all([
      porteDuMembreServeur(userId),
      prisma.$queryRaw<{ lecon: string; n: bigint }[]>`
        select n.cours->>'leconId' as lecon, count(*) as n
        from public."Note" n
        where n."userId" = ${userId} and n."deletedAt" is null and n.cours->>'leconId' = any(${ids})
        group by 1`,
      prisma.$queryRaw<{ module: string; n: bigint }[]>`
        select l.module_id::text as module, count(*) as n
        from public."Note" n
        join public.academie_lecons l on l.id::text = n.cours->>'leconId'
        where n."userId" = ${userId} and n."deletedAt" is null and l.module_id::text = any(${modIds}::text[])
        group by 1`,
    ])
    const parLecon = new Map(notes.map(x => [x.lecon, Number(x.n)]))
    const parModule = new Map(notesFormation.map(x => [x.module, Number(x.n)]))
    return [
      ...formations.map(f => ({
        id: f.id, titre: f.titre, genre: 'formation' as const,
        formation: `Formation entière · ${Number(f.lecons)} leçon${Number(f.lecons) > 1 ? 's' : ''}`,
        url: `/cours#f-${f.slug}`,
        tesNotes: parModule.get(f.id) ?? 0,
      })),
      ...rows.map(r => ({
        id: r.id, titre: r.titre, formation: r.formation, genre: 'lecon' as const,
        url: urlLecon(porte, r.module_slug, r.lecon_slug),
        tesNotes: parLecon.get(r.id) ?? 0,
      })),
    ]
  } catch {
    return []
  }
}

export type { LienAValider, ConceptAValider } from '@/lib/cours-liens-tri'

/** Pour l'écran de l'équipe : les concepts qui ont au moins un lien, les plus
 *  employés par les membres d'abord. Une carte par terme du glossaire validé et
 *  par paire singulier / pluriel (04/12/2026, cours-liens-tri.ts). */
export async function liensAValider(): Promise<ConceptAValider[]> {
  const [rows, formations, membres, termes] = await Promise.all([
    prisma.$queryRaw<{ id: string; nom: string; lecon_id: string; titre: string; formation: string; module_slug: string; lecon_slug: string; trouve: string | null; score: number | null; statut: string }[]>`
      select cl.id, cl."nomNormalise" as nom, l.id::text as lecon_id, l.titre, m.titre as formation,
             m.slug as module_slug, l.slug as lecon_slug, cl.trouve, cl.score, cl.statut
      from public."ConceptLecon" cl
      join public.academie_lecons l on l.id = cl."leconId"
      join public.academie_modules m on m.id = l.module_id
      order by cl."nomNormalise", (cl.trouve = 'titre') desc nulls last, cl.score desc nulls last`,
    prisma.$queryRaw<{ id: string; nom: string; module_id: string; titre: string; slug: string; part: number | null; statut: string; lecons: bigint }[]>`
      select cf.id, cf."nomNormalise" as nom, m.id::text as module_id, m.titre, m.slug, cf.part, cf.statut,
             (select count(*) from public.academie_lecons l where l.module_id = m.id and l.statut = 'publie') as lecons
      from public."ConceptFormation" cf
      join public.academie_modules m on m.id = cf."moduleId"
      order by cf."nomNormalise", cf.part desc nulls last`,
    prisma.$queryRaw<{ nom: string; n: bigint }[]>`
      select lower(btrim(name)) as nom, count(distinct "userId") as n from public."Tag" group by 1`,
    // Sans glossaire lisible, l'écran marche encore : une carte par nom, aucun mot coché d'office hors liste.
    prisma.glossaireTerme.findMany({ where: { statut: 'valide' }, select: { id: true, terme: true, synonymes: true, anglais: true } }).catch(() => []),
  ])
  const nbMembres = new Map(membres.map(m => [m.nom, Number(m.n)]))
  const porte = porteDuMembre([])
  const parNom = new Map<string, ConceptBrut>()
  const concept = (nom: string) => {
    let c = parNom.get(nom)
    if (!c) { c = { nom, membres: nbMembres.get(nom) ?? 0, liens: [] }; parNom.set(nom, c) }
    return c
  }
  // Les formations entières d'abord, puis les leçons (ordre voulu par Brice, 30/11).
  for (const f of formations) {
    const n = Number(f.lecons)
    concept(f.nom).liens.push({ id: f.id, leconId: f.module_id, titre: f.titre, formation: `${n} leçon${n > 1 ? 's' : ''}`, url: `/cours#f-${f.slug}`, trouve: 'titre', score: f.part, statut: f.statut, genre: 'formation' })
  }
  for (const r of rows) {
    concept(r.nom).liens.push({ id: r.id, leconId: r.lecon_id, titre: r.titre, formation: r.formation, url: urlLecon(porte, r.module_slug, r.lecon_slug), trouve: r.trouve, score: r.score, statut: r.statut, genre: 'lecon' })
  }
  return fusionnerConcepts([...parNom.values()], termes)
}

/** Pose un statut sur des liens, leçons ou formations entières (équipe
 *  seulement, vérifié par l'appelant). Les ids sont des uuid : un id ne vit
 *  que dans une des deux tables. */
export async function poserStatut(ids: string[], statut: 'valide' | 'rejete' | 'propose', userId: string): Promise<number> {
  const data = { statut, validePar: statut === 'propose' ? null : userId, valideLe: statut === 'propose' ? null : new Date() }
  const [a, b] = await Promise.all([
    prisma.conceptLecon.updateMany({ where: { id: { in: ids } }, data }),
    prisma.conceptFormation.updateMany({ where: { id: { in: ids } }, data }),
  ])
  return a.count + b.count
}
