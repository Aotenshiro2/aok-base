// La capture de CHAQUE trade lu sur une image (Carnet 1.13.5, 03/12/2026).
//
// Le Carnet rattache une image à un trade par le `tradeRef` du bloc, et un bloc
// n'en a qu'un : quand une capture porte trois positions, seul le premier trade
// retrouvait son image dans « Classer mes trades » et la synthèse. Depuis la
// 1.13.5, chaque trade lu sur une capture porte `captureRef`, l'id du bloc côté
// extension (= Message.extensionMessageId). Module PUR :
// scripts/verifier-captures-par-trade.mjs.

export interface LienCapture {
  noteId: string
  /** L'id du bloc image côté extension. */
  captureRef: string
  tradeId: string
}

/** Les trades des notes qui portent un `captureRef`. */
export function liensCaptureRef(notes: { id: string; trades: unknown }[]): LienCapture[] {
  const liens: LienCapture[] = []
  for (const n of notes) {
    if (!Array.isArray(n.trades)) continue
    for (const t of n.trades as unknown[]) {
      if (!t || typeof t !== 'object') continue
      const { id, captureRef } = t as { id?: unknown; captureRef?: unknown }
      if (typeof id === 'string' && id && typeof captureRef === 'string' && captureRef) {
        liens.push({ noteId: n.id, captureRef, tradeId: id })
      }
    }
  }
  return liens
}

export interface CaptureDeTrade {
  messageId: string
  tradeRef: string
  contenu: string
}

/**
 * Les captures rendues aux trades par leur `captureRef`, ajoutées à celles
 * trouvées par `Message.tradeRef`, sans doublon (même bloc, même trade).
 */
export function capturesAvecCaptureRef(
  parTradeRef: { messageId: string; tradeRef: string | null; contenu: string }[],
  liens: LienCapture[],
  blocs: { id: string; noteId: string; extensionMessageId: string | null; content: string }[],
): CaptureDeTrade[] {
  const vues = new Set<string>()
  const sortie: CaptureDeTrade[] = []
  const pousser = (c: CaptureDeTrade) => {
    const cle = c.messageId + '|' + c.tradeRef
    if (vues.has(cle)) return
    vues.add(cle)
    sortie.push(c)
  }
  for (const c of parTradeRef) if (c.tradeRef) pousser({ messageId: c.messageId, tradeRef: c.tradeRef, contenu: c.contenu })
  const bloc = new Map(blocs.filter(b => b.extensionMessageId).map(b => [b.noteId + '|' + b.extensionMessageId, b]))
  for (const l of liens) {
    const b = bloc.get(l.noteId + '|' + l.captureRef)
    if (b) pousser({ messageId: b.id, tradeRef: l.tradeId, contenu: b.content })
  }
  return sortie
}
