import { prisma } from '@/lib/db'

/**
 * L'état des imports du membre (écran « Importer mes trades ») : total, par
 * source, derniers trades. Lecture seule, bornée au userId. Une seule lecture
 * pour GET /api/imports-trades et pour la page serveur /imports, qui la passe à
 * l'écran (premier affichage sans appel au montage, 04/12/2026).
 */
export async function lireEtatImports(userId: string) {
  const [total, parSource, recents] = await Promise.all([
    prisma.tradeImport.count({ where: { userId } }),
    prisma.tradeImport.groupBy({ by: ['source'], where: { userId }, _count: { _all: true } }),
    prisma.tradeImport.findMany({
      where: { userId },
      orderBy: { entreLe: 'desc' },
      take: 20,
      select: { symbole: true, direction: true, quantite: true, entreLe: true, pnl: true, devise: true, source: true, fichier: true },
    }),
  ])

  return {
    total,
    parSource: parSource.map(s => ({ source: s.source, n: s._count._all })),
    recents,
  }
}
