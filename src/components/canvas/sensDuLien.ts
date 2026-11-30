/* ─────────────────────────────────────────────────────────────────────────────
   Table d'étude, brique B (30/11/2026) : le lien qui dit ce qu'il est.

   Brice : « un trait ne suffit pas, il dit qu'il y a un lien, pas ce qu'est ce
   lien ». Mais la nature du lien se choisit d'un clic, jamais par une phrase
   obligatoire. Le choix va dans `CanvasEdge.label` (aucune migration).

   LES LIBELLÉS PROPOSÉS VIVENT ICI, ET SEULEMENT ICI : pour en changer, on
   modifie cette liste. Un libellé déjà posé en base reste affiché tel quel même
   s'il sort de la liste (c'est du texte).

   Aucun accès base : scripts/verifier-table-etude.mjs.
   ───────────────────────────────────────────────────────────────────────────── */

export const SENS_DU_LIEN = [
  "m'explique",
  "je l'ai appliqué",
  "je ne l'ai pas appliqué",
  'me contredit',
] as const

/** « autre » : texte libre court, optionnel. */
export const LONGUEUR_MAX_AUTRE = 40

/** Le texte libre nettoyé, ou null s'il est vide (= lien sans libellé). */
export function libelleAutre(saisie: string | null | undefined): string | null {
  const t = (saisie ?? '').replace(/\s+/g, ' ').trim().slice(0, LONGUEUR_MAX_AUTRE).trim()
  return t || null
}

/** Le libellé posé fait-il partie de la liste proposée ? (sinon c'est un
 *  « autre », pré-rempli dans le champ libre quand on rouvre le choix) */
export function estSensPropose(label: string | null | undefined): boolean {
  return !!label && (SENS_DU_LIEN as readonly string[]).includes(label)
}

/** Le choix rapide ne s'ouvre pas tout seul sur un lien vers un concept : ce
 *  trait dit déjà ce qu'il est (« cette note porte ce concept »). */
export function demanderSensALaCreation(typeSource?: string, typeCible?: string): boolean {
  return typeSource !== 'concept' && typeCible !== 'concept'
}

/** Habillage commun du libellé sur le trait : petit, lisible, sur un fond qui
 *  le détache du tracé. Utilisé au chargement comme après un choix. */
export function habillageLibelle(label: string | null | undefined) {
  return {
    label: label || undefined,
    labelStyle: { fontSize: 10.5, fill: 'var(--node-title)', fontWeight: 500 },
    labelShowBg: true,
    labelBgStyle: { fill: 'var(--node-bg)', fillOpacity: 0.95, stroke: 'var(--node-border)', strokeWidth: 0.5 },
    labelBgPadding: [5, 2] as [number, number],
    labelBgBorderRadius: 4,
  }
}
