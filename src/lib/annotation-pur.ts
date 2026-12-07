// Annotation d'une capture (07/12/2026, lot A) : logique pure, sans base.
//
// Le calque est un dessin VECTORIEL posé par-dessus l'image, jamais dans
// l'image : le fichier d'origine n'est pas touché. Toutes les coordonnées sont
// relatives à l'image affichée (0 = bord gauche ou haut, 1 = bord droit ou
// bas), le calque suit donc l'image quelle que soit sa taille à l'écran.
//
// Le calque est rangé par membre et par ADRESSE d'image (une capture = une
// adresse), dans la table "CaptureAnnotation" (annotation-serveur.ts). La
// même capture montrée à plusieurs endroits (note, concept, série de
// backtest, rejeu, fiche du trade) porte le même calque.

export const COULEURS = {
  rouge: '#ef4444',
  vert: '#22c55e',
  jaune: '#facc15',
  bleu: '#3b82f6',
} as const
export type Couleur = keyof typeof COULEURS
export const COULEURS_LISTE = Object.keys(COULEURS) as Couleur[]

/** 1 = fin, 2 = épais. */
export type Epaisseur = 1 | 2

export type Point = [number, number]

export type Forme =
  | { t: 'trait'; c: Couleur; e: Epaisseur; p: number[] } // points à plat : x0, y0, x1, y1...
  | { t: 'fleche'; c: Couleur; e: Epaisseur; a: Point; b: Point }
  | { t: 'rect'; c: Couleur; e: Epaisseur; a: Point; b: Point }
  | { t: 'niveau'; c: Couleur; e: Epaisseur; y: number } // ligne horizontale sur toute la largeur
  | { t: 'texte'; c: Couleur; e: Epaisseur; a: Point; s: string }

export type Outil = Forme['t']
export const OUTILS: Outil[] = ['trait', 'fleche', 'rect', 'niveau', 'texte']

export interface Calque {
  v: 1
  formes: Forme[]
}

export const FORMES_MAX = 200
export const POINTS_MAX = 600 // valeurs par trait (donc 300 points x, y)
export const TEXTE_MAX = 120
export const OCTETS_MAX = 64 * 1024
export const ADRESSE_MAX = 2048

export const CALQUE_VIDE: Calque = { v: 1, formes: [] }

const arrondi = (n: number) => Math.round(n * 10000) / 10000

/** Un nombre fini, ramené dans [0, 1] et arrondi à 4 décimales ; null si ce n'est pas un nombre. */
export function borne(v: unknown): number | null {
  if (typeof v !== 'number' || !Number.isFinite(v)) return null
  return arrondi(Math.min(1, Math.max(0, v)))
}

function point(v: unknown): Point | null {
  if (!Array.isArray(v) || v.length !== 2) return null
  const x = borne(v[0])
  const y = borne(v[1])
  return x === null || y === null ? null : [x, y]
}

const couleur = (v: unknown): Couleur | null =>
  typeof v === 'string' && Object.prototype.hasOwnProperty.call(COULEURS, v) ? (v as Couleur) : null
const epaisseur = (v: unknown): Epaisseur => (v === 2 ? 2 : 1)

/**
 * Allège un trait : retire les points trop proches du précédent gardé (moins
 * de `pas` en coordonnées relatives), garde toujours le dernier, puis coupe à
 * POINTS_MAX valeurs.
 */
export function alleger(p: number[], pas = 0.002): number[] {
  const out: number[] = []
  for (let i = 0; i + 1 < p.length; i += 2) {
    const x = p[i], y = p[i + 1]
    const n = out.length
    const dernier = i + 3 >= p.length
    if (n >= 2 && !dernier && Math.hypot(x - out[n - 2], y - out[n - 1]) < pas) continue
    out.push(x, y)
  }
  return out.slice(0, POINTS_MAX)
}

/** Une forme reçue, nettoyée ; null si elle est illisible ou vide. */
export function validerForme(v: unknown): Forme | null {
  if (!v || typeof v !== 'object' || Array.isArray(v)) return null
  const o = v as Record<string, unknown>
  const c = couleur(o.c)
  if (!c) return null
  const e = epaisseur(o.e)
  switch (o.t) {
    case 'trait': {
      if (!Array.isArray(o.p) || o.p.length < 4 || o.p.length > POINTS_MAX * 4) return null
      const nombres: number[] = []
      for (const x of o.p) {
        const b = borne(x)
        if (b === null) return null
        nombres.push(b)
      }
      if (nombres.length % 2) nombres.pop()
      const p = alleger(nombres)
      return p.length >= 4 ? { t: 'trait', c, e, p } : null
    }
    case 'fleche':
    case 'rect': {
      const a = point(o.a)
      const b = point(o.b)
      if (!a || !b) return null
      if (a[0] === b[0] && a[1] === b[1]) return null // forme sans étendue
      return { t: o.t, c, e, a, b }
    }
    case 'niveau': {
      const y = borne(o.y)
      return y === null ? null : { t: 'niveau', c, e, y }
    }
    case 'texte': {
      const a = point(o.a)
      if (!a || typeof o.s !== 'string') return null
      const s = o.s.replace(/[\u0000-\u001f\u007f]/g, ' ').trim().slice(0, TEXTE_MAX)
      return s ? { t: 'texte', c, e, a, s } : null
    }
    default:
      return null
  }
}

export type ResultatCalque = { ok: true; calque: Calque } | { ok: false; erreur: string }

/**
 * Le calque reçu du navigateur, nettoyé. Refuse ce qui n'est pas un calque,
 * plus de FORMES_MAX formes ou plus de OCTETS_MAX octets une fois nettoyé.
 * Les formes illisibles sont ignorées une à une (un trait abîmé ne fait pas
 * perdre le reste du dessin).
 */
export function validerCalque(v: unknown): ResultatCalque {
  if (!v || typeof v !== 'object' || Array.isArray(v)) return { ok: false, erreur: 'Calque illisible.' }
  const formes = (v as Record<string, unknown>).formes
  if (!Array.isArray(formes)) return { ok: false, erreur: 'Calque illisible.' }
  if (formes.length > FORMES_MAX) return { ok: false, erreur: `${FORMES_MAX} formes au plus par capture.` }
  const propres = formes.map(validerForme).filter((f): f is Forme => f !== null)
  const calque: Calque = { v: 1, formes: propres }
  if (tailleOctets(calque) > OCTETS_MAX) return { ok: false, erreur: 'Dessin trop lourd : retire quelques traits.' }
  return { ok: true, calque }
}

/** Le calque en JSON, tel qu'il est rangé en base. */
export function jsonCalque(c: Calque): string {
  return JSON.stringify({ v: 1, formes: c.formes })
}

export function tailleOctets(c: Calque): number {
  return new TextEncoder().encode(jsonCalque(c)).length
}

/** Calque lu en base, relu prudemment : un calque abîmé s'affiche vide plutôt que de casser la page. */
export function calqueLu(v: unknown): Calque {
  const r = validerCalque(v)
  return r.ok ? r.calque : CALQUE_VIDE
}

/**
 * L'adresse d'une capture, acceptée comme clé du calque : http(s) ou chemin
 * du site, sans espace, ADRESSE_MAX caractères au plus. Les images en ligne
 * (data:, blob:) et le reste sont refusés : null.
 */
export function adresseCapture(v: unknown): string | null {
  if (typeof v !== 'string') return null
  const s = v.trim()
  if (!s || s.length > ADRESSE_MAX || /\s/.test(s)) return null
  if (/^https?:\/\/[^/]/i.test(s)) return s
  if (s.startsWith('/') && !s.startsWith('//')) return s
  return null
}

/** Coordonnées relatives d'un pointeur dans un rectangle affiché, bornées à [0, 1]. */
export function relatif(clientX: number, clientY: number, r: { left: number; top: number; width: number; height: number }): Point {
  const x = r.width > 0 ? (clientX - r.left) / r.width : 0
  const y = r.height > 0 ? (clientY - r.top) / r.height : 0
  return [borne(x) ?? 0, borne(y) ?? 0]
}

/** Pointe de flèche, en pixels : les deux coins du triangle au bout b. */
export function pointeFleche(ax: number, ay: number, bx: number, by: number, taille: number): [number, number, number, number] {
  const ang = Math.atan2(by - ay, bx - ax)
  const ouverture = Math.PI / 7
  return [
    bx - taille * Math.cos(ang - ouverture), by - taille * Math.sin(ang - ouverture),
    bx - taille * Math.cos(ang + ouverture), by - taille * Math.sin(ang + ouverture),
  ]
}

/** Épaisseur du trait en pixels, selon la largeur affichée de l'image. */
export function pixelsEpaisseur(e: Epaisseur, largeur: number): number {
  const base = Math.min(3, Math.max(1.5, largeur / 500))
  return e === 2 ? base * 2.2 : base
}

/** Taille du texte en pixels, selon la largeur affichée de l'image. */
export function pixelsTexte(e: Epaisseur, largeur: number): number {
  const base = Math.min(22, Math.max(11, largeur / 45))
  return e === 2 ? base * 1.35 : base
}

/** Retire la dernière forme (annuler). */
export function annulerDerniere(c: Calque): Calque {
  return { v: 1, formes: c.formes.slice(0, -1) }
}
