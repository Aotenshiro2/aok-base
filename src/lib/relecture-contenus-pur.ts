// Ce que la relecture d'une note montre en plus de sa réorganisation (04/12/2026,
// retour de Brice du 30/11 : « vérifier que les traits de prix et ajouts récents
// s'y affichent »).
//
// La relecture projette le canvas d'étude : un bloc arrivé dans la note APRÈS le
// tri (sync du Carnet, capture de l'accueil) n'a pas de nœud, il n'apparaissait
// donc nulle part. En prod le 04/12 : les 11 canvas d'étude en avaient tous,
// 80 blocs pour 36 posés. Et les prix tapés dans le Carnet (entrée, stop, TP,
// sortie, R) ne se lisaient qu'en ouvrant la fiche du trade.
//
// Module PUR : rien n'est stocké autrement, on lit ce qui est déjà là.

import type { CanvasNodeData, MessageData, TradePrixData } from '@/types'
import { calculerRPrevu } from './synthese-trades-pur'

/** Les blocs de la note qu'aucun nœud du canvas ne porte, dans l'ordre de la note.
 *  Même règle que le panneau de la note (StudyLayout) : un bloc 'meta' (date,
 *  titre, adresse de la capture) n'est pas un bloc à ranger. */
export function blocsNonPlaces(
  nodes: Pick<CanvasNodeData, 'messageId'>[],
  messages: MessageData[],
): MessageData[] {
  const places = new Set(nodes.map(n => n.messageId).filter((id): id is string => !!id))
  return messages
    .filter(m => m.type !== 'meta' && !places.has(m.id))
    .sort((a, b) => a.order - b.order)
}

/** Un nœud dont le bloc a quitté la note (retiré dans le Carnet) et qui n'a pas
 *  de copie de travail : il ne reste rien à relire, la relecture le saute au
 *  lieu d'afficher « (bloc vide) ». */
export function noeudOrphelin(
  node: Pick<CanvasNodeData, 'messageId' | 'content' | 'kind'>,
  messageIds: Set<string>,
): boolean {
  return node.kind !== 'text' && !!node.messageId && !messageIds.has(node.messageId) && node.content == null
}

/** Un trade de la note tel que la relecture le résume (champs de Note.trades). */
export interface TradeARelire {
  prix?: TradePrixData | null
  r?: number | null
  instrument?: string | null
}

export interface MorceauPrix { label: string; valeur: string }

const nombre = (n: unknown): number | null => (typeof n === 'number' && Number.isFinite(n) ? n : null)

/** Un prix lisible : séparateurs français, au plus 5 décimales, sans zéros inutiles. */
export function formaterPrix(n: number): string {
  return n.toLocaleString('fr-FR', { maximumFractionDigits: 5 })
}

/** Les morceaux de la ligne de prix d'un trade, dans l'ordre où on les lit :
 *  sens et instrument, puis entrée, stop, TP, partiels, sortie, et le R (saisi
 *  par le membre, sinon le R prévu calculé sur entrée, stop et TP). Ne contient
 *  que ce qui a été tapé : rien n'est deviné. Vide quand rien n'est saisi. */
export function resumePrix(t: TradeARelire): MorceauPrix[] {
  const p = t.prix && typeof t.prix === 'object' ? t.prix : {}
  const out: MorceauPrix[] = []
  const sens = p.sens === 'achat' ? 'Achat' : p.sens === 'vente' ? 'Vente' : null
  const instrument = typeof t.instrument === 'string' && t.instrument.trim() ? t.instrument.trim() : null
  if (sens || instrument) out.push({ label: [sens, instrument].filter(Boolean).join(' '), valeur: '' })
  const entree = nombre(p.entree)
  const stop = nombre(p.stop)
  const tp = nombre(p.tp)
  const sortie = nombre(p.sortie)
  if (entree !== null) out.push({ label: 'Entrée', valeur: formaterPrix(entree) })
  if (stop !== null) out.push({ label: 'Stop', valeur: formaterPrix(stop) })
  if (tp !== null) out.push({ label: 'TP', valeur: formaterPrix(tp) })
  const partiels = Array.isArray(p.partiels) ? p.partiels.map(x => nombre(x?.prix)).filter((x): x is number => x !== null) : []
  if (partiels.length > 0) out.push({ label: partiels.length > 1 ? 'Partiels' : 'Partiel', valeur: partiels.map(formaterPrix).join(', ') })
  if (sortie !== null) out.push({ label: 'Sortie', valeur: formaterPrix(sortie) })
  const rSaisi = nombre(t.r)
  if (rSaisi !== null) {
    out.push({ label: 'R', valeur: formaterPrix(rSaisi) })
  } else {
    const rPrevu = calculerRPrevu(entree, stop, tp)
    if (rPrevu !== null) out.push({ label: 'R prévu', valeur: formaterPrix(rPrevu) })
  }
  return out
}
