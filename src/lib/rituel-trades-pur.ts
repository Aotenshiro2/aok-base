// 0.7 de la feuille de route (03/12/2026) : le cooldown du Rituel reprend les
// trades du jour. Pour chaque note du jour : combien de trades, combien restent
// sans note A, B ou C (à classer sur place), et les trades notés C ou D avec leur
// phrase, à relire avant d'écrire ses erreurs et sa leçon.
// Module PUR : scripts/verifier-rituel-trades.mjs.

export interface BilanTradesNote {
  total: number
  sansNote: number
  cd: { grade: string; phrase: string }[]
}

export function bilanTradesNote(
  trades: unknown,
  annotations: { tradeRef: string | null; grade: string | null; phrase: string | null }[],
): BilanTradesNote {
  const ids = Array.isArray(trades)
    ? (trades as Record<string, unknown>[]).flatMap(t => (t && typeof t.id === 'string' ? [t.id] : []))
    : []
  const uniques = [...new Set(ids)]
  const parTrade = new Map<string, { grade: string; phrase: string }>()
  for (const a of annotations) {
    if (!a.tradeRef || !a.grade) continue
    parTrade.set(a.tradeRef, { grade: a.grade, phrase: (a.phrase ?? '').trim() })
  }
  const notes = uniques.flatMap(id => (parTrade.has(id) ? [parTrade.get(id)!] : []))
  return {
    total: uniques.length,
    sansNote: uniques.length - notes.length,
    cd: notes.filter(n => /^[CD]/i.test(n.grade)).map(n => ({ grade: n.grade.replace('-', '−'), phrase: n.phrase })),
  }
}

/** Choix de Brice (page d'options du 03/12/2026) : un bouton « Reprendre mes
 *  phrases C/D » recopie les phrases du jour dans « Erreurs repérées ». Une ligne
 *  par trade, « C− : phrase » ; une ligne déjà présente n'est pas recopiée, le
 *  texte déjà écrit reste en tête. Les C/D sans phrase ne donnent rien. */
export function lignesCD(cd: { grade: string; phrase: string }[]): string[] {
  return cd.filter(c => c.phrase.trim()).map(c => `${c.grade} : ${c.phrase.trim()}`)
}

export function reprendrePhrases(texte: string, lignes: string[]): string {
  const deja = new Set(texte.split('\n').map(l => l.trim()).filter(Boolean))
  const neuves = [...new Set(lignes)].filter(l => !deja.has(l))
  if (neuves.length === 0) return texte
  const base = texte.replace(/\s+$/, '')
  return (base ? base + '\n' : '') + neuves.join('\n')
}
