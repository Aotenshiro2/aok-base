/* ─────────────────────────────────────────────────────────────────────────────
   La couche FRICTION de la page concept (0.2, lot 5, SPEC §11.8 et §11.10).

   Le corpus dit le geste juste ; les notations des membres disent où ça casse.
   Deux lectures, et elles n'obéissent pas aux mêmes règles :

   - LA SIENNE, sans aucun seuil : ses propres jugements C (ou D) sur les séances
     où ce concept apparaît, avec la phrase qu'il a écrite. C'est sa donnée, et
     c'est la plus utile des deux (« toi, tu butes sur X »).
   - LA COLLECTIVE, en NOMBRES seulement, et seulement à partir de 3 membres
     distincts qui ont noté C sur ce concept. En dessous, une friction est une
     anecdote : la servir comme un motif ferait de la mauvaise journée de
     quelqu'un une vérité générale. Jamais une phrase, jamais un nom.

   Mesuré le 28/11/2026 : 52 concepts portent au moins un C personnel, AUCUN
   n'atteint 3 membres (2 en ont 2). La lecture collective est donc codée mais
   muette aujourd'hui, et c'est voulu.

   Aucun accès base, aucun réseau : tout se teste dans
   scripts/verifier-friction-concepts.mjs.
   ───────────────────────────────────────────────────────────────────────────── */

export type Lettre = 'A' | 'B' | 'C' | 'D'

/** 'B+', 'C-', 'C−' comptent pour leur lettre (nuances 1.8.6, D opt-in 24/09). */
export function lettreGrade(grade: string | null | undefined): Lettre | null {
  const l = (grade ?? '').trim().charAt(0).toUpperCase()
  return l === 'A' || l === 'B' || l === 'C' || l === 'D' ? l : null
}

/** Un jugement qui dit « ça a cassé ». */
export function estFriction(grade: string | null | undefined): boolean {
  const l = lettreGrade(grade)
  return l === 'C' || l === 'D'
}

export const CAUSES = ['technique', 'connaissance', 'emotionnel'] as const
export type Cause = (typeof CAUSES)[number]

function causeConnue(c: string | null | undefined): Cause | null {
  return (CAUSES as readonly string[]).includes(c ?? '') ? (c as Cause) : null
}

/** Répartition par lettre, nuances regroupées. */
export function compterLettres(grades: (string | null | undefined)[]): Record<Lettre, number> {
  const r: Record<Lettre, number> = { A: 0, B: 0, C: 0, D: 0 }
  for (const g of grades) {
    const l = lettreGrade(g)
    if (l) r[l]++
  }
  return r
}

export type AnnotationMembre = {
  id: string
  noteId: string | null
  grade: string
  phrase: string
  causeCategory: string | null
  createdAt: Date
}

export type FrictionMembre = {
  id: string
  noteId: string | null
  grade: string
  phrase: string
  cause: Cause | null
  horodatage: number
}

export type FrictionsDuMembre = {
  frictions: FrictionMembre[]
  /** La cause qui revient, seulement si elle est posée au moins 2 fois ET
   *  strictement devant les autres. Sinon null : on ne tranche pas un ex aequo. */
  causeDominante: Cause | null
  causes: Record<Cause, number>
}

/** Ses jugements C/D, les plus récents d'abord. Aucun seuil : c'est sa donnée. */
export function frictionsDuMembre(annotations: AnnotationMembre[], max = 12): FrictionsDuMembre {
  const frictions = annotations
    .filter(a => estFriction(a.grade))
    .map(a => ({
      id: a.id,
      noteId: a.noteId,
      grade: a.grade,
      phrase: (a.phrase ?? '').trim(),
      cause: causeConnue(a.causeCategory),
      horodatage: a.createdAt.getTime(),
    }))
    .sort((x, y) => y.horodatage - x.horodatage)

  const causes: Record<Cause, number> = { technique: 0, connaissance: 0, emotionnel: 0 }
  for (const f of frictions) if (f.cause) causes[f.cause]++

  return { frictions: frictions.slice(0, max), causeDominante: dominante(causes), causes }
}

/** Retour de Brice (30/11) : le membre juge la pertinence d'une friction pour un
 *  concept. Les écartées passent sous la liste, dans l'ordre d'origine. */
export function separerPertinentes<T extends { id: string }>(lignes: T[], ecartees: string[]): { pertinentes: T[]; ecartees: T[] } {
  const hors = new Set(ecartees)
  return { pertinentes: lignes.filter(l => !hors.has(l.id)), ecartees: lignes.filter(l => hors.has(l.id)) }
}

/** La cause dominante recalculée sur les seules frictions gardées (même règle : 2 fois au moins, strictement devant). */
export function dominanteDesLignes(lignes: { cause: Cause | null }[]): Cause | null {
  const causes: Record<Cause, number> = { technique: 0, connaissance: 0, emotionnel: 0 }
  for (const l of lignes) if (l.cause) causes[l.cause]++
  return dominante(causes)
}

function dominante(causes: Record<Cause, number>): Cause | null {
  const tri = [...CAUSES].sort((a, b) => causes[b] - causes[a])
  const [premiere, seconde] = tri
  if (causes[premiere] < 2) return null
  if (causes[premiere] === causes[seconde]) return null
  return premiere
}

export const SEUIL_FRICTION_COLLECTIVE = 3

export type LigneCollective = { userId: string; grade: string; causeCategory: string | null }

export type FrictionCollective = {
  /** Nombre de membres distincts qui ont noté C/D sur ce concept. */
  membres: number
  /** Combien de jugements C/D en tout. */
  jugements: number
  causes: Record<Cause, number>
  causeDominante: Cause | null
}

/**
 * La friction de la base entière sur ce concept, en NOMBRES. Rend null sous le
 * seuil de membres distincts : on ne dit même pas combien ils sont.
 * L'appelant ne doit sélectionner que userId, grade et causeCategory : aucune
 * phrase ne doit jamais entrer ici.
 */
export function frictionCollective(lignes: LigneCollective[], seuil = SEUIL_FRICTION_COLLECTIVE): FrictionCollective | null {
  const cassees = lignes.filter(l => estFriction(l.grade))
  const membres = new Set(cassees.map(l => l.userId))
  if (membres.size < seuil) return null
  const causes: Record<Cause, number> = { technique: 0, connaissance: 0, emotionnel: 0 }
  for (const l of cassees) {
    const c = causeConnue(l.causeCategory)
    if (c) causes[c]++
  }
  return { membres: membres.size, jugements: cassees.length, causes, causeDominante: dominante(causes) }
}
