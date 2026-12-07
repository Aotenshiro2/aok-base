// La reprise : le modele du jour (lot 7, D5 de Brice). La depense du jour de
// Paris = somme de AiUsage.costMicros ou usage = 'reprise' (appels d'Aoka et
// syntheses), en micro-euros convertis en dollars. Sous 2 $ : Opus 5.5 ;
// jusqu'a 3 $ : Sonnet 5.5 ; au-dela : l'humain seul (null, aucun appel).
// L'alerte a 80 % se lit dans le Cockpit (fonction cockpit_reprise_depense_jour).
//
// CHOIX REVERSIBLE : base illisible = Sonnet (moins cher, la personne a quand
// meme une reponse), jamais Opus a l'aveugle.

import { prisma } from '@/lib/db'
import { USD_VERS_EUR } from '@/lib/ia-prix'
import { MODELE_REPRISE_SECOURS } from './config'
import { debutJourParis, microEurosVersUsd, modeleSelonDepense } from './plafond-pur'

/** La depense de la reprise depuis minuit (Paris), en dollars ; null si la base ne repond pas. */
export async function depenseRepriseDuJour(maintenant: Date = new Date()): Promise<number | null> {
  try {
    const l = await prisma.$queryRaw<{ micros: bigint | number | null }[]>`
      select coalesce(sum("costMicros"), 0)::bigint as micros from public."AiUsage"
      where usage = 'reprise' and "createdAt" >= ${debutJourParis(maintenant).toISOString()}::timestamp(3)`
    return microEurosVersUsd(Number(l[0]?.micros ?? 0), USD_VERS_EUR)
  } catch (err) {
    console.warn(`[reprise] depense du jour illisible : ${err instanceof Error ? err.name : 'erreur'}`)
    return null
  }
}

/** Le modele de la prochaine reponse d'Aoka ; null = l'humain seul (aucun appel). */
export async function choisirModeleReprise(): Promise<string | null> {
  const depense = await depenseRepriseDuJour()
  if (depense === null) return MODELE_REPRISE_SECOURS
  return modeleSelonDepense(depense)
}
