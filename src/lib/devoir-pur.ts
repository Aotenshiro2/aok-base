// Le devoir (07/12/2026, lot 4 du chantier « méthode Notion de Brice »). Sa
// façon de faire un devoir de trading dans Notion (« Episode 15 Devoir ») :
// le titre anglais de l'exercice, sa traduction juste dessous, une consigne
// courte et un lien vidéo facultatifs, puis 4 temps, chacun = une ou plusieurs
// captures et un lien TradingView facultatif :
//   1. le graphique nu sur l'unité haute (15 min par défaut) ;
//   2. le cadre de travail et les annotations sur cette unité (le corrigé) ;
//   3. le graphique nu sur l'unité basse (1 min par défaut) ;
//   4. le même cadre transposé sur l'unité basse.
// Et pour finir le récit du setup en 2-3 phrases, mis en avant.
// L'élève fait d'abord sur le graphique nu, compare au corrigé, puis transpose.
//
// Rien de neuf en base : un devoir est une Note (source « devoir », titre =
// le titre anglais), rattachée à sa formation par Note.cours (jsonb) :
// { plateforme, formation, devoir: { moduleSlug } | { coursLibreId },
//   uniteHaute, uniteBasse }. Pas d'adresse dans ce cours : lireCours le
// refuse, donc le devoir ne se range jamais comme une note de leçon ni comme
// un épisode ; seul ce module le relit.
// Ses blocs sont des Message ordinaires (« text » pour un texte ou un lien,
// « image » pour une capture, content = l'adresse de l'image). Le bloc se lit
// dans Message.extensionMessageId (« devoir:<bloc>:texte|lien|capture »),
// sinon dans sa place (order) : 1 titre français, 2 consigne, 3 vidéo,
// temps n : n × 100 + 1 à 49 pour les captures, + 50 pour le lien TradingView,
// récit : 550. La page d'une note montre donc le devoir dans l'ordre.
//
// Module PUR : aucune base, aucun réseau. Testé par scripts/verifier-devoir.mjs.

import { SOURCE_DEVOIR } from './journal-du-jour-pur'
import { phraseEnHtml, texteDeHtml } from './etude-prix-pur'

export { SOURCE_DEVOIR }
export const CAPTURES_MAX_DEVOIR = 6
export const TITRE_MAX = 200
export const TEXTE_MAX = 1500
export const LIEN_MAX = 1000

// ── Unités de temps ────────────────────────────────────────────────────────

export const UNITES = ['1 min', '2 min', '3 min', '5 min', '15 min', '30 min', '1 h', '4 h', 'Daily', 'Weekly'] as const
export const UNITE_HAUTE_DEFAUT = '15 min'
export const UNITE_BASSE_DEFAUT = '1 min'

export const uniteValide = (v: unknown): v is string => typeof v === 'string' && (UNITES as readonly string[]).includes(v)

// ── Les blocs ──────────────────────────────────────────────────────────────

export interface TempsDevoir {
  cle: string
  /** 1 à 4. */
  numero: number
  titre: string
  /** L'unité du temps : haute (1, 2) ou basse (3, 4). */
  unite: 'haute' | 'basse'
  /** Ce qu'on fait à ce temps, en une phrase. */
  consigne: string
}

export const TEMPS_DEVOIR: readonly TempsDevoir[] = [
  { cle: 'nu-haut', numero: 1, titre: 'Graphique nu', unite: 'haute', consigne: 'Le graphique sans rien dessus. Fais ton analyse avant de regarder le corrigé.' },
  { cle: 'cadre-haut', numero: 2, titre: 'Cadre de travail et annotations', unite: 'haute', consigne: 'Le corrigé annoté sur la même unité. Compare avec ce que tu as vu.' },
  { cle: 'nu-bas', numero: 3, titre: 'Graphique nu', unite: 'basse', consigne: 'Le même moment sur l\'unité basse, sans rien dessus.' },
  { cle: 'cadre-bas', numero: 4, titre: 'Le cadre transposé', unite: 'basse', consigne: 'Le cadre de travail reporté sur l\'unité basse.' },
] as const

/** Les blocs texte de l'en-tête et du récit, avec leur place fixe. */
export const BLOCS_TEXTE = { 'titre-fr': 1, consigne: 2, video: 3, recit: 550 } as const
export type BlocTexte = keyof typeof BLOCS_TEXTE

export const estBlocTexte = (v: unknown): v is BlocTexte => typeof v === 'string' && Object.hasOwn(BLOCS_TEXTE, v)
export const rangTemps = (cle: string) => TEMPS_DEVOIR.findIndex(t => t.cle === cle)

export type RoleDevoir = 'texte' | 'lien' | 'capture'

/** Le rôle d'un bloc texte : la vidéo est un lien, le reste du texte. */
const roleTexte = (b: BlocTexte): RoleDevoir => (b === 'video' ? 'lien' : 'texte')

/** L'identifiant stable d'un bloc (Message.extensionMessageId). */
export const idBlocDevoir = (cle: string, role: RoleDevoir) => `${SOURCE_DEVOIR}:${cle}:${role}`

/** La place d'un bloc dans la note. */
export function ordreBlocDevoir(cle: string, role: RoleDevoir, n = 0): number {
  if (estBlocTexte(cle)) return BLOCS_TEXTE[cle]
  const i = rangTemps(cle)
  if (i < 0) throw new Error(`Bloc inconnu : ${cle}`)
  return (i + 1) * 100 + (role === 'lien' ? 50 : 1 + Math.min(Math.max(n, 0), 48))
}

/** Le bloc d'un message : par son identifiant, sinon par sa place et son type. null si hors modèle. */
export function blocDuMessage(m: { extensionMessageId?: string | null; order: number; type: string }): { cle: string; role: RoleDevoir } | null {
  const id = /^devoir:([a-z-]+):(texte|lien|capture)$/.exec(m.extensionMessageId ?? '')
  if (id) {
    const [, cle, role] = id
    if (estBlocTexte(cle)) return role === roleTexte(cle) ? { cle, role: role as RoleDevoir } : null
    if (rangTemps(cle) >= 0 && role !== 'texte') return { cle, role: role as RoleDevoir }
    return null
  }
  if (!Number.isInteger(m.order) || m.order < 0) return null
  for (const [cle, o] of Object.entries(BLOCS_TEXTE) as [BlocTexte, number][]) {
    if (m.order === o) return m.type === 'text' ? { cle, role: roleTexte(cle) } : null
  }
  const temps = TEMPS_DEVOIR[Math.floor(m.order / 100) - 1]
  if (!temps) return null
  const reste = m.order % 100
  if (m.type === 'text' && reste === 50) return { cle: temps.cle, role: 'lien' }
  if (m.type === 'image' && reste >= 1 && reste < 50) return { cle: temps.cle, role: 'capture' }
  return null
}

// ── Textes et liens ────────────────────────────────────────────────────────

/** Un titre propre sur une ligne, null s'il est vide. */
export function titreSaisi(v: unknown): string | null {
  if (typeof v !== 'string') return null
  const t = v.replace(/\s+/g, ' ').trim().slice(0, TITRE_MAX)
  return t || null
}

/** Un lien accepté : http(s) seulement, sinon null. */
export function lienSaisi(v: unknown): string | null {
  if (typeof v !== 'string') return null
  const t = v.trim()
  if (!t || t.length > LIEN_MAX || /\s/.test(t)) return null
  try {
    const u = new URL(t)
    return u.protocol === 'https:' || u.protocol === 'http:' ? u.toString() : null
  } catch {
    return null
  }
}

const ECHAPPER: Record<string, string> = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }
const echapper = (s: string) => s.replace(/[&<>"']/g, c => ECHAPPER[c])

/** Le lien en HTML de bloc (cliquable sur la page de la note). Vide ou refusé : ''. */
export function lienEnHtml(url: string): string {
  const u = lienSaisi(url)
  return u ? `<p><a href="${echapper(u)}" target="_blank" rel="noreferrer">${echapper(u)}</a></p>` : ''
}

/** Le texte d'un bloc texte en HTML (comme la phrase de l'étude de prix). */
export const texteEnHtml = (t: string) => phraseEnHtml(t.slice(0, TEXTE_MAX))

// ── Rattachement à la formation ────────────────────────────────────────────

export type RattachementDevoir =
  | { type: 'academie'; moduleSlug: string; formation: string }
  | { type: 'libre'; coursLibreId: string; formation: string }

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i
const SLUG = /^[a-z0-9][a-z0-9-]{0,120}$/i

/** Le rattachement reçu du navigateur, contrôlé. null s'il est inutilisable. */
export function rattachementSaisi(v: unknown): RattachementDevoir | null {
  if (!v || typeof v !== 'object' || Array.isArray(v)) return null
  const o = v as Record<string, unknown>
  const formation = titreSaisi(o.formation) ?? 'Formation'
  if (o.type === 'academie' && typeof o.moduleSlug === 'string' && SLUG.test(o.moduleSlug)) {
    return { type: 'academie', moduleSlug: o.moduleSlug, formation }
  }
  if (o.type === 'libre' && typeof o.coursLibreId === 'string' && UUID.test(o.coursLibreId)) {
    return { type: 'libre', coursLibreId: o.coursLibreId.toLowerCase(), formation }
  }
  return null
}

export interface ReglagesDevoir {
  rattachement: RattachementDevoir | null
  uniteHaute: string
  uniteBasse: string
}

/** Le Note.cours d'un devoir (sans adresse : aucune autre lecture du cours ne le prend). */
export function coursDuDevoir(r: RattachementDevoir, uniteHaute = UNITE_HAUTE_DEFAUT, uniteBasse = UNITE_BASSE_DEFAUT) {
  return {
    plateforme: r.type === 'academie' ? 'academie' : 'autre',
    formation: r.formation,
    devoir: r.type === 'academie' ? { moduleSlug: r.moduleSlug } : { coursLibreId: r.coursLibreId },
    uniteHaute,
    uniteBasse,
  }
}

/** Les réglages d'un devoir relus de Note.cours, avec les unités par défaut. */
export function reglagesDuCours(cours: unknown): ReglagesDevoir {
  const o = cours && typeof cours === 'object' && !Array.isArray(cours) ? (cours as Record<string, unknown>) : {}
  const d = o.devoir && typeof o.devoir === 'object' ? (o.devoir as Record<string, unknown>) : {}
  const formation = titreSaisi(o.formation) ?? 'Formation'
  const rattachement = rattachementSaisi({
    formation,
    ...(typeof d.coursLibreId === 'string' ? { type: 'libre', coursLibreId: d.coursLibreId } : { type: 'academie', moduleSlug: d.moduleSlug }),
  })
  return {
    rattachement,
    uniteHaute: uniteValide(o.uniteHaute) ? o.uniteHaute : UNITE_HAUTE_DEFAUT,
    uniteBasse: uniteValide(o.uniteBasse) ? o.uniteBasse : UNITE_BASSE_DEFAUT,
  }
}

/** La clé de formation d'un rattachement, celle que « Mes cours » compare. */
export const cleFormation = (r: RattachementDevoir | null) =>
  !r ? null : r.type === 'academie' ? `academie:${r.moduleSlug}` : `libre:${r.coursLibreId}`

// ── Captures ───────────────────────────────────────────────────────────────

/** Le nom de fichier d'une capture envoyée : « devoir-<temps>-<instant>.<ext> ». */
export function nomCaptureDevoir(cle: string, instant: number, mime: string): string {
  const ext = mime === 'image/png' ? 'png' : mime === 'image/webp' ? 'webp' : 'jpg'
  return `${SOURCE_DEVOIR}-${cle.replace(/[^A-Za-z0-9-]/g, '')}-${instant}.${ext}`
}

// ── Lecture d'un devoir ────────────────────────────────────────────────────

export interface BlocDevoirEnBase {
  id: string
  type: string
  content: string
  order: number
  extensionMessageId: string | null
}

export interface NoteDevoir {
  id: string
  title: string
  cours: unknown
  messages: BlocDevoirEnBase[]
}

export interface TempsRempli extends TempsDevoir {
  /** L'unité réglée pour ce temps (« 15 min »). */
  uniteLibelle: string
  captures: { id: string; url: string }[]
  lien: string
  lienId: string | null
}

export interface TexteDevoir { texte: string; id: string | null }

export interface Devoir extends ReglagesDevoir {
  id: string
  titre: string
  titreFr: TexteDevoir
  consigne: TexteDevoir
  video: TexteDevoir
  temps: TempsRempli[]
  recit: TexteDevoir
  /** Les temps qui ont au moins une capture. */
  remplis: number
}

export interface DevoirResume {
  id: string
  titre: string
  titreFr: string
  cle: string | null
  remplis: number
  recit: boolean
}

/** Le devoir d'une note : l'en-tête, les 4 temps dans l'ordre, le récit. */
export function lireDevoir(n: NoteDevoir): Devoir {
  const reglages = reglagesDuCours(n.cours)
  const temps: TempsRempli[] = TEMPS_DEVOIR.map(t => ({
    ...t,
    uniteLibelle: t.unite === 'haute' ? reglages.uniteHaute : reglages.uniteBasse,
    captures: [],
    lien: '',
    lienId: null,
  }))
  const textes: Record<BlocTexte, TexteDevoir> = {
    'titre-fr': { texte: '', id: null }, consigne: { texte: '', id: null }, video: { texte: '', id: null }, recit: { texte: '', id: null },
  }
  for (const m of [...n.messages].sort((a, b) => a.order - b.order)) {
    const place = blocDuMessage(m)
    if (!place || !m.content.trim()) continue
    if (estBlocTexte(place.cle)) {
      const t = textes[place.cle]
      const lu = texteDeHtml(m.content)
      if (lu && !t.id) { t.texte = lu; t.id = m.id }
      continue
    }
    const tp = temps[rangTemps(place.cle)]
    if (place.role === 'lien') {
      const lu = texteDeHtml(m.content)
      if (lu && !tp.lienId) { tp.lien = lu; tp.lienId = m.id }
    } else if (tp.captures.length < CAPTURES_MAX_DEVOIR) {
      tp.captures.push({ id: m.id, url: m.content })
    }
  }
  return {
    id: n.id,
    titre: n.title,
    ...reglages,
    titreFr: textes['titre-fr'],
    consigne: textes.consigne,
    video: textes.video,
    temps,
    recit: textes.recit,
    remplis: temps.filter(t => t.captures.length > 0).length,
  }
}

export const resumeDevoir = (d: Devoir): DevoirResume => ({
  id: d.id, titre: d.titre, titreFr: d.titreFr.texte, cle: cleFormation(d.rattachement), remplis: d.remplis, recit: !!d.recit.texte,
})

/** La prochaine place libre pour une capture d'un temps (order), null si le temps est plein. */
export function placeCaptureDevoir(d: Devoir, cle: string, ordresPris: number[]): number | null {
  const tp = d.temps.find(x => x.cle === cle)
  if (!tp || tp.captures.length >= CAPTURES_MAX_DEVOIR) return null
  for (let k = 0; k < 49; k++) {
    const o = ordreBlocDevoir(cle, 'capture', k)
    if (!ordresPris.includes(o)) return o
  }
  return null
}

/** Le bloc texte ou lien visé par un geste : { cle, role, ordre, html }. null si refusé. */
export function blocAEcrire(cle: unknown, valeur: unknown): { cle: string; role: RoleDevoir; ordre: number; html: string } | null {
  if (typeof cle !== 'string' || typeof valeur !== 'string' || valeur.length > TEXTE_MAX * 2) return null
  if (estBlocTexte(cle)) {
    const role = roleTexte(cle)
    if (role === 'lien') {
      if (valeur.trim() && !lienSaisi(valeur)) return null
      return { cle, role, ordre: BLOCS_TEXTE[cle], html: lienEnHtml(valeur) }
    }
    return { cle, role, ordre: BLOCS_TEXTE[cle], html: texteEnHtml(valeur) }
  }
  if (rangTemps(cle) >= 0) {
    if (valeur.trim() && !lienSaisi(valeur)) return null
    return { cle, role: 'lien', ordre: ordreBlocDevoir(cle, 'lien'), html: lienEnHtml(valeur) }
  }
  return null
}

/** L'id du Message déjà posé pour un bloc texte ou lien, null s'il n'y en a pas. */
export function idDuBloc(d: Devoir, cle: string): string | null {
  if (estBlocTexte(cle)) return (cle === 'titre-fr' ? d.titreFr : cle === 'consigne' ? d.consigne : cle === 'video' ? d.video : d.recit).id
  return d.temps.find(t => t.cle === cle)?.lienId ?? null
}
