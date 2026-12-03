import { NextRequest, NextResponse } from 'next/server'
import { randomUUID } from 'node:crypto'
import { createClient as createAdminClient } from '@supabase/supabase-js'
import { createClient } from '@/lib/supabase/server'
import { lireDataUrlImage, prefixeStockage } from '@/lib/pattern-captures-pur'

// Une capture neuve pour une fiche pattern (03/12/2026) : envoyée dans le
// bucket extension-images sous `${userId}/patterns/<uuid>.<ext>`. Un nom neuf
// à chaque envoi : rien d'existant n'est écrasé. La fiche n'est pas modifiée
// ici, le client ajoute l'URL rendue par PATCH /api/patterns.
export async function POST(req: NextRequest) {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

  let body: { imageDataUrl?: unknown }
  try { body = await req.json() } catch { return NextResponse.json({ error: 'Corps illisible' }, { status: 400 }) }

  const image = lireDataUrlImage(body.imageDataUrl)
  if (!image.ok) return NextResponse.json({ error: image.erreur }, { status: image.statut })

  const chemin = `${user.id}/patterns/${randomUUID()}.${image.ext}`
  const admin = createAdminClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.SUPABASE_SERVICE_ROLE_KEY!)
  const { error } = await admin.storage
    .from('extension-images')
    .upload(chemin, image.octets, { upsert: false, contentType: image.mime })
  if (error) {
    console.error('[patterns/capture]', error)
    return NextResponse.json({ error: 'Envoi de l\'image impossible' }, { status: 500 })
  }

  const url = prefixeStockage(process.env.NEXT_PUBLIC_SUPABASE_URL!, user.id) + chemin.slice(user.id.length + 1)
  return NextResponse.json({ url })
}
