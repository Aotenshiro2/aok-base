/* ─────────────────────────────────────────────────────────────────────────────
   Table d'étude, brique C (30/11/2026) : « ton 1 + 1 = 3 ».

   Brice, l'accord mets-vin : un bon vin vaut 1, un bon fromage vaut 1,
   ensemble ils donnent une expérience nouvelle. Quand l'élève a relié deux
   notes, il écrit ce que ça donne ENSEMBLE : une phrase à lui, plus digeste.
   Il la retient parce qu'il l'a écrite. Aucune proposition automatique ici.

   Stockage sans nouvelle table : un `CanvasNode` de kind 'synthese' sur le
   canvas d'accueil. `content` = la phrase, `tagId` = le concept où elle se
   range, `label` = le nom du concept (affiché sur la carte sans relire les
   tags), `orderInParent` = sa place dans la fiche du concept, dans l'ordre de
   l'élève. Deux `CanvasEdge` partent des deux notes vers ce nœud.
   Ce kind n'active ni le groupe vivant (réservé au PARENT d'une carte de
   note) ni le nœud-concept (kind 'concept' seulement) : poser ce tagId ne
   tague ni ne détague aucune note.

   Aucun accès base : scripts/verifier-table-etude.mjs.
   ───────────────────────────────────────────────────────────────────────────── */

export const KIND_SYNTHESE = 'synthese'
export const LONGUEUR_MIN_SYNTHESE = 10
export const LONGUEUR_MAX_SYNTHESE = 600
/** L'amorce discrète du champ : une forme, pas une réponse. */
export const AMORCE_SYNTHESE = 'Quand…, je…'

/** La phrase nettoyée (espaces resserrés, retours à la ligne gardés), ou null
 *  si elle est trop courte pour dire quelque chose. */
export function nettoyerSynthese(saisie: unknown): string | null {
  if (typeof saisie !== 'string') return null
  const t = saisie
    .replace(/\r\n?/g, '\n')
    .split('\n').map(l => l.replace(/[ \t]+/g, ' ').trim()).join('\n')
    .replace(/\n{3,}/g, '\n\n')
    .trim()
    .slice(0, LONGUEUR_MAX_SYNTHESE)
    .trim()
  return t.length >= LONGUEUR_MIN_SYNTHESE ? t : null
}

export type ConceptPropose = {
  /** Nom normalisé (clé de comparaison). */
  cle: string
  /** Forme affichée : le nom du tag s'il existe, sinon le mot de la note. */
  nom: string
  /** Le tag du membre qui porte ce nom, ou null (concept venu de la capture,
   *  le tag sera créé à l'enregistrement). */
  tagId: string | null
  /** Présent dans les DEUX notes. */
  commun: boolean
}

/**
 * Les concepts où ranger le « 3 » : d'abord ceux communs aux deux notes (dans
 * l'ordre de la première), puis les autres de la première, puis ceux de la
 * seconde. `a` et `b` viennent de `conceptsDeNote` ; `tagsParCle` = les tags
 * du membre indexés par nom normalisé.
 */
export function conceptsProposes(
  a: Map<string, string>,
  b: Map<string, string>,
  tagsParCle: Map<string, { id: string; name: string }>,
): ConceptPropose[] {
  const out: ConceptPropose[] = []
  const vus = new Set<string>()
  const ajouter = (cle: string, affiche: string, commun: boolean) => {
    if (vus.has(cle)) return
    vus.add(cle)
    const tag = tagsParCle.get(cle)
    out.push({ cle, nom: tag ? tag.name : affiche, tagId: tag ? tag.id : null, commun })
  }
  for (const [cle, nom] of a) if (b.has(cle)) ajouter(cle, nom, true)
  for (const [cle, nom] of a) ajouter(cle, nom, false)
  for (const [cle, nom] of b) ajouter(cle, nom, false)
  return out
}

type Ordonnable = { id: string; orderInParent: number | null }

/** L'ordre de l'élève : `orderInParent` croissant ; un « 3 » sans place (ne
 *  devrait pas arriver, la création en donne une) passe en dernier, par id
 *  pour rester stable d'un rendu à l'autre. */
export function trierSyntheses<T extends Ordonnable>(items: T[]): T[] {
  return [...items].sort((x, y) => {
    const ox = x.orderInParent ?? Number.POSITIVE_INFINITY
    const oy = y.orderInParent ?? Number.POSITIVE_INFINITY
    if (ox !== oy) return ox < oy ? -1 : 1
    return x.id < y.id ? -1 : x.id > y.id ? 1 : 0
  })
}

/** Monter (-1) ou descendre (+1) un « 3 » dans la liste ordonnée. Aux bords,
 *  rien ne bouge. */
export function deplacer(ids: string[], id: string, sens: -1 | 1): string[] {
  const i = ids.indexOf(id)
  const j = i + sens
  if (i < 0 || j < 0 || j >= ids.length) return ids
  const suite = [...ids]
  ;[suite[i], suite[j]] = [suite[j], suite[i]]
  return suite
}

/** Les places à écrire pour que la base suive l'ordre `ids` (0, 1, 2…) :
 *  seulement celles qui changent. */
export function ordresAEcrire(items: Ordonnable[], ids: string[]): { id: string; orderInParent: number }[] {
  const actuel = new Map(items.map(it => [it.id, it.orderInParent]))
  return ids
    .map((id, orderInParent) => ({ id, orderInParent }))
    .filter(o => actuel.has(o.id) && actuel.get(o.id) !== o.orderInParent)
}

/** La place d'un nouveau « 3 » : après le dernier du concept. */
export function placeSuivante(items: Ordonnable[]): number {
  return items.reduce((m, it) => Math.max(m, it.orderInParent ?? -1), -1) + 1
}

/** Où poser la carte : sous les deux notes, centrée entre elles.
 *  Les positions sont le coin haut-gauche des cartes (260 x 152). */
export function positionSynthese(a: { x: number; y: number }, b: { x: number; y: number }): { x: number; y: number } {
  return {
    x: Math.round((a.x + b.x) / 2),
    y: Math.round(Math.max(a.y, b.y) + 152 + 60),
  }
}
