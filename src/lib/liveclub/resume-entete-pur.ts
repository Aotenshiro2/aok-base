// (28/11/2026, Brice) LA TETE DU RESUME DU MATIN : « ce qui a bougé depuis
// hier », sans « AOK » ni « Live Club » dans le titre. Trois blocs AVANT les
// rubriques du Live Club, chacun lu a part (resume-entete.ts) : un bloc
// illisible saute, jamais le resume.
//
// Brice : « les ventes Stripe et PayPal, toute offre confondue, les litiges » ;
// « si une personne s'inscrit à la formation trader autonome ou autre, il faut
// que ce soit dit » ; « Adrien a fait un live hier, dû 75 € » qui monte
// jusqu'a la fin du mois puis repart a zero, meme chose pour les parrains,
// mais « s'ils n'ont pas d'affiliation ou d'argent dû, ça sert à rien de les
// mentionner » ; les abonnes (newsletter, TikTok...) « d'un jour sur
// l'autre ». « Chaque bloc tient une ligne avec un chiffre et son écart de la
// veille. Le plus simple possible. » Jamais : les couts de pub, le cout de
// l'IA, les coachings, l'activite de l'Academie.
//
// - Argent : le total des ventes des jours couverts (heure de Paris) et le
//   cumul du mois ; une ligne par vente HORS abonnement Live Club (les
//   abonnements sont deja dans les Arrivees) ; une ligne par remboursement et
//   par litige ouvert ou clos dans la fenetre. Pas de vente : la ligne de
//   total seule, avec 0.
// - Du ce mois : une ligne par intervenant ou parrain a qui il est du quelque
//   chose depuis le 1er (le calcul vit dans repartition/serveur.ts et
//   parrainage.ts), avec ce qui s'est ajoute. Personne a 0 : omise ; bloc
//   vide : omis.
// - Audience : une ligne, chaque canal avec son nombre et son ecart depuis le
//   releve precedent. Canal sans releve : omis.
//
// Module PUR (aucun import) : scripts/verifier-liveclub.mjs le charge tel quel.

/** L'abonnement du Live Club : ses ventes sont dans les Arrivees, jamais relistees ici. */
export const OFFRE_LIVE_CLUB_RESUME = 'live-club'

export const TITRE_BLOC_ARGENT = 'Argent'
export const TITRE_BLOC_DUS = 'Dû ce mois'
export const TITRE_BLOC_AUDIENCE = 'Audience'

export type VenteResume = {
  offreId: string | null
  /** Le nom de l'offre (cockpit_offres), sinon le libelle de la source (PayPal), sinon null. */
  offre: string | null
  payeur: string | null
  centimes: number
  devise: string
}

export type RemboursementResume = { offre: string | null; payeur: string | null; centimes: number; devise: string }

export type LitigeResume = {
  genre: 'ouvert' | 'clos'
  /** Le statut Stripe (lost, won, needs_response...). */
  statut: string
  offre: string | null
  payeur: string | null
  centimes: number
  devise: string
}

export type ArgentResume = {
  /** Les ventes des jours couverts (montant positif), toutes offres. */
  ventes: readonly VenteResume[]
  /** Les ventes du 1er du mois au dernier jour couvert, toutes offres. */
  mois: readonly { centimes: number; devise: string }[]
  remboursements: readonly RemboursementResume[]
  litiges: readonly LitigeResume[]
  /** « hier », ou « depuis le 25/11 » (libelleFenetre). */
  fenetre: string
}

export type DuResume = {
  nom: string
  genre: 'lives' | 'parrain'
  /** Lives faits, ou filleuls dus, depuis le 1er. */
  nombre: number
  /** Du depuis le 1er, en centimes. */
  centimes: number
  /** Ce qui s'est ajoute dans la fenetre, en centimes (0 : rien). */
  ajout: number
}

export type CanalAudience = {
  nom: string
  abonnes: number | null
  /** Le releve precedent, ou null (premier releve : le nombre seul). */
  precedent: number | null
  /** Releve hebdomadaire (YouTube) : l'ecart se dit « sur la semaine ». */
  surLaSemaine?: boolean
  /** Aucun releve neuf dans la fenetre (YouTube entre deux semaines) : l'ecart est dit, il ne compte pas comme mouvement. */
  ancien?: boolean
}

/** L'ordre des canaux sur la ligne. */
export const ORDRE_CANAUX = ['Instagram', 'Facebook', 'TikTok', 'YouTube', 'Newsletter'] as const

// ---------------------------------------------------------------------------
// Les jours et les montants
// ---------------------------------------------------------------------------

const FORMAT_JOUR_PARIS = new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Paris', year: 'numeric', month: '2-digit', day: '2-digit' })

/** Le jour de Paris d'un instant ISO, 'YYYY-MM-DD'. */
export function jourParisResume(iso: string): string {
  return FORMAT_JOUR_PARIS.format(new Date(iso))
}

function jourSuivant(jour: string, n = 1): string {
  const d = new Date(`${jour}T12:00:00Z`)
  d.setUTCDate(d.getUTCDate() + n)
  return d.toISOString().slice(0, 10)
}

/**
 * Les jours de Paris que couvre le resume : du jour du repere precedent
 * (inclus) au jour du resume (exclu). Fenetre vide (relance le meme jour) :
 * la veille seule. Au plus 31 jours.
 */
export function joursCouverts(depuisIso: string, jusquaIso: string): string[] {
  const fin = jourParisResume(jusquaIso)
  let j = jourParisResume(depuisIso)
  const jours: string[] = []
  while (j < fin && jours.length < 31) { jours.push(j); j = jourSuivant(j) }
  return jours.length ? jours : [jourSuivant(fin, -1)]
}

/** « hier » pour un seul jour, sinon « depuis le 25/11 ». */
export function libelleFenetre(jours: readonly string[]): string {
  if (jours.length <= 1) return 'hier'
  const j = jours[0]
  return `depuis le ${j.slice(8, 10)}/${j.slice(5, 7)}`
}

/** 125050 -> '1 250,50 €', 25000 -> '250 €' ; une autre devise : '25 USD'. Milliers : espace simple. */
export function montantResume(centimes: number, devise = 'EUR'): string {
  const signe = centimes < 0 ? '-' : ''
  const abs = Math.abs(Math.round(centimes))
  const entier = String(Math.floor(abs / 100)).replace(/\B(?=(\d{3})+(?!\d))/g, ' ')
  const reste = abs % 100
  const d = (devise || 'EUR').toUpperCase()
  return `${signe}${entier}${reste ? `,${String(reste).padStart(2, '0')}` : ''} ${d === 'EUR' ? '€' : d}`
}

/** Un nombre entier avec l'espace des milliers : 1234 -> '1 234'. */
export function nombreResume(n: number): string {
  const signe = n < 0 ? '-' : ''
  return signe + String(Math.abs(Math.round(n))).replace(/\B(?=(\d{3})+(?!\d))/g, ' ')
}

/** Les montants par devise, l'euro d'abord : '478 €', '478 € + 25 USD', '0 €'. */
export function totalParDevise(lignes: readonly { centimes: number; devise: string }[]): string {
  const par = new Map<string, number>()
  for (const l of lignes) {
    const d = (l.devise || 'EUR').toUpperCase()
    par.set(d, (par.get(d) ?? 0) + l.centimes)
  }
  const autres = [...par].filter(([d, c]) => d !== 'EUR' && c !== 0).sort(([a], [b]) => a.localeCompare(b))
  const eur = par.get('EUR') ?? 0
  const morceaux = eur !== 0 || autres.length === 0 ? [montantResume(eur, 'EUR')] : []
  return [...morceaux, ...autres.map(([d, c]) => montantResume(c, d))].join(' + ')
}

/**
 * Les ventes (montant positif) qui ne sont pas annulees par un mouvement
 * inverse du meme jour, de la meme source, du meme montant et de la meme
 * devise. PayPal (28/11) : une conversion de devise ou un essai rembourse
 * aussitot donne une ligne +25 USD et une ligne -25 USD le meme jour, qui ne
 * sont pas une vente. Chaque ligne negative n'annule qu'une ligne positive.
 */
export function ventesSansAllerRetour<T extends { source: string | null; devise: string; jour: string; centimes: number }>(lignes: readonly T[]): T[] {
  const cle = (l: T, c: number) => `${l.source ?? ''}|${(l.devise || 'EUR').toUpperCase()}|${l.jour}|${c}`
  const inverses = new Map<string, number>()
  for (const l of lignes) if (l.centimes < 0) inverses.set(cle(l, -l.centimes), (inverses.get(cle(l, -l.centimes)) ?? 0) + 1)
  const gardees: T[] = []
  for (const l of lignes) {
    if (l.centimes <= 0) continue
    const k = cle(l, l.centimes)
    const n = inverses.get(k) ?? 0
    if (n > 0) { inverses.set(k, n - 1); continue }
    gardees.push(l)
  }
  return gardees
}

/** '+5', '0', '-2'. */
export function ecart(n: number): string {
  return n > 0 ? `+${nombreResume(n)}` : nombreResume(n)
}

// ---------------------------------------------------------------------------
// Les blocs
// ---------------------------------------------------------------------------

const quoi = (offre: string | null) => offre?.trim() || 'Vente sans offre reconnue'
const qui = (payeur: string | null) => payeur?.trim() || 'payeur inconnu'

function libelleLitige(l: LitigeResume): string {
  if (l.genre === 'ouvert') return 'Litige ouvert'
  const s = l.statut.toLowerCase()
  if (s === 'lost') return 'Litige clos, perdu'
  if (s === 'won') return 'Litige clos, gagné'
  return 'Litige clos'
}

/** Le bloc Argent : la ligne de total, toujours ; puis les ventes hors Live Club, les remboursements et les litiges. */
export function blocArgent(a: ArgentResume): { texte: string; mouvement: boolean } {
  const n = a.ventes.length
  const total = `Ventes : ${n} ${a.fenetre}, ${totalParDevise(a.ventes)} ; ${totalParDevise(a.mois)} depuis le 1er`
  const lignes = [
    ...a.ventes.filter(v => v.offreId !== OFFRE_LIVE_CLUB_RESUME)
      .map(v => `- ${quoi(v.offre)} : ${qui(v.payeur)}, ${montantResume(v.centimes, v.devise)}`),
    ...a.remboursements.map(r => `- Remboursement : ${quoi(r.offre)}, ${qui(r.payeur)}, ${montantResume(r.centimes, r.devise)}`),
    ...a.litiges.map(l => `- ${libelleLitige(l)} : ${quoi(l.offre)}, ${qui(l.payeur)}, ${montantResume(l.centimes, l.devise)}`),
  ]
  return {
    texte: [TITRE_BLOC_ARGENT, total, ...lignes].join('\n'),
    mouvement: n > 0 || a.remboursements.length > 0 || a.litiges.length > 0,
  }
}

function ligneDu(d: DuResume, fenetre: string): string {
  const nombre = d.genre === 'lives'
    ? `${d.nombre} live${d.nombre > 1 ? 's' : ''}`
    : `${d.nombre} filleul${d.nombre > 1 ? 's' : ''}`
  const ajout = d.ajout === 0 ? '' : ` (${d.ajout > 0 ? '+' : ''}${montantResume(d.ajout)} ${fenetre})`
  return `- ${d.nom} : ${nombre}, ${montantResume(d.centimes)} à date${ajout}`
}

/** Le bloc Du ce mois, ou null si personne n'a rien de du. */
export function blocDus(dus: readonly DuResume[], fenetre: string): { texte: string; mouvement: boolean } | null {
  const garde = dus.filter(d => d.centimes > 0)
  if (garde.length === 0) return null
  const tries = [...garde].sort((a, b) => (a.genre === b.genre ? a.nom.localeCompare(b.nom) : a.genre === 'lives' ? -1 : 1))
  return {
    texte: [TITRE_BLOC_DUS, ...tries.map(d => ligneDu(d, fenetre))].join('\n'),
    mouvement: garde.some(d => d.ajout !== 0),
  }
}

/** Le bloc Audience (une ligne), ou null si aucun canal n'a de releve. Un nombre a 0 ou moins = pas de releve. */
export function blocAudience(canaux: readonly CanalAudience[]): { texte: string; mouvement: boolean } | null {
  const rang = (nom: string) => { const i = (ORDRE_CANAUX as readonly string[]).indexOf(nom); return i < 0 ? 99 : i }
  const lus = canaux.filter(c => typeof c.abonnes === 'number' && Number.isFinite(c.abonnes) && c.abonnes > 0)
    .sort((a, b) => rang(a.nom) - rang(b.nom))
  if (lus.length === 0) return null
  let mouvement = false
  const morceaux = lus.map(c => {
    const n = c.abonnes as number
    const p = typeof c.precedent === 'number' && Number.isFinite(c.precedent) && c.precedent > 0 ? c.precedent : null
    if (p === null) return `${c.nom} ${nombreResume(n)}`
    if (n !== p && !c.ancien) mouvement = true
    return `${c.nom} ${nombreResume(n)} (${ecart(n - p)}${c.surLaSemaine ? ' sur la semaine' : ''})`
  })
  return { texte: `${TITRE_BLOC_AUDIENCE}\nAbonnés : ${morceaux.join(', ')}`, mouvement }
}

/** Les blocs de tete dans l'ordre (Argent, Du ce mois, Audience) ; un bloc null (illisible ou vide) est omis. */
export function composerEntete(o: {
  argent: ArgentResume | null
  dus: readonly DuResume[] | null
  audience: readonly CanalAudience[] | null
  /** « hier » ou « depuis le 25/11 » (libelleFenetre) ; par defaut celui du bloc Argent. */
  fenetre?: string
}): { blocs: string[]; mouvement: boolean } {
  const fenetre = o.fenetre ?? o.argent?.fenetre ?? 'hier'
  const blocs = [
    o.argent ? blocArgent(o.argent) : null,
    o.dus ? blocDus(o.dus, fenetre) : null,
    o.audience ? blocAudience(o.audience) : null,
  ].filter((b): b is { texte: string; mouvement: boolean } => b !== null)
  return { blocs: blocs.map(b => b.texte), mouvement: blocs.some(b => b.mouvement) }
}

// ---------------------------------------------------------------------------
// Les releves lus au matin (Kit, TikTok)
// ---------------------------------------------------------------------------

/**
 * Le nombre d'abonnes d'une page publique TikTok : le followerCount des
 * statistiques du compte (userInfo.stats) dans le JSON embarque. null si
 * absent (page de verification, compte introuvable, format change).
 */
export function abonnesTikTokDe(html: string): number | null {
  if (typeof html !== 'string' || !html) return null
  const debut = html.indexOf('"userInfo"')
  if (debut < 0) return null
  const m = html.slice(debut).match(/"stats":\{[^}]*?"followerCount":(\d+)/)
  if (!m) return null
  const n = Number(m[1])
  return Number.isSafeInteger(n) && n >= 0 ? n : null
}

/** Le total des abonnes actifs d'une reponse Kit v4 (include_total_count), ou null. */
export function totalKitDe(json: unknown): number | null {
  const p = (json as { pagination?: { total_count?: unknown } } | null)?.pagination
  const n = typeof p?.total_count === 'number' ? p.total_count : Number.NaN
  return Number.isSafeInteger(n) && n >= 0 ? n : null
}
