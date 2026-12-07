// La reprise, lot 7 : le plafond par jour (D5 de Brice : 2 $ par jour de
// Paris, alerte dans le Cockpit a 80 %, au-dela Sonnet 5.5, puis l'humain
// seul). Module PUR : la somme du jour est lue par plafond.ts.

import { MODELE_REPRISE, MODELE_REPRISE_SECOURS, PART_SECOURS_PLAFOND, PLAFOND_REPRISE_JOUR_USD, SEUIL_ALERTE_PLAFOND } from './config'

/** Le taux de ia-prix.ts (USD_VERS_EUR) : les couts d'AiUsage sont figes en micro-euros. */
export function microEurosVersUsd(micros: number, usdVersEur: number): number {
  if (!Number.isFinite(micros) || micros <= 0 || !(usdVersEur > 0)) return 0
  return micros / 1_000_000 / usdVersEur
}

/**
 * Le modele de la prochaine reponse d'Aoka selon la depense du jour (USD) :
 * Opus sous le plafond, Sonnet jusqu'a la part de secours en plus, puis null
 * (l'humain seul, aucun appel).
 */
export function modeleSelonDepense(depenseUsd: number, plafond = PLAFOND_REPRISE_JOUR_USD): string | null {
  const d = Number.isFinite(depenseUsd) && depenseUsd > 0 ? depenseUsd : 0
  if (d < plafond) return MODELE_REPRISE
  if (d < plafond * (1 + PART_SECOURS_PLAFOND)) return MODELE_REPRISE_SECOURS
  return null
}

/** L'alerte du Cockpit : 80 % du plafond atteints. */
export function alertePlafond(depenseUsd: number, plafond = PLAFOND_REPRISE_JOUR_USD): boolean {
  return Number.isFinite(depenseUsd) && depenseUsd >= plafond * SEUIL_ALERTE_PLAFOND
}

/** Minuit du jour de Paris qui contient `maintenant`, en instant UTC (borne de la somme du jour). */
export function debutJourParis(maintenant: Date = new Date()): Date {
  const f = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Europe/Paris', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', second: '2-digit', hourCycle: 'h23',
  })
  const p = Object.fromEntries(f.formatToParts(maintenant).map(x => [x.type, x.value]))
  // Ecart Paris - UTC a cet instant, puis minuit local ramene en UTC.
  const localCommeUtc = Date.UTC(+p.year, +p.month - 1, +p.day, +p.hour, +p.minute, +p.second)
  const ecart = localCommeUtc - Math.floor(maintenant.getTime() / 1000) * 1000
  return new Date(Date.UTC(+p.year, +p.month - 1, +p.day) - ecart)
}
