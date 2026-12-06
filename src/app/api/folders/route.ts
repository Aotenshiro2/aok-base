import { NextRequest, NextResponse } from 'next/server'
import { prisma } from '@/lib/db'
import { getUserId } from '@/lib/api-auth'
import { dossiersFormation } from '@/lib/cours-libre-serveur'

/** GET /api/folders — dossiers de l'utilisateur (restaurés par le pull extension).
 *  Un dossier qui porte une formation libre (CoursLibre non retiré) a
 *  `formation: true` (calculé, pas de colonne ; 06/12/2026). */
export async function GET(req: NextRequest) {
  const userId = await getUserId(req)
  if (!userId) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

  const [folders, formations] = await Promise.all([
    prisma.folder.findMany({
      where: { userId },
      orderBy: { createdAt: 'asc' },
    }),
    dossiersFormation(userId),
  ])

  return NextResponse.json(folders.map(f => formations.has(f.id) ? { ...f, formation: true } : f))
}
