/* ─────────────────────────────────────────────────────────────────────────────
   Le graphe des concepts — 0.2, lot 4 (04/12/2026)

   Tout le calcul du graphe vit ici, sans Prisma ni React, pour être vérifié
   hors ligne (`scripts/verifier-graphe-concepts.mjs`) :
   · les nœuds   = les concepts du membre, taille selon l'usage (notes + blocs,
                   le même compte que la page concept) ;
   · les arêtes  = la co-occurrence : deux concepts présents sur une même note,
                   que la note porte le concept (NoteTag) ou qu'un de ses blocs
                   le porte (MessageTag). C'est le calcul « Co-occurrence » de
                   `/concepts/page.tsx`, généralisé à toutes les paires ;
   · le seuil    = une note partagée suffit, SAUF quand la vue devient dense
                   (règle `vueGraphe` plus bas) ;
   · le placement = une petite simulation de forces, déterministe, sans
                   dépendance (`simulerForces`). Rien n'est enregistré : les
                   positions se recalculent à chaque ouverture.
   ───────────────────────────────────────────────────────────────────────────── */

/** Un concept tel que la lecture en base le rend : ses notes (dédoublonnées,
 *  notes supprimées exclues) et son nombre de blocs. */
export type ConceptBrut = {
  id: string
  name: string
  category: string | null
  noteIds: string[]
  blockCount: number
}

export type NoeudGraphe = {
  id: string
  name: string
  category: string | null
  couleur: string
  noteCount: number
  blockCount: number
  /** notes + blocs : ce qui fait la taille du rond. */
  usage: number
  rayon: number
}

export type AreteGraphe = {
  id: string
  source: string
  target: string
  /** Nombre de notes que les deux concepts partagent. */
  poids: number
}

export type Graphe = { noeuds: NoeudGraphe[]; aretes: AreteGraphe[] }

/** Couleur des concepts sans catégorie, et de la catégorie « a-trier » (le
 *  tiroir du lot 0 : ce n'est pas une famille, il ne mérite pas une teinte). */
export const NEUTRE_CATEGORIE = '#94a3b8'

/** Teintes des catégories. Pas d'ambre : dans la grammaire du trait
 *  (`CanvasEdge.tsx`) il est pris par la filiation. Mêmes teintes que
 *  `couleur-concept.ts`, mais attribuées par catégorie et non par nom : sur
 *  /concepts les catégories n'ont pas de couleur propre (seulement une
 *  pastille neutre), donc il n'y avait rien à reprendre tel quel. */
export const PALETTE_CATEGORIES = [
  '#3b82f6', // bleu
  '#a855f7', // violet
  '#10b981', // émeraude
  '#ec4899', // rose
  '#06b6d4', // cyan
  '#84cc16', // lime
  '#6366f1', // indigo
  '#14b8a6', // teal
] as const

const SANS_TEINTE = new Set(['a-trier'])

/** Une teinte par catégorie, attribuée dans l'ordre des catégories les plus
 *  fréquentes (puis par nom) : stable pour un même membre, et les grosses
 *  familles reçoivent les teintes les plus lisibles. */
export function couleursDesCategories(categories: (string | null)[]): Record<string, string> {
  const n = new Map<string, number>()
  for (const c of categories) if (c && !SANS_TEINTE.has(c)) n.set(c, (n.get(c) ?? 0) + 1)
  const ordre = [...n.entries()].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))
  const out: Record<string, string> = {}
  ordre.forEach(([c], i) => { out[c] = PALETTE_CATEGORIES[i % PALETTE_CATEGORIES.length] })
  return out
}

/** Rayon du rond : racine de l'usage (l'aire suit l'usage, pas le diamètre),
 *  plafonné pour qu'un concept très utilisé n'écrase pas l'écran à 375 px. */
export function rayonNoeud(usage: number): number {
  const u = Math.max(0, usage)
  return Math.min(34, 9 + 3.5 * Math.sqrt(u))
}

/** Épaisseur du trait : 1 note partagée = 1 px, puis logarithmique, plafonnée. */
export function epaisseurArete(poids: number): number {
  if (!(poids > 1)) return 1
  return Math.min(7, 1 + 1.5 * Math.log2(poids))
}

/** Construit le graphe complet. Les concepts sans aucune note (tag créé puis
 *  jamais posé, ou posé seulement sur des notes supprimées) ne sont pas des
 *  nœuds : un rond vide ne dit rien, et il y en a en base. */
export function construireGraphe(concepts: ConceptBrut[]): Graphe {
  const utiles = concepts.filter(c => c.noteIds.length > 0)
  const couleurs = couleursDesCategories(utiles.map(c => c.category))

  const noeuds: NoeudGraphe[] = utiles.map(c => {
    const noteCount = new Set(c.noteIds).size
    const usage = noteCount + c.blockCount
    return {
      id: c.id, name: c.name, category: c.category,
      couleur: (c.category && couleurs[c.category]) || NEUTRE_CATEGORIE,
      noteCount, blockCount: c.blockCount, usage, rayon: rayonNoeud(usage),
    }
  })

  // noteId → concepts présents sur cette note
  const parNote = new Map<string, string[]>()
  for (const c of utiles) {
    for (const nid of new Set(c.noteIds)) {
      const l = parNote.get(nid)
      if (l) l.push(c.id)
      else parNote.set(nid, [c.id])
    }
  }
  // Chaque paire de concepts d'une même note gagne 1. Clé ordonnée pour ne
  // compter la paire qu'une fois quel que soit le sens.
  const poids = new Map<string, number>()
  for (const ids of parNote.values()) {
    const tri = [...ids].sort()
    for (let i = 0; i < tri.length; i++) {
      for (let j = i + 1; j < tri.length; j++) {
        const k = tri[i] + '|' + tri[j]
        poids.set(k, (poids.get(k) ?? 0) + 1)
      }
    }
  }
  const aretes: AreteGraphe[] = [...poids.entries()]
    .map(([k, p]) => {
      const [source, target] = k.split('|')
      return { id: k, source, target, poids: p }
    })
    .sort((a, b) => b.poids - a.poids || a.id.localeCompare(b.id))

  noeuds.sort((a, b) => b.usage - a.usage || a.name.localeCompare(b.name))
  return { noeuds, aretes }
}

/** Au-delà de ce nombre d'arêtes dans la vue, les liens d'UNE seule note
 *  partagée sont masqués (s'il reste au moins un lien plus fort), puis ceux de
 *  deux notes si c'est encore trop, etc. Raison : une note qui porte 6
 *  concepts crée à elle seule 15 traits, et au-delà de quelques dizaines de
 *  traits la pelote cache les liens qui reviennent. */
export const SEUIL_DENSE = 60

export type VueGraphe = Graphe & {
  /** Poids minimal des arêtes montrées : 1, ou plus quand la vue est dense. */
  seuil: number
  /** Arêtes retirées par le seuil (0 si rien n'est masqué). */
  masquees: number
}

/** La vue affichée : filtre de catégorie (null = tout), puis règle de densité.
 *  `toutMontrer` force le seuil à 1 (le bouton « Montrer aussi… »). */
export function vueGraphe(g: Graphe, categorie: string | null, toutMontrer = false): VueGraphe {
  const noeuds = categorie === null ? g.noeuds : g.noeuds.filter(n => n.category === categorie)
  const ids = new Set(noeuds.map(n => n.id))
  const toutes = g.aretes.filter(a => ids.has(a.source) && ids.has(a.target))
  // Le seuil monte d'un cran (2, 3, 4…) tant que la vue dépasse SEUIL_DENSE
  // traits, et s'arrête avant de tout effacer. Mesuré en prod le 04/12 : le
  // membre le plus fourni garde 273 traits à 2 notes sur 187 concepts, une
  // pelote ; les autres s'arrêtent tous à 2.
  let seuil = 1
  let aretes = toutes
  while (!toutMontrer && aretes.length > SEUIL_DENSE) {
    const plusFortes = aretes.filter(a => a.poids >= seuil + 1)
    if (plusFortes.length === 0) break
    seuil++
    aretes = plusFortes
  }
  return { noeuds, aretes, seuil, masquees: toutes.length - aretes.length }
}

/** Pourquoi il n'y a pas de graphe à montrer, ou null s'il y en a un. */
export function peuDeMatiere(g: Graphe): 'trop-peu-de-concepts' | 'aucun-lien' | null {
  if (g.noeuds.length < 3) return 'trop-peu-de-concepts'
  if (g.aretes.length === 0) return 'aucun-lien'
  return null
}

/** Les voisins d'un nœud dans la vue (pour la mise en avant au survol). */
export function voisinsDe(aretes: AreteGraphe[], id: string): Set<string> {
  const v = new Set<string>()
  for (const a of aretes) {
    if (a.source === id) v.add(a.target)
    else if (a.target === id) v.add(a.source)
  }
  return v
}

export type Position = { x: number; y: number }

/**
 * Placement force-directed, inspiré de d3-force (mêmes quatre forces : liens,
 * répulsion, gravité vers le centre, collision) mais réduit à 80 lignes plutôt
 * qu'une dépendance : on n'a besoin ni de quadtree (quelques dizaines de nœuds,
 * le n² est instantané) ni d'animation (on calcule d'un coup au montage).
 *
 * Déterministe : départ en spirale de Vogel dans l'ordre des nœuds, aucun
 * hasard. Même graphe, même dessin, d'une ouverture à l'autre.
 * Renvoie le CENTRE de chaque nœud, centré autour de (0, 0).
 */
export function simulerForces(
  noeuds: { id: string; rayon: number }[],
  aretes: { source: string; target: string; poids: number }[],
  opts: { iterations?: number } = {},
): Record<string, Position> {
  const n = noeuds.length
  const out: Record<string, Position> = {}
  if (n === 0) return out
  const iterations = opts.iterations ?? 300
  const index = new Map(noeuds.map((nd, i) => [nd.id, i]))
  const x = new Float64Array(n), y = new Float64Array(n)
  const vx = new Float64Array(n), vy = new Float64Array(n)
  const r = noeuds.map(nd => nd.rayon)
  const angle = Math.PI * (3 - Math.sqrt(5))
  for (let i = 0; i < n; i++) {
    const rr = 40 * Math.sqrt(i + 0.5), a = i * angle
    x[i] = rr * Math.cos(a); y[i] = rr * Math.sin(a)
  }
  const liens = aretes
    .map(a => ({ s: index.get(a.source), t: index.get(a.target), p: a.poids }))
    .filter((l): l is { s: number; t: number; p: number } => l.s !== undefined && l.t !== undefined && l.s !== l.t)
  const degre = new Array(n).fill(0)
  for (const l of liens) { degre[l.s]++; degre[l.t]++ }

  const CHARGE = -500, GRAVITE = 0.12, FREIN = 0.6, MARGE = 16
  let alpha = 1
  const decroissance = 1 - Math.pow(0.001, 1 / iterations)

  for (let it = 0; it < iterations; it++) {
    // Liens : un ressort par arête, plus court quand les concepts se croisent souvent.
    for (const l of liens) {
      let dx = x[l.t] + vx[l.t] - x[l.s] - vx[l.s]
      let dy = y[l.t] + vy[l.t] - y[l.s] - vy[l.s]
      if (dx === 0 && dy === 0) { dx = 1e-3 * (l.s + 1); dy = 1e-3 * (l.t + 1) }
      const d = Math.sqrt(dx * dx + dy * dy)
      const repos = r[l.s] + r[l.t] + 70 / Math.sqrt(l.p)
      const force = ((d - repos) / d) * alpha / Math.max(1, Math.min(degre[l.s], degre[l.t]))
      const biais = degre[l.s] / (degre[l.s] + degre[l.t])
      vx[l.t] -= dx * force * biais; vy[l.t] -= dy * force * biais
      vx[l.s] += dx * force * (1 - biais); vy[l.s] += dy * force * (1 - biais)
    }
    // Répulsion entre toutes les paires, et gravité vers le centre.
    for (let i = 0; i < n; i++) {
      for (let j = i + 1; j < n; j++) {
        let dx = x[j] - x[i], dy = y[j] - y[i]
        if (dx === 0 && dy === 0) { dx = 1e-3 * (i + 1); dy = -1e-3 * (j + 1) }
        const d2 = Math.max(dx * dx + dy * dy, 25)
        const f = CHARGE * alpha / d2
        vx[i] += dx * f; vy[i] += dy * f
        vx[j] -= dx * f; vy[j] -= dy * f
      }
      vx[i] -= x[i] * GRAVITE * alpha; vy[i] -= y[i] * GRAVITE * alpha
    }
    for (let i = 0; i < n; i++) {
      vx[i] *= FREIN; vy[i] *= FREIN
      x[i] += vx[i]; y[i] += vy[i]
    }
    // Collision : deux ronds ne se chevauchent pas, et la marge laisse la place du libellé.
    for (let i = 0; i < n; i++) {
      for (let j = i + 1; j < n; j++) {
        const dx = x[j] - x[i], dy = y[j] - y[i]
        const min = r[i] + r[j] + MARGE
        const d2 = dx * dx + dy * dy
        if (d2 >= min * min) continue
        const d = Math.sqrt(d2) || 1e-3
        const pousse = (min - d) / d / 2
        x[i] -= dx * pousse; y[i] -= dy * pousse
        x[j] += dx * pousse; y[j] += dy * pousse
      }
    }
    alpha *= 1 - decroissance
  }
  // Recentrage autour de (0, 0)
  let mx = 0, my = 0
  for (let i = 0; i < n; i++) { mx += x[i]; my += y[i] }
  mx /= n; my /= n
  noeuds.forEach((nd, i) => { out[nd.id] = { x: Math.round(x[i] - mx), y: Math.round(y[i] - my) } })
  return out
}
