// « Taguer un concept au moment de noter un trade » (choix de Brice, 04/12/2026) :
// « Quand tu notes A/B/C, tu dis quel concept était en jeu : la fiche du concept
// se nourrit de tes trades, sans geste en plus. » SPEC-second-cerveau.md §9, lot 3,
// point « Tag au moment de la notation ».
//
// Le lien concept <-> trade vit dans la table TradeConcept (tagId + tradeRef),
// SANS clé étrangère sur le trade : `Note.trades` est du JSON, même convention
// qu'`Annotation.tradeRef`. La migration est écrite en fichier et peut ne pas être
// appliquée : toute lecture ou écriture tolère l'absence de la table (P2021) et se
// comporte comme « aucun concept ». La notation A/B/C passe toujours.
//
// Module PUR (aucun import serveur) : scripts/verifier-trade-concept.mjs.

/** Puces montrées d'emblée sous la phrase ; le reste se cherche par « + ». */
export const PUCES_VISIBLES = 6

/** Au-delà, la requête est tronquée : personne ne coche 20 concepts sur un trade. */
export const CONCEPTS_MAX_PAR_TRADE = 20

export interface ConceptPropose {
  id: string
  name: string
  color: string
  /** Le concept porte déjà la note du trade (NoteTag) : proposé en premier. */
  lieALaNote: boolean
}

/** Erreur Prisma « la table n'existe pas » (migration pas encore appliquée). */
export function estTableAbsente(err: unknown): boolean {
  if (!err || typeof err !== 'object') return false
  const code = (err as { code?: unknown }).code
  if (code === 'P2021') return true
  // Requête brute ou erreur Postgres remontée telle quelle : 42P01 = undefined_table.
  const message = (err as { message?: unknown }).message
  return typeof message === 'string' && /TradeConcept/.test(message) && /does not exist|42P01/.test(message)
}

/** `concepts` reçu du client : ids uniques, chaînes non vides, plafonnés.
 *  Renvoie null si le champ est absent (ne rien toucher), [] s'il est vide (tout retirer). */
export function nettoyerConcepts(brut: unknown): string[] | null {
  if (brut === undefined || brut === null) return null
  if (!Array.isArray(brut)) return null
  const vus = new Set<string>()
  for (const v of brut) {
    if (typeof v !== 'string') continue
    const id = v.trim()
    if (!id || id.length > 100) continue
    vus.add(id)
    if (vus.size >= CONCEPTS_MAX_PAR_TRADE) break
  }
  return [...vus]
}

/** Ce qu'il faut écrire pour que le trade porte exactement `voulus`. */
export function differenceConcepts(existants: Iterable<string>, voulus: Iterable<string>): { ajouter: string[]; retirer: string[] } {
  const a = new Set(existants)
  const v = new Set(voulus)
  return {
    ajouter: [...v].filter(id => !a.has(id)),
    retirer: [...a].filter(id => !v.has(id)),
  }
}

/** Ordre de proposition : d'abord les concepts qui portent déjà la note du trade,
 *  puis ceux qu'il coche le plus souvent sur ses trades, puis ceux qu'il emploie
 *  le plus dans ses notes, puis l'alphabet. Rien n'est coché d'office. */
export function ordonnerConcepts(
  tags: { id: string; name: string; color: string; usage?: number }[],
  liesALaNote: Iterable<string>,
  usageTrades: Map<string, number> = new Map(),
): ConceptPropose[] {
  const lies = new Set(liesALaNote)
  return [...tags]
    .sort((x, y) => {
      const lx = lies.has(x.id) ? 0 : 1
      const ly = lies.has(y.id) ? 0 : 1
      if (lx !== ly) return lx - ly
      const tx = usageTrades.get(x.id) ?? 0
      const ty = usageTrades.get(y.id) ?? 0
      if (tx !== ty) return ty - tx
      const ux = x.usage ?? 0
      const uy = y.usage ?? 0
      if (ux !== uy) return uy - ux
      return x.name.localeCompare(y.name, 'fr', { sensitivity: 'base' })
    })
    .map(t => ({ id: t.id, name: t.name, color: t.color, lieALaNote: lies.has(t.id) }))
}

const sansAccent = (s: string) => s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().trim()

/** Recherche du « + » : insensible à la casse et aux accents, ceux qui COMMENCENT
 *  par la saisie d'abord. Saisie vide : la liste telle quelle. */
export function chercherConcepts(concepts: ConceptPropose[], saisie: string, max = 12): ConceptPropose[] {
  const q = sansAccent(saisie)
  if (!q) return concepts.slice(0, max)
  const debut: ConceptPropose[] = []
  const dedans: ConceptPropose[] = []
  for (const c of concepts) {
    const n = sansAccent(c.name)
    if (n.startsWith(q)) debut.push(c)
    else if (n.includes(q)) dedans.push(c)
  }
  return [...debut, ...dedans].slice(0, max)
}

/** Les puces montrées : les `visibles` premières, plus toute puce cochée par la
 *  recherche (sinon elle disparaîtrait de l'écran une fois cochée). */
export function pucesAMontrer(concepts: ConceptPropose[], selection: string[], visibles = PUCES_VISIBLES): ConceptPropose[] {
  const tete = concepts.slice(0, visibles)
  const dejaLa = new Set(tete.map(c => c.id))
  const cochesAilleurs = concepts.filter(c => selection.includes(c.id) && !dejaLa.has(c.id))
  return [...tete, ...cochesAilleurs]
}

export function basculer(selection: string[], id: string): string[] {
  return selection.includes(id) ? selection.filter(x => x !== id) : [...selection, id]
}

export interface TradeNoteConcept {
  tradeRef: string
  grade: string
  phrase: string
  horodatage: number
  noteId: string | null
  noteTitre: string | null
}

/** « Tes trades notés avec ce concept » : chaque lien concept <-> trade, avec la
 *  notation la plus récente du trade. Un lien sans notation ne s'affiche pas (pas
 *  de faux chiffre) ; un trade dont la note est supprimée non plus. */
export function tradesDuConcept(entree: {
  liens: { tradeRef: string; noteId: string | null }[]
  annotations: { tradeRef: string | null; noteId: string | null; grade: string; phrase: string; createdAt: Date | number }[]
  notes: { id: string; title: string }[]
}): TradeNoteConcept[] {
  const derniere = new Map<string, (typeof entree.annotations)[number]>()
  for (const a of entree.annotations) {
    if (!a.tradeRef) continue
    const t = +new Date(a.createdAt)
    const prec = derniere.get(a.tradeRef)
    if (!prec || +new Date(prec.createdAt) < t) derniere.set(a.tradeRef, a)
  }
  const notes = new Map(entree.notes.map(n => [n.id, n.title]))
  const vus = new Set<string>()
  const sortie: TradeNoteConcept[] = []
  for (const l of entree.liens) {
    if (vus.has(l.tradeRef)) continue
    const a = derniere.get(l.tradeRef)
    if (!a) continue
    const noteId = a.noteId ?? l.noteId
    if (noteId && !notes.has(noteId)) continue // note supprimée ou d'un autre membre
    vus.add(l.tradeRef)
    sortie.push({
      tradeRef: l.tradeRef,
      grade: a.grade,
      phrase: a.phrase,
      horodatage: +new Date(a.createdAt),
      noteId: noteId ?? null,
      noteTitre: noteId ? notes.get(noteId) ?? null : null,
    })
  }
  return sortie.sort((x, y) => y.horodatage - x.horodatage)
}
