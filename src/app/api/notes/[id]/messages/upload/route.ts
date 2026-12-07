import { NextRequest, NextResponse } from 'next/server'
import { createClient } from '@/lib/supabase/server'
import { createClient as createBrowserClient } from '@supabase/supabase-js'
import { randomUUID } from 'crypto'
import { lireDataUrlImage, nomFichierSur } from '@/lib/pattern-captures-pur'

async function getUserId(req: NextRequest): Promise<string | null> {
  const authHeader = req.headers.get('authorization')
  if (authHeader?.startsWith('Bearer ')) {
    const supabase = createBrowserClient(
      process.env.NEXT_PUBLIC_SUPABASE_URL!,
      process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!
    )
    const { data: { user } } = await supabase.auth.getUser(authHeader.slice(7))
    return user?.id ?? null
  }
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  return user?.id ?? null
}

export async function POST(req: NextRequest) {
  const userId = await getUserId(req)
  if (!userId) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

  const body = await req.json().catch(() => null)
  const { imageDataUrl, path: imagePath } = body ?? {}

  if (typeof imageDataUrl !== 'string' || !imageDataUrl.startsWith('data:')) {
    return NextResponse.json({ error: 'Invalid payload' }, { status: 400 })
  }

  // Audit 07/12 (P12) : png, jpeg, webp ou gif seulement, type lu dans les
  // octets (pas dans l'en-tête envoyé), 8 Mo au plus.
  const image = lireDataUrlImage(imageDataUrl)
  if (!image.ok) return NextResponse.json({ error: image.erreur }, { status: image.statut })
  const { octets: bytes, mime } = image

  const filename = nomFichierSur(imagePath, image.ext, randomUUID())
  const securePath = `${userId}/images/${filename}`

  const supabaseAdmin = createBrowserClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.SUPABASE_SERVICE_ROLE_KEY!
  )

  const { error } = await supabaseAdmin.storage
    .from('extension-images')
    .upload(securePath, bytes, { upsert: true, contentType: mime })

  if (error) {
    console.error('[messages/upload]', error)
    return NextResponse.json({ error: error.message }, { status: 500 })
  }

  const url = `${process.env.NEXT_PUBLIC_SUPABASE_URL}/storage/v1/object/public/extension-images/${securePath}`
  return NextResponse.json({ url })
}
