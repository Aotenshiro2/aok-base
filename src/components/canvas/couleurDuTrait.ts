// Couleur du trait qu'on tire entre deux notes (retour de Brice du 30/11/2026 :
// « aucun indicateur visuel pendant qu'on tire un trait »). Pur, testé par
// scripts/verifier-ligne-connexion.mjs.
//   bleu  : on cherche encore une note ;
//   vert  : la note visée accepte le lien ;
//   rouge : cible refusée (la même note, ou un lien qui existe déjà).

export const COULEUR_TRAIT = { cherche: '#3b82f6', valide: '#22c55e', refuse: '#ef4444' } as const

export function couleurDuTrait(statut: string | null | undefined): string {
  if (statut === 'valid') return COULEUR_TRAIT.valide
  if (statut === 'invalid') return COULEUR_TRAIT.refuse
  return COULEUR_TRAIT.cherche
}
