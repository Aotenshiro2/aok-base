// Mémoire commune du compte AOK (accueil par dialogue de Pilotage, lot 2,
// 04/12/2026) : la logique pure de /api/memoire. Aucune base, aucun réseau.
//
// On garde sur le compte les FAITS validés par le membre (revenu mensuel,
// objectif de vie...), jamais la conversation. Un fait = une clé, un libellé
// lisible et une valeur (nombre ou texte), rangé par app (« pilotage » pour
// l'instant). Le libellé voyage avec le fait : une autre app AOK peut le lire
// sans connaître le dictionnaire de Pilotage.
//
// En base (MemoireMembre), `valeur` est le JSON { libelle, valeur }.

/** Les apps qui ont le droit d'écrire une mémoire. Une nouvelle app = une ligne ici. */
export const APPS_MEMOIRE = ['pilotage'] as const
export type AppMemoire = (typeof APPS_MEMOIRE)[number]

/** D'où vient le fait : l'accueil par dialogue ou le formulaire du profil. */
export const SOURCES_MEMOIRE = ['accueil', 'profil'] as const
export type SourceMemoire = (typeof SOURCES_MEMOIRE)[number]

/** Bornes d'un PUT : 40 faits, 16 Ko de corps, des textes courts. */
export const MAX_FAITS = 40
export const TAILLE_MAX_OCTETS = 16 * 1024
export const MAX_LIBELLE = 120
export const MAX_TEXTE = 500
const CLE_VALIDE = /^[a-zA-Z][a-zA-Z0-9_-]{0,63}$/

export type ValeurFait = number | string
export type FaitRecu = { cle: string; libelle: string; valeur: ValeurFait }
export type CorpsMemoire = { app: AppMemoire; source: SourceMemoire; faits: FaitRecu[] }

export type LectureCorps =
  | { ok: true; corps: CorpsMemoire }
  | { ok: false; statut: 400 | 413; erreur: string }

/** Taille en octets UTF-8 du JSON d'une valeur. */
export function tailleJson(valeur: unknown): number {
  return new TextEncoder().encode(JSON.stringify(valeur)).length
}

/** L'app d'un paramètre de requête ou d'un corps, ou `null` si elle n'est pas connue. */
export function lireApp(valeur: unknown): AppMemoire | null {
  return typeof valeur === 'string' && (APPS_MEMOIRE as readonly string[]).includes(valeur) ? (valeur as AppMemoire) : null
}

function lireSource(valeur: unknown): SourceMemoire | null {
  return typeof valeur === 'string' && (SOURCES_MEMOIRE as readonly string[]).includes(valeur) ? (valeur as SourceMemoire) : null
}

/**
 * Lit le corps d'un PUT : { app, source, faits: [{ cle, libelle, valeur }] }.
 * Clés uniques et sobres, libellé non vide, valeur nombre fini ou texte court.
 * Une liste vide est permise : elle efface les faits de l'app.
 */
export function lireCorps(corps: unknown): LectureCorps {
  if (!corps || typeof corps !== 'object' || Array.isArray(corps)) {
    return { ok: false, statut: 400, erreur: 'Corps attendu : { app, source, faits }.' }
  }
  if (tailleJson(corps) > TAILLE_MAX_OCTETS) return { ok: false, statut: 413, erreur: 'Trop de faits à garder (16 Ko au plus).' }
  const brut = corps as { app?: unknown; source?: unknown; faits?: unknown }
  const app = lireApp(brut.app)
  if (!app) return { ok: false, statut: 400, erreur: 'App inconnue.' }
  const source = lireSource(brut.source)
  if (!source) return { ok: false, statut: 400, erreur: 'source doit valoir « accueil » ou « profil ».' }
  if (!Array.isArray(brut.faits)) return { ok: false, statut: 400, erreur: 'faits doit être une liste.' }
  if (brut.faits.length > MAX_FAITS) return { ok: false, statut: 413, erreur: `${MAX_FAITS} faits au plus.` }
  const faits: FaitRecu[] = []
  const vues = new Set<string>()
  for (const f of brut.faits) {
    if (!f || typeof f !== 'object') return { ok: false, statut: 400, erreur: 'Fait illisible.' }
    const { cle, libelle, valeur } = f as { cle?: unknown; libelle?: unknown; valeur?: unknown }
    if (typeof cle !== 'string' || !CLE_VALIDE.test(cle)) return { ok: false, statut: 400, erreur: 'Clé de fait refusée.' }
    if (vues.has(cle)) return { ok: false, statut: 400, erreur: `Clé en double : ${cle}.` }
    vues.add(cle)
    if (typeof libelle !== 'string' || !libelle.trim() || libelle.length > MAX_LIBELLE) {
      return { ok: false, statut: 400, erreur: `Libellé manquant ou trop long pour ${cle}.` }
    }
    if (typeof valeur === 'number') {
      if (!Number.isFinite(valeur)) return { ok: false, statut: 400, erreur: `Valeur non chiffrée pour ${cle}.` }
    } else if (typeof valeur !== 'string' || valeur.length > MAX_TEXTE) {
      return { ok: false, statut: 400, erreur: `Valeur refusée pour ${cle}.` }
    }
    faits.push({ cle, libelle: libelle.trim(), valeur })
  }
  return { ok: true, corps: { app, source, faits } }
}

/** Ce qui est en base pour (userId, app). */
export type FaitGarde = { cle: string; valeur: unknown; source: string; majLe: Date }

/** Le JSON rangé dans la colonne `valeur`. */
export function valeurEnBase(f: FaitRecu): { libelle: string; valeur: ValeurFait } {
  return { libelle: f.libelle, valeur: f.valeur }
}

/**
 * Remplacer en bloc sans réécrire ce qui n'a pas bougé : les clés absentes du
 * nouveau bloc partent, les faits nouveaux ou changés s'écrivent (avec la
 * source du PUT), les faits identiques gardent leur date et leur source.
 */
export function planRemplacement(gardes: FaitGarde[], recus: FaitRecu[]): { aSupprimer: string[]; aEcrire: FaitRecu[] } {
  const clesRecues = new Set(recus.map(f => f.cle))
  const parCle = new Map(gardes.map(g => [g.cle, g]))
  const aSupprimer = gardes.filter(g => !clesRecues.has(g.cle)).map(g => g.cle)
  const aEcrire = recus.filter(f => {
    const g = parCle.get(f.cle)
    return !g || JSON.stringify(g.valeur) !== JSON.stringify(valeurEnBase(f))
  })
  return { aSupprimer, aEcrire }
}

export type FaitLu = { cle: string; libelle: string; valeur: ValeurFait; source: string; majLe: string }

/** Une ligne de base vers la réponse du GET ; `null` si la ligne est illisible (on la tait). */
export function faitLu(g: FaitGarde): FaitLu | null {
  const v = g.valeur as { libelle?: unknown; valeur?: unknown } | null
  if (!v || typeof v !== 'object' || typeof v.libelle !== 'string') return null
  if (typeof v.valeur !== 'number' && typeof v.valeur !== 'string') return null
  return { cle: g.cle, libelle: v.libelle, valeur: v.valeur, source: g.source, majLe: g.majLe.toISOString() }
}
