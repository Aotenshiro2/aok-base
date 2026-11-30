// Rapprochement d'une note de cours avec sa leçon de l'Académie (30/11/2026).
// La page de leçon n'expose pas l'uuid : on le retrouve par les deux slugs de
// l'URL (contrainte unique (module_id, slug) sur academie_lecons). Lecture
// seule. Échec silencieux : la note garde son cours sans leconId.
import { prisma } from '@/lib/db'
import { slugsAcademie, type CoursNote } from '@/lib/cours-pur'

export async function avecLeconAcademie(cours: CoursNote | null): Promise<CoursNote | null> {
  if (!cours || cours.leconId) return cours
  const slugs = slugsAcademie(cours.url)
  if (!slugs) return cours
  try {
    const rows = await prisma.$queryRaw<{ id: string }[]>`
      select l.id::text as id
      from public.academie_lecons l
      join public.academie_modules m on m.id = l.module_id
      where m.slug = ${slugs.module} and l.slug = ${slugs.lecon}
      limit 1`
    return rows[0] ? { ...cours, plateforme: 'academie', leconId: rows[0].id } : cours
  } catch {
    return cours
  }
}
