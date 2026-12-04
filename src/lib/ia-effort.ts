// Effort de reflexion (output_config.effort) selon le modele (04/12/2026).
// Aucun import : utilisable par les modules purs et leurs verificateurs.
//
// Haiku 4.5 et les Haiku plus anciens REFUSENT output_config.effort (400).
// Haiku 5.5 et les modeles 5 l'acceptent. Haiku 5.5 reflechit par defaut
// (effort medium), et sa reflexion est facturee en sortie et compte dans
// max_tokens : sur un classement ou une phrase courte, effort low suffit.
// Une variable AI_MODEL_* peut poser n'importe quel nom : on n'exclut que les
// anciens Haiku connus, pour qu'un retour en arriere par variable ne casse rien.

const ANCIEN_HAIKU = /haiku-4|haiku-3|3-haiku|3-5-haiku/i

export function accepteEffort(modele: string): boolean {
  return !ANCIEN_HAIKU.test(modele)
}

/** A etaler dans une requete : { output_config: { effort: 'low' } }, ou rien pour un ancien Haiku. */
export function effortBas(modele: string): { output_config?: { effort: 'low' } } {
  return accepteEffort(modele) ? { output_config: { effort: 'low' } } : {}
}
