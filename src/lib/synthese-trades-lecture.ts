import { prisma } from '@/lib/db'
import { vuePositions } from '@/lib/positions'
import { executionsDuMembre } from '@/lib/trades-serveur'
import { segmentsLus } from '@/lib/carnet-sur-positions'
import { synthetiser } from '@/lib/synthese-trades-pur'
import { IMAGE_TYPES } from '@/lib/utils'
import { capturesAvecCaptureRef, liensCaptureRef } from '@/lib/captures-par-trade-pur'
import { instantDepuisHeureLocale } from '@/lib/fuseau'

/**
 * La synthèse des trades du membre sur une période (bornes en ms, null = sans
 * borne), en LECTURE seule, chaque lecture bornée au userId. Une seule lecture
 * pour GET /api/trades/synthese et pour la page serveur /journal, qui passe
 * celle de « Ce mois » à l'écran Mes trades (premier affichage sans appel au
 * montage, 04/12/2026).
 */
export async function lireSyntheseTrades(userId: string, periode: { depuis: number | null; jusqu: number | null }) {
  const { depuis, jusqu } = periode
  const [executions, notes] = await Promise.all([
    executionsDuMembre(userId),
    prisma.note.findMany({ where: { userId, deletedAt: null }, select: { id: true, title: true, trades: true, warmups: true } }),
  ])
  // Les jugements et les captures des seuls trades de la période.
  const refs = [...segmentsLus(notes).values()]
    .filter(s => (depuis === null || s.startedAt >= depuis) && (jusqu === null || s.startedAt < jusqu))
    .map(s => s.segmentRef)
  // Carnet 1.13.5 : chaque trade lu sur une image porte sa capture (captureRef).
  const refsPeriode = new Set(refs)
  const liens = liensCaptureRef(notes).filter(l => refsPeriode.has(l.tradeId))
  const [jugements, messages, blocs] = refs.length === 0 ? [[], [], []] : await Promise.all([
    prisma.annotation.findMany({
      where: { userId, tradeRef: { in: refs } },
      orderBy: { createdAt: 'asc' },
      select: { tradeRef: true, grade: true, causeCategory: true, phrase: true, createdAt: true },
    }),
    prisma.message.findMany({
      where: { tradeRef: { in: refs }, type: { in: [...IMAGE_TYPES] }, note: { userId, deletedAt: null } },
      orderBy: [{ noteId: 'asc' }, { order: 'asc' }],
      select: { id: true, tradeRef: true, content: true },
    }),
    liens.length === 0 ? Promise.resolve([]) : prisma.message.findMany({
      where: {
        noteId: { in: [...new Set(liens.map(l => l.noteId))] },
        extensionMessageId: { in: [...new Set(liens.map(l => l.captureRef))] },
        type: { in: [...IMAGE_TYPES] },
        note: { userId, deletedAt: null },
      },
      orderBy: [{ noteId: 'asc' }, { order: 'asc' }],
      select: { id: true, noteId: true, extensionMessageId: true, content: true },
    }),
  ])
  return synthetiser({
    notes,
    positions: vuePositions(executions),
    jugements,
    captures: capturesAvecCaptureRef(
      messages.map(m => ({ messageId: m.id, tradeRef: m.tradeRef, contenu: m.content })),
      liens,
      blocs,
    ),
    periode,
    executions,
  })
}

/**
 * Le début de « Ce mois » tel que le calcule un navigateur réglé sur Paris
 * (debutPeriode de mes-trades-pur : le 1er du mois à minuit, heure locale). Le
 * serveur ne connaît pas le fuseau du navigateur : il lit d'avance la période
 * de Paris, et l'écran ne garde cette lecture que si son propre début de mois
 * tombe au même instant (sinon il recharge par l'API, comme avant).
 */
export function debutDuMoisParis(maintenant: Date): Date {
  const p: Record<string, string> = {}
  for (const x of new Intl.DateTimeFormat('en-US', { timeZone: 'Europe/Paris', year: 'numeric', month: '2-digit' }).formatToParts(maintenant)) p[x.type] = x.value
  return instantDepuisHeureLocale(new Date(Date.UTC(+p.year, +p.month - 1, 1)), 'Europe/Paris')
}
