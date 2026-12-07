import { NextRequest, NextResponse } from 'next/server'
import { getUserId } from '@/lib/api-auth'
import { enregistrerReponse, preparerSession } from '@/lib/quiz-serveur'
import { TYPES_QUESTION, lireFiltre, type TypeQuestion } from '@/lib/quiz-pur'

// Le quiz du jour (lot 6, 07/12/2026 ; lot B : cartes de notes de cours).
//   GET  /api/quiz[?filtre=captures|cours] → la session du jour (10 cartes au plus) et le profil.
//   POST /api/quiz { messageId, type, su } → retient une réponse.
// Aucune Note créée : rien à exclure du pull du Carnet ni du calendrier.

export const dynamic = 'force-dynamic'

export async function GET(req: NextRequest) {
  const userId = await getUserId(req)
  if (!userId) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  return NextResponse.json(await preparerSession(userId, new Date(), lireFiltre(req.nextUrl.searchParams.get('filtre'))))
}

export async function POST(req: NextRequest) {
  const userId = await getUserId(req)
  if (!userId) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  const corps = (await req.json().catch(() => null)) as { messageId?: unknown; type?: unknown; su?: unknown } | null
  const messageId = typeof corps?.messageId === 'string' ? corps.messageId.slice(0, 100) : ''
  const type = corps?.type as TypeQuestion
  if (!messageId || !TYPES_QUESTION.includes(type) || typeof corps?.su !== 'boolean') {
    return NextResponse.json({ error: 'Réponse incomplète' }, { status: 400 })
  }
  const r = await enregistrerReponse(userId, messageId, type, corps.su)
  if (!r) return NextResponse.json({ error: 'Carte introuvable' }, { status: 404 })
  return NextResponse.json(r)
}
