import { NextRequest, NextResponse } from 'next/server'
import { prisma } from '@/lib/db'
import { createClient } from '@/lib/supabase/server'
import { parseBlockContent } from '@/lib/utils'
import { aChercherDansLesNotes, capturesRefusees, normaliserCaptures, prefixeStockage } from '@/lib/pattern-captures-pur'

const FIELDS = ['name', 'area', 'trigger', 'thoughts', 'emotions', 'behaviors', 'actions', 'decisionShift', 'perceptionShift', 'mistake', 'correction'] as const

async function uid() {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  return user?.id ?? null
}

/** Celles des URLs demandées qui sont des captures de ses propres notes (non supprimées). */
async function capturesDeSesNotes(userId: string, urls: string[]): Promise<Set<string>> {
  const trouvees = new Set<string>()
  if (urls.length === 0) return trouvees
  const blocs = await prisma.message.findMany({
    where: { note: { userId, deletedAt: null }, OR: urls.map(u => ({ content: { contains: u } })) },
    select: { content: true, type: true },
    take: 200,
  })
  const voulues = new Set(urls)
  for (const b of blocs) {
    const { imgSrc } = parseBlockContent(b.content, b.type)
    if (imgSrc && voulues.has(imgSrc)) trouvees.add(imgSrc)
  }
  return trouvees
}

export async function GET() {
  const userId = await uid()
  if (!userId) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  const patterns = await prisma.pattern.findMany({ where: { userId }, orderBy: { updatedAt: 'desc' } })
  return NextResponse.json(patterns)
}

export async function POST() {
  const userId = await uid()
  if (!userId) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  const pattern = await prisma.pattern.create({ data: { userId } })
  return NextResponse.json(pattern, { status: 201 })
}

export async function PATCH(req: NextRequest) {
  const userId = await uid()
  if (!userId) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  const body = await req.json()
  if (typeof body.id !== 'string') return NextResponse.json({ error: 'id requis' }, { status: 400 })
  const existing = await prisma.pattern.findFirst({ where: { id: body.id, userId } })
  if (!existing) return NextResponse.json({ error: 'Not found' }, { status: 404 })

  const data: Record<string, string | null | string[]> = {}
  for (const f of FIELDS) {
    if (body[f] !== undefined) data[f] = typeof body[f] === 'string' ? body[f] : null
  }

  // Captures : forme vérifiée par le module pur, puis appartenance au membre
  // (son stockage, ses notes, ou déjà sur la fiche). Une URL hors règle = 400.
  if (body.captures !== undefined) {
    const lue = normaliserCaptures(body.captures)
    if (!lue.ok) return NextResponse.json({ error: lue.erreur }, { status: 400 })
    const prefixe = prefixeStockage(process.env.NEXT_PUBLIC_SUPABASE_URL!, userId)
    const dejaSurLaFiche = new Set(existing.captures ?? [])
    const capturesNotes = await capturesDeSesNotes(userId, aChercherDansLesNotes(lue.captures, prefixe, dejaSurLaFiche))
    const refusees = capturesRefusees(lue.captures, { prefixe, capturesNotes, dejaSurLaFiche })
    if (refusees.length > 0) return NextResponse.json({ error: 'Capture introuvable dans tes notes ou tes envois', refusees }, { status: 400 })
    data.captures = lue.captures
  }

  const pattern = await prisma.pattern.update({ where: { id: body.id }, data })
  return NextResponse.json(pattern)
}

export async function DELETE(req: NextRequest) {
  const userId = await uid()
  if (!userId) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  const { searchParams } = new URL(req.url)
  const id = searchParams.get('id')
  if (!id) return NextResponse.json({ error: 'id requis' }, { status: 400 })
  await prisma.pattern.deleteMany({ where: { id, userId } })
  return NextResponse.json({ ok: true })
}
