/* ─────────────────────────────────────────────────────────────────────────────
   La « Vue concepts » du canvas d'accueil (06/12/2026, choix de Brice)

   Le graphe lui-même (nœuds, traits, densité, placement) vient tel quel de
   `graphe-concepts-pur.ts`, celui de /concepts/graphe. Ici, seulement ce que
   le canvas ajoute, sans Prisma ni React pour être vérifié hors ligne
   (`scripts/verifier-graphe-canvas.mjs`) :
   · la bascule Carte / Concepts, lue dans l'adresse (la carte par défaut) ;
   · les notes qui relient les concepts, à ouvrir depuis la vue ;
   · le message quand il n'y a pas encore de quoi dessiner un graphe.
   ───────────────────────────────────────────────────────────────────────────── */

import type { ConceptBrut } from './graphe-concepts-pur'

export type VueAccueil = 'carte' | 'concepts'

/** La vue demandée par l'adresse (`?vue=concepts`). Tout le reste, y compris
 *  une valeur inconnue, donne la carte : elle reste la vue par défaut. */
export function vueDepuisRecherche(recherche: string): VueAccueil {
  const p = new URLSearchParams(recherche.startsWith('?') ? recherche.slice(1) : recherche)
  return p.get('vue') === 'concepts' ? 'concepts' : 'carte'
}

/** La recherche à écrire dans l'adresse pour une vue, les autres paramètres
 *  gardés (`welcome`…). La carte ne laisse aucune trace. */
export function rechercheAvecVue(recherche: string, vue: VueAccueil): string {
  const p = new URLSearchParams(recherche.startsWith('?') ? recherche.slice(1) : recherche)
  if (vue === 'concepts') p.set('vue', 'concepts')
  else p.delete('vue')
  const s = p.toString()
  return s ? `?${s}` : ''
}

export type NoteConnue = { id: string; title: string | null }

export type LigneNote = {
  id: string
  titre: string
  /** Les concepts portés par la note, les plus utilisés d'abord. */
  concepts: { id: string; name: string }[]
}

export type NotesReliees = {
  /** Toutes les notes qui répondent (la liste est coupée à `limite`). */
  total: number
  lignes: LigneNote[]
}

/**
 * Les notes à ouvrir depuis la Vue concepts.
 * · sans concept choisi : les notes qui RELIENT, celles qui portent au moins
 *   deux concepts (ce sont elles qui dessinent les traits), les plus reliées
 *   d'abord ;
 * · avec un concept (survolé) : toutes ses notes, les plus reliées d'abord.
 * À égalité, l'ordre de `notes` est gardé (l'accueil les donne de la plus
 * récemment modifiée à la plus ancienne). Une note absente de `notes`
 * (supprimée, ou d'un autre membre) n'apparaît jamais.
 */
export function notesQuiRelient(
  concepts: ConceptBrut[],
  notes: NoteConnue[],
  conceptId: string | null = null,
  limite = 8,
): NotesReliees {
  const usage = new Map(concepts.map(c => [c.id, new Set(c.noteIds).size + c.blockCount]))
  const parNote = new Map<string, { id: string; name: string }[]>()
  for (const c of concepts) {
    for (const nid of new Set(c.noteIds)) {
      const l = parNote.get(nid)
      if (l) l.push({ id: c.id, name: c.name })
      else parNote.set(nid, [{ id: c.id, name: c.name }])
    }
  }
  const lignes: (LigneNote & { rang: number })[] = []
  notes.forEach((n, rang) => {
    const cs = parNote.get(n.id)
    if (!cs) return
    if (conceptId ? !cs.some(c => c.id === conceptId) : cs.length < 2) return
    const tries = [...cs].sort((a, b) => (usage.get(b.id) ?? 0) - (usage.get(a.id) ?? 0) || a.name.localeCompare(b.name))
    lignes.push({ id: n.id, titre: n.title?.trim() || 'Note sans titre', concepts: tries, rang })
  })
  lignes.sort((a, b) => b.concepts.length - a.concepts.length || a.rang - b.rang)
  return {
    total: lignes.length,
    lignes: lignes.slice(0, Math.max(0, limite)).map(({ id, titre, concepts }) => ({ id, titre, concepts })),
  }
}

export type MessageVide = { titre: string; texte: string }

/** Le message quand le graphe n'a pas de quoi se dessiner : dire où on en
 *  est et quoi faire, jamais un écran vide. `nbConcepts` = concepts posés sur
 *  au moins une note. */
export function messageVide(manque: 'trop-peu-de-concepts' | 'aucun-lien', nbConcepts: number): MessageVide {
  if (manque === 'aucun-lien') {
    return {
      titre: 'Tes concepts ne se croisent pas encore',
      texte: `Tu as ${nbConcepts} concepts, chacun sur des notes différentes. Pose deux concepts sur une même note (ou sur un passage) : un trait les reliera ici.`,
    }
  }
  if (nbConcepts === 0) {
    return {
      titre: 'Pas encore de concept sur tes notes',
      texte: "Un concept, c'est une étiquette que tu poses sur une note ou un passage : order block, FVG, liquidité… Ici, chaque concept devient un rond, et deux concepts présents sur une même note sont reliés par un trait.",
    }
  }
  return {
    titre: 'Encore un peu de matière',
    texte: `Tu as ${nbConcepts} concept${nbConcepts > 1 ? 's' : ''} sur tes notes. Le graphe se dessine à partir de 3 : pose-en un autre sur une note qui en porte déjà un, et le premier trait apparaît.`,
  }
}
