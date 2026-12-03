// Liste du soir (choix de Brice, page d'options du 03/12/2026, « trades-abc ») :
// au rituel, après la séance, TOUS les trades du jour sans note sur une seule
// liste, ceux du Carnet ET ceux du broker (TradeImport), notés A, B ou C d'un
// clic puis d'une phrase (la phrase reste obligatoire : /api/annotations).
//
// Un trade du Carnet garde son tradeRef (Note.trades[].id) ; une position du
// broker liée à un trade du Carnet n'apparaît pas deux fois, elle prête son
// résultat à la ligne du Carnet ; une position SANS trade du Carnet se note
// sous tradeRef « position:<positionId> », sans note (noteId null).
// Module PUR : scripts/verifier-liste-du-soir.mjs.
import type { TradeAClasser } from './trades-a-classer-pur'

export const PREFIXE_POSITION = 'position:'
export const LETTRES_DU_SOIR = ['A', 'B', 'C'] as const

export interface PositionDuSoir {
  positionId: string
  symbole: string
  direction: string | null
  entreLe: string
  pnl: number
  devise: string
  segmentRef: string | null
}

export interface LigneDuSoir {
  cle: string
  origine: 'carnet' | 'broker'
  tradeRef: string
  noteId: string | null
  titre: string
  detail: string
  instant: number
  /** Le résultat du broker quand il est connu (position importée), sinon null. */
  pnl: number | null
  devise: string | null
  capture: string | null
}

const sensLu = (s: string | null) =>
  s === 'achat' || s === 'long' ? 'Achat' : s === 'vente' || s === 'short' ? 'Vente' : null

export const refDePosition = (positionId: string) => PREFIXE_POSITION + positionId

/** Les bornes [début, fin[ du jour local qui contient `instant`, en ms. */
export function jourLocal(instant: number): { depuis: number; jusqu: number } {
  const d = new Date(instant)
  const depuis = new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime()
  const jusqu = new Date(d.getFullYear(), d.getMonth(), d.getDate() + 1).getTime()
  return { depuis, jusqu }
}

export function listeDuSoir(entree: {
  carnet: TradeAClasser[]
  positions: PositionDuSoir[]
  dejaClasses: Iterable<string>
  depuis: number
  jusqu: number
}): LigneDuSoir[] {
  const classes = new Set(entree.dejaClasses)
  const dansLeJour = (t: number) => t >= entree.depuis && t < entree.jusqu
  // Le résultat broker de chaque trade du Carnet lié (copies sur plusieurs comptes : additionnées par monnaie, la première gardée).
  const liees = new Map<string, PositionDuSoir>()
  for (const p of entree.positions) {
    if (!p.segmentRef) continue
    const deja = liees.get(p.segmentRef)
    if (!deja) liees.set(p.segmentRef, { ...p })
    else if (deja.devise === p.devise) deja.pnl += p.pnl
  }
  const lignes: LigneDuSoir[] = []
  for (const t of entree.carnet) {
    if (!dansLeJour(t.instant) || classes.has(t.tradeId)) continue
    const p = liees.get(t.tradeId)
    lignes.push({
      cle: `carnet-${t.tradeId}`,
      origine: 'carnet',
      tradeRef: t.tradeId,
      noteId: t.noteId,
      titre: `Trade ${t.ordre} de « ${t.noteTitle?.trim() || 'Note sans titre'} »`,
      detail: [sensLu(t.sens), t.instrument ?? p?.symbole ?? null].filter(Boolean).join(' · '),
      instant: t.instant,
      pnl: p ? p.pnl : null,
      devise: p ? p.devise : null,
      capture: t.captures[0] ?? null,
    })
  }
  for (const p of entree.positions) {
    if (p.segmentRef) continue
    const instant = Date.parse(p.entreLe)
    const ref = refDePosition(p.positionId)
    if (!Number.isFinite(instant) || !dansLeJour(instant) || classes.has(ref)) continue
    lignes.push({
      cle: `broker-${p.positionId}`,
      origine: 'broker',
      tradeRef: ref,
      noteId: null,
      titre: `${p.symbole} (broker)`,
      detail: [sensLu(p.direction), 'pas dans le Carnet'].filter(Boolean).join(' · '),
      instant,
      pnl: p.pnl,
      devise: p.devise,
      capture: null,
    })
  }
  // Dans l'ordre de la séance : on refait sa journée du premier au dernier trade.
  return lignes.sort((a, b) => a.instant - b.instant || (a.cle < b.cle ? -1 : 1))
}
