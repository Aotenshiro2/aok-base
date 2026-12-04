// Tri de l'écran de l'équipe /cours/liens (04/12/2026) : règles pures, sans base.
// 1. Regroupement : une carte par terme du glossaire validé (nom, synonymes, nom
//    anglais), plus les paires singulier / pluriel simples (« compte » et
//    « comptes »), aux accents et à la casse près (plier / cles du glossaire).
// 2. Mots trop généraux : les cartes sans terme du glossaire qui ont encore des
//    liens à voir ; cochées d'office si le mot est dans MOTS_COURANTS (ou une
//    durée, « 15 minutes ») ; dans le doute, non cochées.
import { cles, plier } from '@/lib/glossaire-pur'

export type LienAValider = {
  /** Premier id, sert de clé d'affichage. */
  id: string
  /** Tous les ids de ce lien (le même cours peut venir de deux noms d'une carte). */
  ids: string[]
  leconId: string; titre: string; formation: string; url: string
  trouve: string | null; score: number | null; statut: string; genre: 'formation' | 'lecon'
}

export type ConceptAValider = {
  /** Titre de la carte : le nom le plus employé par les membres. */
  nom: string
  /** Les autres noms réunis dans la carte. */
  aussi: string[]
  membres: number; proposes: number; valides: number
  /** Un nom de la carte correspond à un terme validé du glossaire. */
  auGlossaire: boolean
  /** Un nom de la carte est un mot courant (MOTS_COURANTS ou une durée). */
  motCourant: boolean
  liens: LienAValider[]
}

/** Un concept tel qu'il sort de la base, un seul nom (nomNormalise). */
export type ConceptBrut = { nom: string; membres: number; liens: Omit<LienAValider, 'ids'>[] }

/** Ce qu'il faut d'un terme du glossaire pour reconnaître un nom. */
export type TermeTri = { id: string; terme: string; synonymes: string[]; anglais: string | null }

/** Mots évidemment non-concepts, sous leur forme pliée et au singulier (cles()
 *  enlève le « s » final). Dans le doute, un mot n'est PAS ici. */
export const MOTS_COURANTS: readonly string[] = [
  'lundi', 'mardi', 'mercredi', 'jeudi', 'vendredi', 'samedi', 'dimanche',
  'monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday', 'sunday',
  'aujourd hui', 'demain', 'hier', 'minute', 'seconde',
  'lecon', 'video', 'exemple', 'image', 'capture', 'photo', 'test', 'formation', 'module', 'cours',
  'groupe', 'observation', 'progression', 'graphique', 'chart', 'plateforme',
  'session', 'position', 'compte', 'niveau', 'niveaux', 'ouverture', 'quadrant', 'habitude',
  'academie', 'communaute', 'podcast', 'skool', 'classement',
  'analysis', 'analyse', 'execution', 'note', 'question', 'reponse', 'idee',
  'chose', 'truc', 'partie', 'fois', 'debut', 'fin', 'resume',
  'lien', 'page', 'document', 'fichier', 'texte', 'titre',
  'membre', 'eleve', 'travail', 'exercice',
  'general', 'divers', 'autre', 'misc', 'todo', 'a revoir', 'important',
]

const COURANTS = new Set(MOTS_COURANTS)
// Durées écrites en toutes lettres (« 15 minutes ») et nombres seuls. Pas « 15m »
// ni « 1h » : notations d'unité de temps du graphique, donc des concepts possibles.
const DUREE = /^\d+( ?(min|mins|minute|minutes|heure|heures|seconde|secondes|jour|jours|semaine|semaines|mois|an|ans|annee|annees))?$/

/** Le nom est-il un mot courant (liste, durée « 15 minutes », nombre seul) ? */
export function estMotCourant(nom: string): boolean {
  const p = plier(nom)
  if (!p) return false
  if (DUREE.test(p)) return true
  return cles(nom).some(k => COURANTS.has(k))
}

/** Les ids des termes du glossaire dont un nom (terme, synonyme, anglais)
 *  correspond à ce nom de concept, aux accents, à la casse et au pluriel près. */
export function termesDuNom(nom: string, termes: TermeTri[]): string[] {
  const voulues = cles(nom)
  if (!voulues.length || voulues[0].length < 2) return []
  return termes
    .filter(t => [t.terme, ...t.synonymes, ...(t.anglais ? [t.anglais] : [])].some(n => cles(n).some(k => voulues.includes(k))))
    .map(t => t.id)
}

/** Regroupe les noms : même terme du glossaire, ou clés communes (pluriel simple,
 *  accents). Un nom qui correspond à PLUSIEURS termes (mot à double sens,
 *  « macro ») ne sert pas de pont entre eux : il ne rejoint que les noms de même
 *  forme. Rend des groupes de noms, dans l'ordre d'arrivée. */
export function regrouperNoms(noms: string[], termes: TermeTri[]): { noms: string[]; auGlossaire: boolean }[] {
  const parent = new Map<string, string>()
  const racine = (x: string): string => {
    let r = x
    while (parent.get(r) !== r) r = parent.get(r)!
    parent.set(x, r)
    return r
  }
  const unir = (a: string, b: string) => { const ra = racine(a), rb = racine(b); if (ra !== rb) parent.set(rb, ra) }
  const parCle = new Map<string, string>()
  const parTerme = new Map<string, string>()
  const auGlossaire = new Set<string>()
  for (const nom of noms) {
    parent.set(nom, nom)
    for (const k of cles(nom)) {
      const deja = parCle.get(k)
      if (deja) unir(deja, nom); else parCle.set(k, nom)
    }
    const ids = termesDuNom(nom, termes)
    if (ids.length) auGlossaire.add(nom)
    if (ids.length === 1) {
      const deja = parTerme.get(ids[0])
      if (deja) unir(deja, nom); else parTerme.set(ids[0], nom)
    }
  }
  const groupes = new Map<string, string[]>()
  for (const nom of noms) {
    const r = racine(nom)
    const g = groupes.get(r)
    if (g) g.push(nom); else groupes.set(r, [nom])
  }
  return [...groupes.values()].map(g => ({ noms: g, auGlossaire: g.some(n => auGlossaire.has(n)) }))
}

const RANG_STATUT: Record<string, number> = { propose: 0, valide: 1, rejete: 2 }

/** Une carte par groupe : titre = le nom le plus employé, liens d'un même cours
 *  (même genre, même leçon ou formation) montrés une fois avec les ids de tous.
 *  Statut d'un lien fusionné : 'propose' si l'un l'est encore, sinon 'valide' si
 *  l'un l'est, sinon 'rejete'. Membres de la carte : le plus grand des noms (un
 *  membre peut employer les deux, la somme compterait double). */
export function fusionnerConcepts(bruts: ConceptBrut[], termes: TermeTri[]): ConceptAValider[] {
  const parNom = new Map(bruts.map(b => [b.nom, b]))
  const groupes = regrouperNoms(bruts.map(b => b.nom), termes)
  const cartes = groupes.map(({ noms, auGlossaire }) => {
    const membres = noms.map(n => parNom.get(n)!)
      .sort((a, b) => b.membres - a.membres || b.liens.length - a.liens.length || a.nom.localeCompare(b.nom))
    const parCours = new Map<string, LienAValider>()
    for (const c of membres) {
      for (const l of c.liens) {
        const cle = `${l.genre}:${l.leconId}`
        const deja = parCours.get(cle)
        if (!deja) { parCours.set(cle, { ...l, ids: [l.id] }); continue }
        deja.ids.push(l.id)
        if ((RANG_STATUT[l.statut] ?? 9) < (RANG_STATUT[deja.statut] ?? 9)) deja.statut = l.statut
        if (deja.trouve !== 'titre' && l.trouve === 'titre') deja.trouve = 'titre'
        if (l.score != null && (deja.score == null || l.score > deja.score)) deja.score = l.score
      }
    }
    const liens = [...parCours.values()]
    const formations = liens.filter(l => l.genre === 'formation')
    const lecons = liens.filter(l => l.genre === 'lecon')
      .sort((a, b) => Number(b.trouve === 'titre') - Number(a.trouve === 'titre') || (b.score ?? -1) - (a.score ?? -1))
    const tous = [...formations, ...lecons]
    return {
      nom: membres[0].nom,
      aussi: membres.slice(1).map(c => c.nom),
      membres: Math.max(...membres.map(c => c.membres)),
      proposes: tous.filter(l => l.statut === 'propose').length,
      valides: tous.filter(l => l.statut === 'valide').length,
      auGlossaire,
      motCourant: noms.some(estMotCourant),
      liens: tous,
    }
  })
  return cartes.sort((a, b) => (b.proposes > 0 ? 1 : 0) - (a.proposes > 0 ? 1 : 0) || b.membres - a.membres || a.nom.localeCompare(b.nom))
}

/** Le bloc « Mots trop généraux ? » : cartes sans terme du glossaire qui ont
 *  encore des liens à voir, cochées d'office si mot courant. */
export function motsTropGeneraux(cartes: ConceptAValider[]): { nom: string; coche: boolean; proposes: number }[] {
  return cartes
    .filter(c => !c.auGlossaire && c.proposes > 0)
    .map(c => ({ nom: c.nom, coche: c.motCourant, proposes: c.proposes }))
}

/** Les ids à passer en 'rejete' pour ces cartes : tous ceux de leurs liens encore à voir. */
export function idsAEcarter(cartes: ConceptAValider[], noms: Set<string>): string[] {
  return cartes.filter(c => noms.has(c.nom)).flatMap(c => c.liens.filter(l => l.statut === 'propose').flatMap(l => l.ids))
}
