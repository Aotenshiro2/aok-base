/* ─────────────────────────────────────────────────────────────────────────────
   Table d'étude, brique A (30/11/2026) : « Ça te rappelle peut-être… »

   Brice : le Journal est une grande table où l'on pose une ancienne note à côté
   de la nouvelle. Quand l'élève ouvre ou pose une note sur le canvas, on lui
   montre 2 ou 3 AUTRES de ses notes qui partagent au moins un concept avec
   elle. Rien d'automatique : c'est lui qui décide de les poser.

   Un concept d'une note, c'est la réunion de deux sources déjà en base :
   - ses tags (NoteTag -> Tag), sauf les catégories qui ne sont pas des
     concepts de trading (moment, source, instrument...) : « London » ou
     « NQ » rapprocheraient des notes sans rien de commun à apprendre ;
   - `Note.concepts[]`, rempli par la capture IA.
   Les deux se comparent après `normaliser` : le tag « FVG » d'une note et le
   concept « fvg » repéré dans une autre désignent la même chose.

   Aucun accès base : scripts/verifier-table-etude.mjs.
   ───────────────────────────────────────────────────────────────────────────── */

import { normaliser } from './suggestions-pur'

/** Catégories de `Tag.category` qui ne rapprochent pas deux notes de cours
 *  (classement du lot 0 du 0.2). Un tag sans catégorie compte : la plupart des
 *  membres n'ont jamais été classés. */
export const CATEGORIES_HORS_CONCEPT = new Set(['moment', 'source', 'instrument', 'activite', 'evenement'])

export const MAX_RAPPELS = 3
export const LONGUEUR_EXTRAIT = 140

/** Clé normalisée -> forme affichée. La première forme rencontrée gagne (les
 *  tags passent avant la capture : c'est le mot que l'élève a choisi). */
export function conceptsDeNote(
  tags: { name: string; category?: string | null }[],
  concepts: string[] | null | undefined,
): Map<string, string> {
  const out = new Map<string, string>()
  for (const t of tags) {
    if (t.category && CATEGORIES_HORS_CONCEPT.has(t.category)) continue
    const cle = normaliser(t.name)
    if (cle.length >= 2 && !out.has(cle)) out.set(cle, t.name.trim())
  }
  for (const c of concepts ?? []) {
    const cle = normaliser(c)
    if (cle.length >= 2 && cle.length <= 60 && !out.has(cle)) out.set(cle, c.trim())
  }
  return out
}

export type NoteRappelable = {
  id: string
  titre: string
  horodatage: number
  concepts: Map<string, string>
}

export type Rappel = {
  id: string
  titre: string
  horodatage: number
  /** Le concept partagé affiché (celui de la note ouverte). */
  concept: string
  /** Nombre de concepts en commun, pour le tri. */
  communs: number
}

/**
 * Les autres notes de l'élève qui partagent au moins un concept avec `ancre`.
 * `exclues` = les notes déjà sur le canvas (et l'ancre elle-même). Plus de
 * concepts en commun d'abord, puis la plus récente.
 */
export function suggererRappels(
  ancre: { id: string; concepts: Map<string, string> },
  notes: NoteRappelable[],
  exclues: Set<string>,
  max = MAX_RAPPELS,
): Rappel[] {
  if (ancre.concepts.size === 0) return []
  const out: Rappel[] = []
  for (const note of notes) {
    if (note.id === ancre.id || exclues.has(note.id)) continue
    const communs = [...ancre.concepts.keys()].filter(k => note.concepts.has(k))
    if (communs.length === 0) continue
    out.push({
      id: note.id,
      titre: note.titre,
      horodatage: note.horodatage,
      concept: ancre.concepts.get(communs[0])!,
      communs: communs.length,
    })
  }
  return out
    .sort((a, b) => b.communs - a.communs || b.horodatage - a.horodatage)
    .slice(0, max)
}

/** Un extrait court et lisible : texte brut, espaces resserrés, coupé au mot. */
export function extraitCourt(texte: string | null | undefined, max = LONGUEUR_EXTRAIT): string {
  const t = (texte ?? '').replace(/\s+/g, ' ').trim()
  if (t.length <= max) return t
  const coupe = t.slice(0, max)
  const dernierEspace = coupe.lastIndexOf(' ')
  return (dernierEspace > max * 0.6 ? coupe.slice(0, dernierEspace) : coupe).trim() + '…'
}
