// Libellé du bouton « Classer mes trades » de Mes trades. null = rien à montrer
// (lecture en cours, échouée, ou aucun trade à classer).
export function libelleClasser(n: number | null | undefined): string | null {
  if (typeof n !== 'number' || !Number.isFinite(n) || n <= 0) return null
  const k = Math.floor(n)
  return `Classer mes trades · ${k} sans note`
}
