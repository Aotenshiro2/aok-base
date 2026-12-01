// Doublons des trades lus sur des captures (Carnet 1.13.0, contrat du
// 01/12/2026) : le même trade peut arriver deux fois, une capture collée
// dans deux notes, ou une capture d'un trade déjà suivi en séance. Le Journal
// PROPOSE de les rassembler, jamais d'office ; le Carnet ne fusionne rien.
// (Le côté Pilotage passe par correspondances-carnet.ts : un trade de capture
// y est toujours proposé, jamais lié d'office.)
//
// Critères : même famille d'instrument (NQ = MNQ, ES = MES), même sens,
// entrée à 30 min près, prix d'entrée à 0,05 % près. L'heure d'un trade de
// capture est celle lue sur le graphique (dateEntree) ; celle d'un trade de
// séance, son startedAt. Module PUR : scripts/verifier-extraire-trades.mjs.

export const ECART_TEMPS_MS = 30 * 60_000
export const ECART_PRIX = 0.0005

/** Micro et mini d'un même sous-jacent : une famille. */
const MICROS: Record<string, string> = { MNQ: 'NQ', MES: 'ES', MYM: 'YM', M2K: 'RTY', MGC: 'GC', MCL: 'CL', MBT: 'BTC', MET: 'ETH' }

/** « CME_MINI:MNQZ2026 », « MNQ1! », « mnq » donnent « NQ » ; « EURUSD » reste « EURUSD ». null si vide. */
export function familleInstrument(brut: unknown): string | null {
  if (typeof brut !== 'string') return null
  let s = brut.trim().toUpperCase().replace(/^[A-Z_]+:/, '').replace(/\d*!$/, '')
  // Échéance d'un future : lettre de mois puis année (« Z2026 », « Z26 », « Z6 »).
  const m = s.match(/^([A-Z0-9]{1,4}?)[FGHJKMNQUVXZ]\d{1,4}$/)
  if (m && m[1].length >= 2) s = m[1]
  s = MICROS[s] ?? s
  return s || null
}

interface Lu { tradeId: string; noteId: string; noteTitle: string; ordre: number; captures: boolean; instant: number; sens: 'achat' | 'vente'; entree: number; famille: string | null }

export interface DoublonPropose { noteId: string; noteTitle: string; ordre: number; tradeId: string }

const fini = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v)

function trades(notes: { id: string; title: string; trades: unknown }[]): Lu[] {
  const lus: Lu[] = []
  for (const n of notes) {
    if (!Array.isArray(n.trades)) continue
    ;(n.trades as Record<string, unknown>[]).forEach((t, i) => {
      if (!t || typeof t.id !== 'string' || !t.id) return
      const prix = t.prix && typeof t.prix === 'object' ? (t.prix as Record<string, unknown>) : {}
      const sens = prix.sens === 'achat' || prix.sens === 'vente' ? prix.sens : null
      const entree = fini(prix.entree) && prix.entree > 0 ? prix.entree : null
      const captures = t.origine === 'captures'
      const instant = captures ? t.dateEntree : t.startedAt
      if (!sens || entree === null || !fini(instant)) return
      lus.push({ tradeId: t.id, noteId: n.id, noteTitle: n.title, ordre: i + 1, captures, instant, sens, entree, famille: familleInstrument(t.instrument) })
    })
  }
  return lus
}

const memeTrade = (a: Lu, b: Lu) =>
  a.sens === b.sens
  && (a.famille === null || b.famille === null || a.famille === b.famille)
  && Math.abs(a.instant - b.instant) <= ECART_TEMPS_MS
  && Math.abs(a.entree - b.entree) <= ECART_PRIX * Math.max(a.entree, b.entree)

/**
 * Pour chaque trade de capture de la note `noteId`, les autres trades du
 * membre (toutes notes, cette note comprise) qui sont sans doute le même.
 * Rien n'est rassemblé : c'est une proposition à l'écran.
 */
export function doublonsDeLaNote(noteId: string, notes: { id: string; title: string; trades: unknown }[]): Record<string, DoublonPropose[]> {
  const tous = trades(notes)
  const sortie: Record<string, DoublonPropose[]> = {}
  for (const a of tous) {
    if (a.noteId !== noteId || !a.captures) continue
    const autres = tous
      .filter(b => b.tradeId !== a.tradeId && memeTrade(a, b))
      .map(b => ({ noteId: b.noteId, noteTitle: b.noteTitle, ordre: b.ordre, tradeId: b.tradeId }))
    if (autres.length) sortie[a.tradeId] = autres.slice(0, 5)
  }
  return sortie
}
