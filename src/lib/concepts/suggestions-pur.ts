/* ─────────────────────────────────────────────────────────────────────────────
   Lot 3 du 0.2 : faire monter les liens SANS corvée (SPEC §9, lot 3).

   Brice, 31/08 : « tous les élèves ne pensent pas à mettre des tags, donc une
   lecture soft de leurs notes ou screenshots sera aussi utile pour faire cela
   sans rajouter une corvée de plus ». L'élève CONFIRME, il ne saisit pas.

   Deux sources, toutes deux déjà en base, aucun appel IA de plus :
   1. `Note.concepts[]`, que la capture IA remplit depuis le 31/08 (81 notes le
      28/11/2026, contre 1 sur 200 au 31/08) ;
   2. le mot du concept écrit dans la note (titre ou bloc), en mot entier.

   Le lien proposé est TOUJOURS au niveau de la note : les blocs d'une note de
   l'extension sont remplacés à chaque resynchro, un lien de bloc posé ici
   disparaîtrait. Le lien de note, lui, survit (NoteTag.origine = 'journal').

   Aucun accès base : scripts/verifier-suggestions-concepts.mjs.
   ───────────────────────────────────────────────────────────────────────────── */

/** Minuscules, sans accents, espaces resserrés. */
export function normaliser(s: string | null | undefined): string {
  return (s ?? '')
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/\s+/g, ' ')
    .trim()
}

/** En dessous, chercher le mot dans le texte ramène surtout du bruit (« tp »,
 *  « bb », « std »). Ces concepts ne se proposent que par `Note.concepts[]`. */
export const LONGUEUR_MIN_TEXTE = 4

function echapper(s: string): string {
  return s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
}

/** Le concept apparaît-il en MOT ENTIER dans le texte ? « fvg » ne doit pas
 *  sortir de « ifvg », ni « amd » de « lamda ». */
export function mentionne(texte: string | null | undefined, nom: string): boolean {
  const n = normaliser(nom)
  if (n.length < LONGUEUR_MIN_TEXTE) return false
  const t = normaliser(texte)
  if (!t) return false
  return new RegExp(`(^|[^a-z0-9])${echapper(n)}($|[^a-z0-9])`).test(t)
}

export type NoteCandidate = {
  id: string
  titre: string
  concepts: string[]
  /** Textes des blocs de la note où le mot a été trouvé par la base (filtre
   *  large en SQL, vérifié ici en mot entier). */
  textes: string[]
  horodatage: number
}

export type Raison = 'capture' | 'texte'
export type Suggestion = { id: string; titre: string; raison: Raison; horodatage: number }

export const MAX_SUGGESTIONS = 8

/**
 * Les notes du membre qui parlent du concept sans le porter. `dejaLiees` = les
 * séances déjà rattachées (par la note ou par un bloc). La capture IA passe
 * devant le texte : elle a lu la note entière, le mot seul peut être de passage.
 */
export function suggererNotes(nom: string, notes: NoteCandidate[], dejaLiees: Set<string>, max = MAX_SUGGESTIONS): Suggestion[] {
  const n = normaliser(nom)
  if (!n) return []
  const out: Suggestion[] = []
  for (const note of notes) {
    if (dejaLiees.has(note.id)) continue
    let raison: Raison | null = null
    if (note.concepts.some(c => normaliser(c) === n)) raison = 'capture'
    else if (mentionne(note.titre, nom) || note.textes.some(t => mentionne(t, nom))) raison = 'texte'
    if (raison) out.push({ id: note.id, titre: note.titre, raison, horodatage: note.horodatage })
  }
  return out
    .sort((a, b) => (a.raison === b.raison ? b.horodatage - a.horodatage : a.raison === 'capture' ? -1 : 1))
    .slice(0, max)
}

export type Repere = { nom: string; noteIds: string[] }

export const MAX_REPERES = 12

/**
 * Pour `/concepts` : ce que la capture a repéré dans ses notes et qu'il n'a pas
 * encore en concept. C'est ce qui atteint les membres qui ne taguent JAMAIS
 * (3 membres actifs le 31/08) : sans tag, ils n'ont aucune page concept.
 * Le nom proposé est la forme la plus fréquente, en minuscules (POST /api/tags
 * range les noms en minuscules).
 */
export function reperesDesNotes(notes: { id: string; concepts: string[] }[], nomsDesTags: string[], max = MAX_REPERES): Repere[] {
  const pris = new Set(nomsDesTags.map(normaliser))
  const parCle = new Map<string, { formes: Map<string, number>; noteIds: Set<string> }>()
  for (const note of notes) {
    for (const brut of note.concepts ?? []) {
      const cle = normaliser(brut)
      if (cle.length < 2 || cle.length > 60 || pris.has(cle)) continue
      if (!parCle.has(cle)) parCle.set(cle, { formes: new Map(), noteIds: new Set() })
      const e = parCle.get(cle)!
      const forme = brut.trim().toLowerCase()
      e.formes.set(forme, (e.formes.get(forme) ?? 0) + 1)
      e.noteIds.add(note.id)
    }
  }
  return [...parCle.values()]
    .map(e => ({
      nom: [...e.formes.entries()].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))[0][0],
      noteIds: [...e.noteIds],
    }))
    .sort((a, b) => b.noteIds.length - a.noteIds.length || a.nom.localeCompare(b.nom))
    .slice(0, max)
}
