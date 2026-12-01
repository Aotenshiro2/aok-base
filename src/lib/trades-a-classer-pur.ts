// « Classer mes trades » (demande de Brice relayée par le Carnet, 01/12/2026) :
// « dans la relecture de la note classer tous mes trades [...] un écran ou un
// sous-écran qui met devant les yeux de l'élève tous les trades qu'il n'a pas
// classés avec le screenshot [...] le plus simple possible d'usage ». Le Carnet
// 1.13.1 retire son bouton « Noter les trades » : la note A, B ou C se pose ici.
//
// Un trade « à classer » : un trade d'une note non supprimée sans aucune
// Annotation de même tradeRef. Ses captures : les blocs image de la note
// rattachés au trade (Message.tradeRef). Module PUR : scripts/verifier-trades-a-classer.mjs.
import { urlDeCapture } from './synthese-trades-pur'

/** De A+ à C−, comme le Carnet (le D reste accepté par /api/annotations, pas proposé ici). */
export const GRADES_CLASSEMENT = ['A+', 'A', 'A-', 'B+', 'B', 'B-', 'C+', 'C', 'C-'] as const

export interface TradeAClasser {
  noteId: string
  noteTitle: string
  /** Le numéro du trade dans sa note, comme la lecture le montre (ordre de startedAt). */
  ordre: number
  tradeId: string
  instant: number
  sens: 'achat' | 'vente' | null
  instrument: string | null
  entree: number | null
  stop: number | null
  tp: number | null
  outcome: string | null
  captures: string[]
}

const fini = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v)

export function tradesAClasser(entree: {
  notes: { id: string; title: string; trades: unknown }[]
  dejaClasses: Iterable<string>
  captures: { tradeRef: string | null; contenu: string }[]
}): TradeAClasser[] {
  const classes = new Set(entree.dejaClasses)
  const images = new Map<string, string[]>()
  for (const c of entree.captures) {
    const url = c.tradeRef ? urlDeCapture(c.contenu) : null
    if (!url || !c.tradeRef) continue
    const l = images.get(c.tradeRef) ?? []
    if (!l.includes(url)) l.push(url)
    images.set(c.tradeRef, l)
  }
  const sortie: TradeAClasser[] = []
  for (const n of entree.notes) {
    if (!Array.isArray(n.trades)) continue
    const trades = (n.trades as Record<string, unknown>[])
      .filter(t => t && typeof t.id === 'string' && t.id && fini(t.startedAt))
      .sort((a, b) => (a.startedAt as number) - (b.startedAt as number))
    trades.forEach((t, i) => {
      const id = t.id as string
      if (classes.has(id)) return
      const prix = t.prix && typeof t.prix === 'object' ? (t.prix as Record<string, unknown>) : {}
      sortie.push({
        noteId: n.id,
        noteTitle: n.title,
        ordre: i + 1,
        tradeId: id,
        instant: fini(t.dateEntree) ? t.dateEntree : (t.startedAt as number),
        sens: prix.sens === 'achat' || prix.sens === 'vente' ? prix.sens : null,
        instrument: typeof t.instrument === 'string' && t.instrument.trim() ? t.instrument.trim() : null,
        entree: fini(prix.entree) ? prix.entree : null,
        stop: fini(prix.stop) ? prix.stop : null,
        tp: fini(prix.tp) ? prix.tp : null,
        outcome: typeof t.outcome === 'string' ? t.outcome : null,
        captures: images.get(id) ?? [],
      })
    })
  }
  // Les plus récents d'abord : ce qu'on vient de trader se classe tant que c'est frais.
  return sortie.sort((a, b) => b.instant - a.instant || a.ordre - b.ordre)
}
