import { NextRequest, NextResponse } from 'next/server'
import { getUserId } from '@/lib/api-auth'
import { prisma } from '@/lib/db'
import { doublonsDeLaNote } from '@/lib/doublons-captures-pur'

/**
 * GET /api/carnet/doublons?noteId= : pour les trades lus sur des captures de
 * cette note (Carnet 1.13.0), les autres trades du membre qui sont sans doute
 * le même. Lecture seule : rien n'est rassemblé, l'écran propose. Borné au
 * membre connecté. { doublons: { [tradeId]: { noteId, noteTitle, ordre, tradeId }[] } }
 */
export async function GET(req: NextRequest) {
  const userId = await getUserId(req)
  if (!userId) return NextResponse.json({ error: 'Non connecté.' }, { status: 401 })
  const noteId = req.nextUrl.searchParams.get('noteId')
  if (!noteId) return NextResponse.json({ error: 'noteId manquant.' }, { status: 400 })
  const notes = await prisma.note.findMany({ where: { userId, deletedAt: null }, select: { id: true, title: true, trades: true } })
  if (!notes.some(n => n.id === noteId)) return NextResponse.json({ doublons: {} })
  return NextResponse.json({ doublons: doublonsDeLaNote(noteId, notes) })
}
