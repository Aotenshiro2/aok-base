// Le sens d'un sigle, demandé au membre (04/12/2026). Note de Brice : « il faut
// aussi prendre en compte les acronymes et être à l'écoute des utilisateurs qui
// pourraient utiliser des acronymes avec des sens différents de ce qu'on aurait
// prévu ». Un membre qui a un concept « PP » pour pivot point, « BB » pour
// Bollinger Bands ou « OR » pour l'or ne doit pas se voir imposer la définition
// de l'Académie : sur la fiche du concept, on lui demande une fois ce que le
// sigle veut dire pour lui.
//
// La réponse vit dans la table TagSens (un membre, un concept). La migration est
// écrite en fichier et peut ne pas être appliquée : toute lecture ou écriture
// tolère l'absence de la table, et la question ne s'affiche pas tant qu'elle
// manque (la carte du glossaire reste celle d'avant).
//
// Module PUR (aucun import serveur) : scripts/verifier-sens-sigles.mjs.
import { cles, plier, type TermeIndex } from './glossaire-pur'

/** Longueur maximale du sens écrit par le membre (« Autre chose »). */
export const SENS_LIBRE_MAX = 80

/** Forme d'un sigle : 2 à 5 caractères, sans espace, au moins une lettre
 *  (« PP », « OTE », « H4 »). Indicatif : la question suit la règle de
 *  `sensDuSigle`, pas la forme du nom. */
export function formeDeSigle(nom: string): boolean {
  const n = nom.trim()
  return /^[\p{L}\d]{2,5}$/u.test(n) && /\p{L}/u.test(n)
}

/** Un sigle tel que le glossaire l'écrit : ENTIÈREMENT en capitales, 2 à 5
 *  caractères, au moins une lettre (« FVG », « OB », « H4 »). Les mots ordinaires
 *  y sont écrits avec une seule majuscule (« Long », « Bull », « Macro »). */
export function sigleEcrit(s: string): boolean {
  const n = s.trim()
  return /^[\p{Lu}\d]{2,5}$/u.test(n) && /\p{L}/u.test(n)
}

/** Les sens du glossaire à proposer au membre pour ce nom de concept, ou [] s'il
 *  n'y a pas de question à poser (règle du 04/12/2026, sur les données de prod).
 *  Question quand :
 *   (a) le nom correspond (casse, accents, pluriel près) à un synonyme ou un nom
 *       anglais écrit en capitales au glossaire (« pp », « fvg » : oui ; « long »,
 *       « bull » : non, le glossaire les écrit « Long », « Bull ») ;
 *   (b) OU le nom correspond à 2 termes ou plus, quelle que soit sa forme
 *       (« macro » : macroéconomie et fenêtre horaire ICT).
 *  Tous les termes qui correspondent sont proposés. */
export function sensDuSigle<T extends TermeIndex>(nom: string, termes: T[]): T[] {
  const voulues = cles(nom)
  if (!voulues.length || voulues[0].length < 2) return []
  const touche = (s: string) => cles(s).some(k => voulues.includes(k))
  const parNom = (t: T) => touche(t.terme)
  const autres = (t: T) => [...t.synonymes, ...(t.anglais ? [t.anglais] : [])]
  const trouves = termes.filter(t => parNom(t) || autres(t).some(touche))
  const regleA = trouves.some(t => autres(t).some(s => sigleEcrit(s) && touche(s)))
  const regleB = trouves.length >= 2
  if (!regleA && !regleB) return []
  // Même ordre que trouverTermes : le terme dont le titre est le mot passe devant.
  return trouves.sort((a, b) => Number(parNom(b)) - Number(parNom(a)))
}

/** La réponse d'un membre pour un de ses concepts. Exactement un des deux. */
export type ReponseSens = { termeId: string | null; sensLibre: string | null }

/** Ce que la carte du glossaire montre sur la fiche du concept. */
export type AffichageSens<T> =
  /** Pas un sigle (ou table absente) : la carte comme avant, tous les termes. */
  | { mode: 'normal'; termes: T[] }
  /** Sigle sans réponse : la question au-dessus, la carte comme avant dessous. */
  | { mode: 'question'; termes: T[] }
  /** Il a choisi un sens du glossaire : ce terme seul, et « changer ». */
  | { mode: 'choisi'; terme: T; termes: T[] }
  /** Il a écrit son propre sens : plus de définition de l'Académie. */
  | { mode: 'libre'; texte: string; termes: T[] }

/** Quoi afficher selon le nom du concept, les termes du glossaire qui y
 *  correspondent, la réponse du membre et la présence de la table.
 *  `termesDuNom` = trouverTermes(nom, glossaire) (ce que la carte montrait déjà). */
export function affichageSens<T extends TermeIndex>(entree: {
  nom: string
  termesDuNom: T[]
  reponse: ReponseSens | null
  tablePresente: boolean
}): AffichageSens<T> {
  const { nom, termesDuNom, reponse, tablePresente } = entree
  const sens = sensDuSigle(nom, termesDuNom)
  if (!tablePresente || !sens.length) return { mode: 'normal', termes: termesDuNom }
  if (reponse?.sensLibre) return { mode: 'libre', texte: reponse.sensLibre, termes: sens }
  if (reponse?.termeId) {
    const terme = sens.find(t => t.id === reponse.termeId)
    // Terme retiré du glossaire depuis sa réponse : on lui redemande.
    if (terme) return { mode: 'choisi', terme, termes: sens }
  }
  return { mode: 'question', termes: sens }
}

/** Sens écrit par le membre : espaces resserrés, pas de tiret long, 80 caractères.
 *  null s'il est vide ou n'est pas du texte. */
export function nettoyerSensLibre(v: unknown): string | null {
  if (typeof v !== 'string') return null
  const t = v.replace(/\s*[—–]\s*/g, ', ').replace(/\s+/g, ' ').trim()
  return t ? t.slice(0, SENS_LIBRE_MAX).trim() : null
}

/** Corps reçu par l'API : un terme proposé OU un sens libre. null si invalide.
 *  `idsPossibles` = les ids de sensDuSigle pour ce concept (un autre id est refusé). */
export function lireReponse(corps: unknown, idsPossibles: string[]): ReponseSens | null {
  if (!corps || typeof corps !== 'object') return null
  const c = corps as { termeId?: unknown; sensLibre?: unknown }
  if (typeof c.termeId === 'string' && c.termeId) {
    return idsPossibles.includes(c.termeId) ? { termeId: c.termeId, sensLibre: null } : null
  }
  const libre = nettoyerSensLibre(c.sensLibre)
  return libre ? { termeId: null, sensLibre: libre } : null
}

/** Erreur « la table TagSens n'existe pas » (migration pas encore appliquée).
 *  P2021 pour le client Prisma ; 42P01 / « does not exist » pour une requête brute. */
export function estTableTagSensAbsente(err: unknown): boolean {
  if (!err || typeof err !== 'object') return false
  const code = (err as { code?: unknown }).code
  if (code === 'P2021') return true
  const message = (err as { message?: unknown }).message
  return typeof message === 'string' && /TagSens/.test(message) && /does not exist|42P01/.test(message)
}

/** Pour l'équipe : un sigle et les sens « Autre chose » que les membres lui donnent. */
export type SigleDeclare = {
  sigle: string
  sens: { texte: string; membres: number }[]
  membres: number
}

/** Regroupe les sens libres par sigle (casse et accents ignorés) puis par texte
 *  (même règle), en comptant les membres DISTINCTS. Aucun nom, aucun email, aucun
 *  userId ne sort d'ici. Les sigles les plus déclarés d'abord. */
export function regrouperSensLibres(lignes: { nom: string; sensLibre: string | null; userId: string }[]): SigleDeclare[] {
  const parSigle = new Map<string, { sigle: string; membres: Set<string>; sens: Map<string, { texte: string; membres: Set<string> }> }>()
  for (const l of lignes) {
    const texte = nettoyerSensLibre(l.sensLibre)
    const cle = plier(l.nom)
    if (!texte || !cle) continue
    let s = parSigle.get(cle)
    if (!s) { s = { sigle: l.nom.trim().toUpperCase(), membres: new Set(), sens: new Map() }; parSigle.set(cle, s) }
    s.membres.add(l.userId)
    const ct = plier(texte)
    let e = s.sens.get(ct)
    if (!e) { e = { texte, membres: new Set() }; s.sens.set(ct, e) }
    e.membres.add(l.userId)
  }
  return [...parSigle.values()]
    .map(s => ({
      sigle: s.sigle,
      membres: s.membres.size,
      sens: [...s.sens.values()]
        .map(e => ({ texte: e.texte, membres: e.membres.size }))
        .sort((a, b) => b.membres - a.membres || a.texte.localeCompare(b.texte, 'fr')),
    }))
    .sort((a, b) => b.membres - a.membres || a.sigle.localeCompare(b.sigle, 'fr'))
}

/** Première phrase d'une définition, pour le bouton d'un sens (~110 caractères). */
export function ligneDeDefinition(definition: string, max = 110): string {
  const t = definition.replace(/\s+/g, ' ').trim()
  const phrase = t.split(/(?<=[.!?])\s/)[0] ?? t
  if (phrase.length <= max) return phrase
  return phrase.slice(0, max - 1).replace(/[\s,;:]+\S*$/, '') + '…'
}
