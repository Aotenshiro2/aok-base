// Glossaire du Journal (01/12/2026) : règles pures, partagées par le serveur,
// l'écran et la suggestion discrète. Aucun accès base ici.

/** Un terme tel que l'écran et la suggestion le reçoivent. */
export type TermeGlossaire = {
  id: string
  terme: string
  nomNormalise: string
  synonymes: string[]
  anglais: string | null
  definition: string
  explication: string | null
  /** Nombre de pages associées (le détail se charge au clic). */
  nbPages: number
}

/** Ce qui suffit à reconnaître un terme dans une saisie (suggestion discrète). */
export type TermeIndex = Pick<TermeGlossaire, 'id' | 'terme' | 'synonymes' | 'anglais' | 'definition' | 'nbPages'>

/** Clé de comparaison : sans accents, sans ponctuation, minuscules, espaces simples.
 *  Même règle que scripts/importer-glossaire.mjs. */
export function plier(s: string): string {
  return s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim()
}

/** Les clés d'un nom : la forme pliée, et sans le « s » final (pluriel simple). */
export function cles(s: string): string[] {
  const p = plier(s)
  if (!p) return []
  return p.length > 3 && p.endsWith('s') ? [p, p.slice(0, -1)] : [p]
}

function nomsDu(t: TermeIndex): string[] {
  return [t.terme, ...t.synonymes, ...(t.anglais ? [t.anglais] : [])]
}

/** Le terme dont le nom, un synonyme ou le nom anglais correspond EXACTEMENT à la
 *  saisie (aux accents, à la casse, à la ponctuation et au pluriel près). null sinon. */
export function trouverTerme<T extends TermeIndex>(saisie: string, termes: T[]): T | null {
  const voulues = cles(saisie)
  if (!voulues.length || voulues[0].length < 2) return null
  for (const t of termes) {
    for (const nom of nomsDu(t)) {
      if (cles(nom).some(k => voulues.includes(k))) return t
    }
  }
  return null
}

/** TOUS les termes qui correspondent exactement à la saisie (01/12/2026) : un mot
 *  à double sens (« macro » : fenêtre horaire ICT ou macroéconomie) a une entrée
 *  par sens, chacune avec le mot en synonyme ; on les montre côte à côte et c'est
 *  le membre qui choisit, jamais l'app. Le terme dont le titre est la saisie passe
 *  devant. */
export function trouverTermes<T extends TermeIndex>(saisie: string, termes: T[]): T[] {
  const voulues = cles(saisie)
  if (!voulues.length || voulues[0].length < 2) return []
  const touche = (nom: string) => cles(nom).some(k => voulues.includes(k))
  return termes
    .filter(t => nomsDu(t).some(touche))
    .sort((a, b) => Number(touche(b.terme)) - Number(touche(a.terme)))
}

/** Recherche de l'écran : d'abord les noms et synonymes qui commencent par la
 *  saisie, puis ceux qui la contiennent, puis les définitions qui la contiennent. */
export function rechercher<T extends TermeIndex>(q: string, termes: T[]): T[] {
  const p = plier(q)
  if (!p) return termes
  const rang = (t: T): number => {
    const noms = nomsDu(t).map(plier)
    if (noms.some(n => n === p)) return 0
    if (noms.some(n => n.startsWith(p))) return 1
    if (noms.some(n => n.includes(p))) return 2
    if (plier(t.definition).includes(p)) return 3
    return 9
  }
  return termes
    .map(t => ({ t, r: rang(t) }))
    .filter(x => x.r < 9)
    .sort((a, b) => a.r - b.r || a.t.terme.localeCompare(b.t.terme, 'fr'))
    .map(x => x.t)
}

/** Lettre de rangement A à Z ; « # » pour un terme qui commence par un chiffre. */
export function lettreDe(terme: string): string {
  const c = plier(terme).charAt(0).toUpperCase()
  return /[A-Z]/.test(c) ? c : '#'
}

/** « p. 384 à 387, 390 » : pages regroupées en plages. */
export function libellePages(pages: number[]): string {
  const ps = [...new Set(pages)].sort((a, b) => a - b)
  if (!ps.length) return ''
  const plages: string[] = []
  let debut = ps[0]
  let fin = ps[0]
  for (const n of ps.slice(1).concat(Number.NaN)) {
    if (n === fin + 1) { fin = n; continue }
    plages.push(debut === fin ? String(debut) : `${debut} à ${fin}`)
    debut = n; fin = n
  }
  return `p. ${plages.join(', ')}`
}

export const STATUTS_TERME = ['propose', 'valide', 'ecarte'] as const
export type StatutTerme = typeof STATUTS_TERME[number]

/** Nettoie un champ texte saisi par l'équipe : espaces, longueur, pas de tiret long. */
export function texteTerme(v: unknown, max: number): string | null {
  if (typeof v !== 'string') return null
  const t = v.replace(/\s*[—–]\s*/g, ', ').replace(/\s+/g, ' ').trim()
  return t ? t.slice(0, max) : null
}
