// Glossaire (01/12/2026) : l'équipe valide, corrige ou écarte les termes.
// { ids, statut } pose un statut en lot ; { id, corriger: { terme, definition,
// explication, synonymes } } corrige un terme.
import { NextRequest, NextResponse } from 'next/server'
import { getUserId } from '@/lib/api-auth'
import { estEquipe } from '@/lib/cours-liens'
import { corrigerTerme, poserStatutTermes, type Correction } from '@/lib/glossaire'
import { STATUTS_TERME, texteTerme } from '@/lib/glossaire-pur'

export async function POST(req: NextRequest) {
  const userId = await getUserId(req)
  if (!userId) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  if (!(await estEquipe(userId))) return NextResponse.json({ error: 'Réservé à l équipe' }, { status: 403 })
  const body = await req.json().catch(() => null) as Record<string, unknown> | null
  if (!body) return NextResponse.json({ error: 'Requête vide' }, { status: 400 })
  try {
    if (body.corriger && typeof body.id === 'string') {
      const c = body.corriger as Record<string, unknown>
      const correction: Correction = {}
      const terme = texteTerme(c.terme, 120)
      const definition = texteTerme(c.definition, 600)
      if (terme) correction.terme = terme
      if (definition) correction.definition = definition
      if ('explication' in c) correction.explication = texteTerme(c.explication, 3000)
      if (Array.isArray(c.synonymes)) {
        correction.synonymes = [...new Set(c.synonymes.map(s => texteTerme(s, 80)).filter((s): s is string => !!s))].slice(0, 20)
      }
      const ok = await corrigerTerme(body.id, correction, userId)
      return ok ? NextResponse.json({ ok: true }) : NextResponse.json({ error: 'Ce nom existe déjà dans le glossaire' }, { status: 409 })
    }
    const ids = Array.isArray(body.ids) ? body.ids.filter((x): x is string => typeof x === 'string').slice(0, 500) : []
    const statut = STATUTS_TERME.find(s => s === body.statut)
    if (!ids.length || !statut) return NextResponse.json({ error: 'ids et statut requis' }, { status: 400 })
    const n = await poserStatutTermes(ids, statut, userId)
    return NextResponse.json({ ok: true, n })
  } catch {
    return NextResponse.json({ error: 'Écriture impossible' }, { status: 500 })
  }
}
