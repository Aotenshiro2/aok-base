// La reprise : le modele du jour. Lot 2 : Opus 5.5 toujours. Le plafond par
// jour (D5 : 2 $, alerte a 80 %, puis Sonnet 5.5, puis l'humain seul) arrive au lot 7.

import { MODELE_REPRISE } from './config'

/** Le modele de la prochaine reponse d'Aoka ; null = l'humain seul (aucun appel). */
export async function choisirModeleReprise(): Promise<string | null> {
  return MODELE_REPRISE
}
