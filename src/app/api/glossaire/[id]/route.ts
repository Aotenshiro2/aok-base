// Glossaire (01/12/2026) : au clic sur un terme, ses pages du PDF et ses leçons,
// filtrées par l'accès du membre à leur formation.
import { NextResponse } from 'next/server'
import { createClient } from '@/lib/supabase/server'
import { detailTerme } from '@/lib/glossaire'

export async function GET(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  const { id } = await params
  if (!/^[0-9a-f-]{36}$/i.test(id)) return NextResponse.json({ error: 'Terme inconnu' }, { status: 404 })
  try {
    const detail = await detailTerme(id, user.id, user.email ?? null)
    if (!detail) return NextResponse.json({ error: 'Terme inconnu' }, { status: 404 })
    return NextResponse.json(detail)
  } catch {
    return NextResponse.json({ error: 'Lecture impossible' }, { status: 500 })
  }
}
