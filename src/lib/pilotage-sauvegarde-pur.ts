// « Ton profil te suit » (Pilotage, 03/12/2026, option A) : la logique pure de
// la sauvegarde de Pilotage sur le compte AOK. Aucune base, aucun réseau :
// lecture du corps d'un PUT, contrôle de taille, décision « qui gagne ».
//
// Le bloc : { donnees: { [cle aok-*]: string }, majLe: ISO }. Pilotage envoie
// les valeurs brutes de son localStorage (des chaînes) ; le serveur ne les
// interprète pas, il vérifie seulement la forme et la taille.

/** 1 Mo : au-delà, le PUT est refusé (413). Mesuré sur le JSON de `donnees`. */
export const TAILLE_MAX_OCTETS = 1024 * 1024

export type CorpsSauvegarde = { donnees: Record<string, string>; majLe: Date; tailleOctets: number }

export type LectureCorps =
  | { ok: true; corps: CorpsSauvegarde }
  | { ok: false; statut: 400 | 413; erreur: string }

/** Taille en octets UTF-8 du JSON d'une valeur. */
export function tailleJson(valeur: unknown): number {
  return new TextEncoder().encode(JSON.stringify(valeur)).length
}

/**
 * Lit le corps d'un PUT. `donnees` doit être un objet dont toutes les clés
 * commencent par « aok- » et toutes les valeurs sont des chaînes ; `majLe` une
 * date ISO valide, pas plus de 5 minutes dans le futur (horloge d'appareil
 * déréglée : on refuse plutôt que de faire gagner ce bloc pour toujours).
 */
export function lireCorps(corps: unknown, maintenant: Date = new Date()): LectureCorps {
  if (!corps || typeof corps !== 'object') return { ok: false, statut: 400, erreur: 'Corps attendu : { donnees, majLe }.' }
  const { donnees, majLe } = corps as { donnees?: unknown; majLe?: unknown }
  if (!donnees || typeof donnees !== 'object' || Array.isArray(donnees)) {
    return { ok: false, statut: 400, erreur: 'donnees doit être un objet.' }
  }
  for (const [cle, valeur] of Object.entries(donnees as Record<string, unknown>)) {
    if (!cle.startsWith('aok-')) return { ok: false, statut: 400, erreur: `Clé refusée : ${cle.slice(0, 60)}.` }
    if (typeof valeur !== 'string') return { ok: false, statut: 400, erreur: `Valeur non texte pour ${cle.slice(0, 60)}.` }
  }
  if (typeof majLe !== 'string') return { ok: false, statut: 400, erreur: 'majLe doit être une date ISO.' }
  const date = new Date(majLe)
  if (Number.isNaN(date.getTime())) return { ok: false, statut: 400, erreur: 'majLe doit être une date ISO.' }
  if (date.getTime() > maintenant.getTime() + 5 * 60 * 1000) {
    return { ok: false, statut: 400, erreur: 'majLe est dans le futur : vérifie l’heure de ton appareil.' }
  }
  const tailleOctets = tailleJson(donnees)
  if (tailleOctets > TAILLE_MAX_OCTETS) {
    return { ok: false, statut: 413, erreur: 'Sauvegarde trop lourde (1 Mo au plus).' }
  }
  return { ok: true, corps: { donnees: donnees as Record<string, string>, majLe: date, tailleOctets } }
}

/**
 * Le plus récent gagne. Le serveur refuse un bloc STRICTEMENT plus ancien que
 * le sien (409, le client reprend celui du serveur). À égalité, on accepte
 * (même bloc renvoyé deux fois : idempotent).
 */
export function decisionEcriture(majLeServeur: Date | null, majLeRecu: Date): 'ecrire' | 'conflit' {
  if (!majLeServeur) return 'ecrire'
  return majLeRecu.getTime() < majLeServeur.getTime() ? 'conflit' : 'ecrire'
}
