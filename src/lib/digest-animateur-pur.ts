// (05/12/2026, Brice) LE POINT DU MATIN D'UN COMPTE DU NIVEAU ANIMATEUR, partie PURE (aucune base,
// aucun reseau : scripts/verifier-digest-animateur.mjs l'importe tel quel avec Node 22).
//
// Ce n'est pas un digest « pour Adrien » : c'est celui de TOUT compte du niveau animateur
// (cockpit_niveaux, hors cockpit_allowlist) qui a un compte Agent AOK. Il ne dit que ce que son
// espace montre deja :
//   - ses lives comptes du mois (espace_mon_mois), et ceux d'hier ;
//   - ses gains du mois, a lui (espace_mon_mois : du_lives et du_affiliations, l'ecran Revenus) ;
//   - ses filleuls du mois (espace_mon_mois : affiliations), et les nouveaux depuis hier ;
//   - les fils du support qui attendent un humain (la vue cockpit_support_threads, ouverte a son
//     niveau), avec le nom du membre et la reference courte du fil, SANS AUCUN montant.
// Jamais l'argent de la societe : ni Argent, ni Dû ce mois, ni Audience. Le garde-fou
// (controlerDigest) refuse tout texte qui en porte la trace, ou un montant qui ne vient pas de ses
// propres gains.
//
// Les membres A CONTACTER n'y sont pas : son niveau ne les voit pas dans son espace
// (cockpit_membres_risque n'est pas ouverte au niveau animateur).

/** Le marqueur de l'historique de l'agent : une question posee sous le point du matin s'y rapporte. */
export const MARQUEUR_DIGEST_HISTORIQUE = "[système] Point du matin de ton espace, envoyé automatiquement par Agent AOK (ce n'est pas une question)."

/** Au plus tant de fils nommes ; au-dela, un compte. */
export const MAX_FILS_NOMMES = 8

/** Le debut de la seule ligne qui a le droit de porter un montant. */
export const PREFIXE_GAINS = 'Tes gains'

export type FilAttente = { ref: string; nom: string | null }

export type MonMois = {
  mois: string
  nbLives: number
  joursLives: string[]
  duLives: number
  duAffiliations: number
  filleuls: { le: string | null }[]
}

export type DonneesDigest = {
  /** Le jour de Paris de l'envoi (AAAA-MM-JJ). */
  jour: string
  /** La veille, jour de Paris (AAAA-MM-JJ). */
  veille: string
  monMois: MonMois | null
  fils: FilAttente[]
}

const num = (v: unknown): number => {
  const n = typeof v === 'number' ? v : typeof v === 'string' ? Number(v) : NaN
  return Number.isFinite(n) ? n : 0
}

/** Le jour de Paris d'un instant (AAAA-MM-JJ). */
export function jourDeParis(d: Date): string {
  const parts = new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Paris', year: 'numeric', month: '2-digit', day: '2-digit' }).formatToParts(d)
  const v = (t: string) => parts.find(p => p.type === t)?.value ?? ''
  return `${v('year')}-${v('month')}-${v('day')}`
}

/** Le jour d'avant (calendrier), AAAA-MM-JJ. */
export function jourAvant(jour: string): string {
  const t = Date.parse(`${jour}T12:00:00Z`)
  return new Date(t - 86_400_000).toISOString().slice(0, 10)
}

/**
 * Le mois du point : celui de la VEILLE. Le 1er du mois, il dit donc le mois qui vient de finir
 * (le mois en cours n'a encore rien) ; les autres jours, le mois en cours.
 */
export function moisDuPoint(veille: string): string {
  return veille.slice(0, 7)
}

/** La reponse de espace_mon_mois, lue sans confiance : tout champ inattendu vaut zero ou vide. */
export function lireMonMois(json: unknown): MonMois | null {
  if (!json || typeof json !== 'object' || Array.isArray(json)) return null
  const o = json as Record<string, unknown>
  const mois = typeof o.mois === 'string' && /^\d{4}-\d{2}$/.test(o.mois) ? o.mois : null
  if (!mois) return null
  let nbLives = 0
  const joursLives: string[] = []
  for (const l of Array.isArray(o.lives) ? o.lives : []) {
    if (!l || typeof l !== 'object') continue
    const x = l as Record<string, unknown>
    nbLives += Math.max(0, Math.trunc(num(x.lives)))
    for (const j of Array.isArray(x.jours) ? x.jours : []) {
      if (typeof j === 'string' && /^\d{4}-\d{2}-\d{2}/.test(j)) joursLives.push(j.slice(0, 10))
    }
  }
  const filleuls: { le: string | null }[] = []
  for (const a of Array.isArray(o.affiliations) ? o.affiliations : []) {
    if (!a || typeof a !== 'object') continue
    const le = (a as Record<string, unknown>).le
    filleuls.push({ le: typeof le === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(le) ? le : null })
  }
  return {
    mois, nbLives, joursLives,
    duLives: Math.max(0, num(o.du_lives)),
    duAffiliations: Math.max(0, num(o.du_affiliations)),
    filleuls,
  }
}

/** Un montant a lui, en euros : 225 €, 40,50 €. */
export function montantTexte(n: number): string {
  const entier = Math.abs(n - Math.round(n)) < 0.005
  return `${new Intl.NumberFormat('fr-FR', {
    minimumFractionDigits: entier ? 0 : 2, maximumFractionDigits: entier ? 0 : 2,
  }).format(entier ? Math.round(n) : n)} €`
}

/**
 * Le nom d'un membre tel qu'il part dans le point : lettres, espaces, apostrophe, trait d'union,
 * point, @ et _ seulement. Aucun chiffre (jamais rien qui ressemble a un montant a cote d'un nom),
 * aucun lien, 40 caracteres au plus. Vide = « Un membre ».
 */
export function nomPropre(nom: string | null | undefined): string {
  const brut = typeof nom === 'string' ? nom : ''
  const propre = brut.normalize('NFC').replace(/[^\p{L}\p{M} '’.@_-]/gu, ' ').replace(/\s+/g, ' ').trim().slice(0, 40)
    .replace(/^[\s'’._-]+|[\s'’._-]+$/g, '')
  return /\p{L}/u.test(propre) ? propre : 'Un membre'
}

function nomDuMois(mois: string): string {
  const d = new Date(`${mois}-15T12:00:00Z`)
  return new Intl.DateTimeFormat('fr-FR', { month: 'long', timeZone: 'UTC' }).format(d)
}

function jourEnClair(jour: string): string {
  const d = new Date(`${jour}T12:00:00Z`)
  return new Intl.DateTimeFormat('fr-FR', { weekday: 'long', day: 'numeric', month: 'long', timeZone: 'UTC' }).format(d)
}

const pluriel = (n: number, un: string, plusieurs: string) => (n > 1 ? plusieurs : un)

export type Composition = { texte: string | null; montants: number[] }

/**
 * Le texte du point, ou null s'il n'y a rien du tout a dire. `montants` : les seuls montants que
 * le texte a le droit de porter (ses gains), pour le garde-fou.
 */
export function composerDigestAnimateur(d: DonneesDigest): Composition {
  const blocs: string[][] = []
  const montants: number[] = []
  const m = d.monMois
  if (m) {
    const nomMois = nomDuMois(m.mois)
    const chiffres: string[] = []
    if (m.nbLives > 0) {
      const hier = m.joursLives.filter(j => j === d.veille).length
      chiffres.push(`Tes lives de ${nomMois} : ${m.nbLives} ${pluriel(m.nbLives, 'compté', 'comptés')}${hier > 0 ? `, dont ${hier} hier` : ''}.`)
    }
    const total = Math.round((m.duLives + m.duAffiliations) * 100) / 100
    if (total > 0) {
      montants.push(total, m.duLives, m.duAffiliations)
      const detail = m.duLives > 0 && m.duAffiliations > 0
        ? ` (lives ${montantTexte(m.duLives)}, filleuls ${montantTexte(m.duAffiliations)})`
        : m.duLives > 0 ? ', pour tes lives' : ', pour tes filleuls'
      chiffres.push(`${PREFIXE_GAINS} de ${nomMois} : ${montantTexte(total)}${detail}.`)
    }
    if (m.filleuls.length > 0) {
      const nouveaux = m.filleuls.filter(f => f.le !== null && f.le >= d.veille).length
      chiffres.push(`Tes filleuls de ${nomMois} : ${m.filleuls.length}${nouveaux > 0 ? `, dont ${nouveaux} ${pluriel(nouveaux, 'nouveau', 'nouveaux')} depuis hier` : ''}.`)
    }
    if (chiffres.length > 0) blocs.push(chiffres)
  }

  const fils = d.fils.filter(f => /^fil [0-9a-f]{8}$/.test(f.ref))
  if (fils.length > 0) {
    const support = [`Support : ${fils.length} ${pluriel(fils.length, 'fil attend', 'fils attendent')} un humain.`]
    for (const f of fils.slice(0, MAX_FILS_NOMMES)) support.push(`${nomPropre(f.nom)}, ${f.ref}`)
    const reste = fils.length - MAX_FILS_NOMMES
    if (reste > 0) support.push(`Et ${reste} ${pluriel(reste, 'autre', 'autres')} dans l'écran Support.`)
    support.push(`Pour répondre : « ${fils[0].ref} : ta réponse ».`)
    blocs.push(support)
  }

  if (blocs.length === 0) return { texte: null, montants: [] }
  const texte = [`Ton point du matin, ${jourEnClair(d.jour)}.`, ...blocs.map(b => b.join('\n'))].join('\n\n')
  return { texte, montants }
}

export type Controle = { ok: true } | { ok: false; raison: string }

/** Le tiret demi-cadratin et le cadratin, ecrits par leur code (jamais tels quels dans le code). */
export const TIRETS_LONGS = new RegExp(`[${String.fromCharCode(0x2013, 0x2014)}]`)

const MONTANT = /(\d[\d   .,]*)\s?€/g
const sansEspaces = (s: string) => s.replace(/[\s  ]/g, '')

/**
 * LE GARDE-FOU : refuse (rien ne part) un texte qui porte un bloc de la societe (Audience,
 * Dû ce mois, Argent en titre), un tiret cadratin ou demi-cadratin, plus d'un lien, un montant
 * hors de la ligne de ses gains ou qui n'est pas un de ses montants, un montant en EUR, euros ou
 * dollars, ou un chiffre sur la ligne d'un nom. La raison est un code, jamais un extrait du texte.
 */
export function controlerDigest(texte: string, montantsAutorises: readonly number[]): Controle {
  if (/audience/i.test(texte)) return { ok: false, raison: 'bloc_audience' }
  if (/d[ûu]\s+ce\s+mois/i.test(texte)) return { ok: false, raison: 'bloc_du_ce_mois' }
  if (/^\s*\W*\s*argent\b/im.test(texte)) return { ok: false, raison: 'bloc_argent' }
  if (TIRETS_LONGS.test(texte)) return { ok: false, raison: 'tiret_long' }
  const liens = (texte.match(/https?:\/\/|\bt\.me\/|\bwww\./gi) ?? []).length
  if (liens > 1) return { ok: false, raison: 'liens' }
  if (/\d\s?(eur\b|euros?\b|\$|usd\b)|\$\s?\d/i.test(texte)) return { ok: false, raison: 'devise' }
  const permis = new Set(montantsAutorises.filter(n => n > 0).map(n => sansEspaces(montantTexte(n))))
  for (const ligne of texte.split('\n')) {
    const trouves = [...ligne.matchAll(MONTANT)]
    if (trouves.length > 0 && !ligne.startsWith(PREFIXE_GAINS)) return { ok: false, raison: 'montant_hors_gains' }
    for (const t of trouves) {
      if (!permis.has(sansEspaces(t[0]))) return { ok: false, raison: 'montant_inconnu' }
    }
    if (/\bfil [0-9a-f]{8}\b/.test(ligne) && !ligne.startsWith('Pour répondre')) {
      if (/[\d€]/.test(ligne.replace(/\bfil [0-9a-f]{8}\b/g, ''))) return { ok: false, raison: 'chiffre_pres_d_un_nom' }
    }
  }
  return { ok: true }
}

/** Les deux lignes de l'historique de sa conversation avec l'agent (un rejeu n'entre pas deux fois). */
export function entreesHistoriqueDigest(texte: string, jour: string): { role: 'user' | 'assistant'; content: string; id: string }[] {
  return [
    { role: 'user', content: MARQUEUR_DIGEST_HISTORIQUE, id: `digest-animateur-${jour}` },
    { role: 'assistant', content: texte, id: `digest-animateur-${jour}-texte` },
  ]
}
