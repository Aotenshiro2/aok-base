import { prisma } from '@/lib/db'
import type { ConceptBrut } from '@/lib/graphe-concepts-pur'

/**
 * La lecture du graphe des concepts (0.2, lot 4). Seulement des identifiants,
 * des noms et des comptes : aucun contenu de note ne quitte la base.
 *
 * ⚠️ Doctrine sécurité du journal : tout est borné au userId de la session, à
 * chaque niveau. Le tag est au membre, ET la note qui le porte aussi : un lien
 * vers la note d'un autre (cas de bord d'un tag de bloc dans une note
 * collective) ne compterait pas dans SON graphe.
 *
 * Les notes supprimées (`deletedAt`) ne comptent pas : un concept présent
 * seulement sur une note à la corbeille n'est plus « ce qui revient ».
 */
export async function lireConceptsDuGraphe(userId: string): Promise<ConceptBrut[]> {
  const tags = await prisma.tag.findMany({
    where: { userId },
    select: {
      id: true,
      name: true,
      category: true,
      notes: {
        where: { note: { userId, deletedAt: null } },
        select: { noteId: true },
      },
      messages: {
        where: { message: { note: { userId, deletedAt: null } } },
        select: { message: { select: { noteId: true } } },
      },
    },
  })
  return tags.map(t => ({
    id: t.id,
    name: t.name,
    category: t.category ?? null,
    noteIds: [...new Set([...t.notes.map(n => n.noteId), ...t.messages.map(m => m.message.noteId)])],
    blockCount: t.messages.length,
  }))
}
