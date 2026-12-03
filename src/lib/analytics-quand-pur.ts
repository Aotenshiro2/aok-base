// 0.4 de la feuille de route (03/12/2026) : la 4e section de /analytics, « Quand
// et combien », affiche les chiffres en R, par jour et par heure que le brief
// mentor calcule déjà (mentorat-brief.ts). Ce module PUR met ces chiffres en
// forme : scripts/verifier-analytics-quand.mjs.

export type Issues = { gain: number; perte: number; be: number }

/** « +1,5 », « −2 », « 0 » : un R lisible, une décimale au plus. */
export function fmtR(x: number): string {
  const r = Math.round(x * 10) / 10
  if (r === 0) return '0'
  const abs = Math.abs(r).toString().replace('.', ',')
  return (r > 0 ? '+' : '−') + abs
}

/** Part de gagnants sur les trades clos (gain + perte + BE), arrondie. Null si aucun. */
export function partGagnants(i: Issues): number | null {
  const n = i.gain + i.perte + i.be
  return n === 0 ? null : Math.round((i.gain / n) * 100)
}

/** Les lignes à montrer : au moins `min` trades clos, pour ne pas lire une heure sur 1 trade. */
export function lignesSignificatives<T extends Issues>(lignes: T[], min = 2): T[] {
  return lignes.filter(l => l.gain + l.perte + l.be >= min)
}

/** Choix de Brice (page d'options du 03/12/2026) : trois périodes, 90 par défaut
 *  comme le brief mentor. Toute autre valeur d'URL retombe sur 90. */
export const PERIODES = [30, 90, 365] as const
export type Periode = typeof PERIODES[number]
export function lirePeriode(v: string | string[] | undefined): Periode {
  const n = Number(Array.isArray(v) ? v[0] : v)
  return (PERIODES as readonly number[]).includes(n) ? (n as Periode) : 90
}
