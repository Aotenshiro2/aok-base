import { NextRequest, NextResponse } from 'next/server'
import { prisma } from '@/lib/db'
import { getUserId } from '@/lib/api-auth'
import { separerNouveaux } from '@/lib/imports-trades'
import { clesDejaConnues, confirmerImport } from '@/lib/trades-serveur'
import { debutDuJour, lireEvenements, SOURCES_AOKA } from '@/lib/aoka-pur'

/**
 * Aoka, l'app de bureau (étape 1, 29/11/2026) : lecture seule de MT5 et
 * NinjaTrader 8 sur la machine du membre.
 *
 * POST /api/aoka/evenements — un lot d'événements au format commun du
 * coupe-circuit (voir src/lib/aoka-pur.ts).
 * Auth : `Authorization: Bearer <jwt Supabase>`, comme le Carnet (getUserId).
 * Body : { appareil?: string, evenements: Evenement[] } (500 au plus).
 * - trade_clos : écrit dans TradeImport (source aoka-mt5 | aoka-ninjatrader,
 *   idExterne = clé du compte + numéro du deal ou de l'exécution). Le
 *   dédoublonnage (userId, source, idExterne) fait qu'un renvoi n'ajoute rien.
 *   Les trades neufs sont regroupés en positions et rapprochés du Carnet
 *   comme l'import (confirmerImport), sans compte Pilotage.
 * - les autres types (position_vue, solde...) sont vérifiés et comptés, rien
 *   n'est gardé à l'étape 1 : Aoka les affiche sur la machine.
 * Réponse : { recus, importes, dejaConnus, autres, refus }.
 *
 * GET /api/aoka/evenements?decalage=+01:00 — ce qu'Aoka a écrit aujourd'hui
 * (jour du membre) : trades de source aoka-*, du plus récent au plus ancien.
 */
export async function POST(req: NextRequest) {
  try {
    const userId = await getUserId(req)
    if (!userId) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

    const brut = await req.text()
    if (brut.length > 1_000_000) return NextResponse.json({ error: 'Envoi trop gros (1 Mo max).' }, { status: 413 })
    let corps: unknown
    try { corps = JSON.parse(brut) } catch { return NextResponse.json({ error: 'JSON illisible.' }, { status: 400 }) }

    const lu = lireEvenements(corps)
    if ('erreur' in lu) return NextResponse.json({ error: lu.erreur }, { status: 400 })
    const { trades, autres, refus } = lu

    let importes = 0
    let dejaConnus = 0
    if (trades.length > 0) {
      // Clé seule (pas d'empreinte) : la ligne Aoka porte un vrai numéro de deal.
      const connus = await clesDejaConnues(userId, null, trades, { empreinte: false })
      const nouveaux = separerNouveaux(trades, connus)
      dejaConnus = trades.length - nouveaux.length
      if (nouveaux.length > 0) {
        const appareil = typeof (corps as { appareil?: unknown }).appareil === 'string'
          ? ((corps as { appareil: string }).appareil).replace(/[^A-Za-z0-9-]/g, '').slice(0, 40)
          : ''
        importes = (await confirmerImport(userId, null, nouveaux, `aoka${appareil ? `:${appareil}` : ''}`)).importes
      }
    }

    return NextResponse.json({ recus: trades.length, importes, dejaConnus, autres, refus })
  } catch (err) {
    console.error('[API /aoka/evenements POST]', err)
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 })
  }
}

export async function GET(req: NextRequest) {
  const userId = await getUserId(req)
  if (!userId) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  const decalage = req.nextUrl.searchParams.get('decalage') ?? '+00:00'
  const depuis = debutDuJour(new Date(), decalage)
  const trades = await prisma.tradeImport.findMany({
    where: { userId, source: { in: [...SOURCES_AOKA] }, createdAt: { gte: depuis } },
    orderBy: { sortiLe: 'desc' },
    take: 200,
    select: {
      idExterne: true, source: true, compte: true, symbole: true, direction: true, quantite: true,
      prixEntree: true, prixSortie: true, entreLe: true, sortiLe: true, pnl: true, devise: true,
      frais: true, stopPrix: true, positionId: true, createdAt: true,
    },
  })
  return NextResponse.json({ depuis: depuis.toISOString(), trades })
}
