// 0.3 Relire (11/12/2026) : ce qui n'a plus rien a relire sort de la file.
// - une note retiree (Note.deletedAt) ne revient plus dans /review ;
// - un jugement de trade dont le trade n'est plus dans Note.trades n'est plus
//   montre ni compte comme « a relire ».
// Rien n'est supprime en base : on masque seulement.

export const noteVivante = (note: { deletedAt?: Date | string | null } | null | undefined): boolean =>
  note != null && note.deletedAt == null

// Les ids des trades d'une note (Note.trades en JSON).
export const idsDesTrades = (trades: unknown): string[] =>
  Array.isArray(trades)
    ? trades
        .map(t => (t && typeof t === 'object' ? (t as { id?: unknown }).id : null))
        .filter((id): id is string => typeof id === 'string')
    : []

// Garde les jugements de la note qui ont encore leur objet : jugement global ou
// de bloc (sans tradeRef), ou jugement d'un trade encore present dans la note.
export function verdictsVivants<T extends { tradeRef?: string | null }>(verdicts: T[], trades: unknown): T[] {
  const ids = new Set(idsDesTrades(trades))
  return verdicts.filter(v => v.tradeRef == null || ids.has(v.tradeRef))
}

// Filtre Prisma des jugements « a relire » hors de la page /review (API ?due,
// brief du mentor) : sans note (position du courtier) ou note non retiree.
export const FILTRE_NOTE_VIVANTE = {
  OR: [{ noteId: null }, { note: { deletedAt: null } }],
}
