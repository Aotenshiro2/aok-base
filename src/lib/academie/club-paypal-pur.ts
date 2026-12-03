// Le 10% Club paye par PayPal, sans reseau ni base (29/10/2026). Testable
// seul (scripts/verifier-club-paypal.mjs) : aucun import.
//
// Decision de Brice : on garde PayPal pour la formation complete (PayPal
// propose le 4x et avance l'argent, Stripe non). Mais le paiement passe
// desormais par notre serveur (plan de l'academie, section 6, point 6) :
// commande creee et capturee par le journal (Orders v2), puis l'acces
// « formation-complete » s'ouvre tout seul et un email part.
//
// - customIdDe / lireCustomId : le titulaire de l'acces, porte par la
//   commande (u:<uuid> si le compte est connecte, e:<email> sinon) ;
// - decisionCommande : qui peut creer une commande (vente ouverte ou essai admin) ;
// - montantAttendu : 1 EUR en essai, le prix de l'offre sinon ;
// - corpsCommande : le corps de POST /v2/checkout/orders ;
// - lireCommande / etatCapture : ce qu'une commande PayPal relue ouvre ;
// - cleIdempotence : la reference unique de l'acces et l'en-tete PayPal-Request-Id ;
// - noteAcces, modeleEmailClub, htmlEmailClub, texteEmailClub : la trace et l'email ;
// - offrePayPal, offreDeReference, prixCommande, titulaireDe : quelle offre, quel prix, a qui ;
// - modeleEmailCoaching, texteAlerteCoaching, texteAlerteNonNote : le coaching de 8 h ;
// - modeleEmailModule, lienModulePayPal : un module de l'academie (Smart Money Technique).
//
// 08/11/2026 : la meme mecanique vend aussi le coaching de 8 h propose sur
// /merci, juste apres l'achat du Club (PLAN-UPSELL.md, section 7, decide par
// Brice le 08/11). Une seule mecanique pour les deux : OFFRES_PAYPAL dit ce
// qui change d'une offre a l'autre (slug en base, reference_id, prix a
// defaut, case de renonciation), la page dit quelle offre elle vend
// (offrePayPal), et la capture relit l'offre dans la commande PayPal
// (offreDeReference), jamais dans le corps de la requete.
//
// 14/11/2026 (go de Brice) : un module de l'academie se vend aussi par ce
// tunnel, a cote du bouton carte (Stripe) de sa page. Premier module :
// Smart Money Technique (module la-formation-complete, offre
// module-la-formation-complete, 1 500 EUR en base). Une offre de module porte
// `module` (le module ouvert, son nom public) : la capture pose l'acces sur
// l'offre, puis l'email d'un achat de module (modeleEmailModule). Les parties
// 1 et 2 s'ajouteront de la meme facon, une ligne dans OFFRES_PAYPAL chacune.
//
// 15/11/2026 (go de Brice, « 850 en separe ») : les deux parties de Smart
// Money Technique se vendent aussi seules, chacune par son offre
// (module-la-formation-complete-partie-1 et -partie-2, convention
// module-<module>-partie-<n>, une section du module chacune). Meme mecanique
// que le module : prix lu en base SEULEMENT (aucun defaut), case de
// renonciation, une variable de vente publique par partie, fermee par defaut.
// L'acces est pose sur l'offre de la partie : c'est elle qui n'ouvre que sa
// section (academie_offre_contenus.section_id).

/** L'offre que vend /club : la formation complete (17 modules, Masterclass a part). */
export const OFFRE_CLUB = 'formation-complete'

/** L'offre du coaching de 8 h (academie_offres.slug, migration 20261108235500). */
export const OFFRE_COACHING = 'coaching-8h'

/** L'offre du module Smart Money Technique vendu seul (academie_offres.slug, deja en base le 14/11). */
export const OFFRE_SMT = 'module-la-formation-complete'

/** Les parties de Smart Money Technique vendues seules (15/11/2026) : une section du module chacune. */
export const OFFRE_SMT_PARTIE_1 = 'module-la-formation-complete-partie-1'
export const OFFRE_SMT_PARTIE_2 = 'module-la-formation-complete-partie-2'

/**
 * (30/11/2026, go de Brice) La formation complete AVEC le pack coaching de 8 h
 * (2 999 EUR en base, migration 20261130200000 du workspace). Une offre qui
 * en regroupe deux : la capture pose l'acces sur formation-complete (tout ce
 * qu'ouvre un achat du Club, a l'identique) et le pack sur coaching-8h (une
 * ligne de plus, comme un achat du pack), dans la meme ecriture.
 */
export const OFFRE_FORMATION_COACHING = 'formation-complete-coaching'

/** L'ouverture de sa vente publique : le 01/12/2026 a 0 h, heure de Paris. Avant, seul l'essai admin passe. */
export const OUVERTURE_FORMATION_COACHING = '2026-11-30T23:00:00.000Z'

/** Le prix public si la base n'en donne pas (academie_offres.prix_eur). */
export const PRIX_CLUB_DEFAUT_EUR = 1999

/** L'achat test de Brice, rembourse ensuite. */
export const PRIX_ESSAI_EUR = 1

/** purchase_units[0].reference_id : seules ces commandes sont relues comme des achats du 10% Club. */
export const REFERENCE_PUBLIQUE = 'club-10'
export const REFERENCE_ESSAI = 'club-10-essai'

export const DESCRIPTION_COMMANDE = '10% Club - formation complète AO Knowledge'

// ---------------------------------------------------------------------------
// Les offres vendues par ce tunnel PayPal
// ---------------------------------------------------------------------------

export type CleOffre = 'club' | 'coaching' | 'smt' | 'smt-partie-1' | 'smt-partie-2' | 'formation-coaching'

/** Le module qu'ouvre une offre de module : son slug (l'adresse) et son nom public (l'email). */
export type ModulePayPal = { slug: string; titre: string }

export type OffrePayPal = {
  cle: CleOffre
  /** academie_offres.slug : la ligne academie_acces de l'achat pointe sur cette offre. */
  slug: string
  /** Le nom dans la note de l'achat et les alertes de l'equipe. */
  nom: string
  /** Le prix si la base n'en donne pas. null : l'offre DOIT etre en base pour se vendre (migration d'abord). */
  prixDefautEur: number | null
  /** purchase_units[0].reference_id, vente publique puis essai admin a 1 EUR. */
  reference: string
  referenceEssai: string
  /** purchase_units[0].description, vue par l'acheteur chez PayPal (127 caracteres au plus). */
  description: string
  /** Prefixe de l'en-tete PayPal-Request-Id de la capture. */
  prefixeCapture: string
  /**
   * La case « acces immediat, je renonce a la retractation » est exigee
   * avant la commande (contenu numerique ouvert tout de suite). Le coaching
   * se livre en seances, plus tard : pas de case, le droit de retractation
   * reste entier.
   */
  renonciation: boolean
  /**
   * Une offre de module (14/11/2026) : le module ouvert par l'achat. La
   * capture envoie alors l'email d'un achat de module (modeleEmailModule),
   * pas celui du 10% Club. Absent : le Club ou le coaching.
   */
  module?: ModulePayPal
  /**
   * (20/11/2026) Le reference_id d'une commande au tarif membre (prix-membre-pur.ts) :
   * pose par la route commande seulement, relu a la capture, qui reverifie le
   * membre et la fenetre du tarif au moment de la commande. Absent : pas de
   * tarif membre pour cette offre.
   */
  referenceMembre?: string
  /**
   * (30/11/2026) Une offre qui en regroupe deux. `slug` reste l'offre vendue
   * (son prix en base, verifie avant la capture) ; la capture pose l'acces sur
   * `acces` (le meme qu'un achat de cette offre-la) et le pack sur `pack` (la
   * ligne d'un achat du pack : Mon coaching, le suivi des heures), en une
   * seule ecriture. Le montant paye n'est porte qu'une fois, sur `acces`.
   */
  regroupe?: { acces: string; pack: string }
  /**
   * (30/11/2026) La vente publique ne s'ouvre pas avant cette date (ISO),
   * variable de vente posee ou non (venteOuverteA). L'essai admin passe avant.
   */
  ouvertureLe?: string
}

export const OFFRES_PAYPAL: Record<CleOffre, OffrePayPal> = {
  club: {
    cle: 'club',
    slug: OFFRE_CLUB,
    nom: '10% Club',
    prixDefautEur: PRIX_CLUB_DEFAUT_EUR,
    reference: REFERENCE_PUBLIQUE,
    referenceEssai: REFERENCE_ESSAI,
    description: DESCRIPTION_COMMANDE,
    prefixeCapture: 'club10-capture-',
    renonciation: true,
  },
  coaching: {
    cle: 'coaching',
    slug: OFFRE_COACHING,
    nom: 'Coaching 8 h',
    prixDefautEur: null,
    reference: 'coaching-8h',
    referenceEssai: 'coaching-8h-essai',
    description: 'Coaching individuel 8 h avec Brice - AO Knowledge',
    prefixeCapture: 'coaching8h-capture-',
    renonciation: false,
  },
  // Smart Money Technique vendu seul (14/11/2026). Prix lu en base SEULEMENT
  // (aucun defaut) ; le nom public est celui-ci, la base titre encore le
  // module « La Formation complete ».
  smt: {
    cle: 'smt',
    slug: OFFRE_SMT,
    nom: 'Smart Money Technique',
    prixDefautEur: null,
    reference: 'module-smt',
    referenceEssai: 'module-smt-essai',
    description: 'Module Smart Money Technique - AO Knowledge',
    prefixeCapture: 'smt-capture-',
    renonciation: true,
    module: { slug: 'la-formation-complete', titre: 'Smart Money Technique' },
  },
  // Une partie de Smart Money Technique vendue seule (15/11/2026). Prix lu en
  // base seulement ; l'acces s'ouvre sur l'offre de la partie (sa section).
  'smt-partie-1': {
    cle: 'smt-partie-1',
    slug: OFFRE_SMT_PARTIE_1,
    nom: 'Smart Money Technique, partie 1',
    prixDefautEur: null,
    reference: 'module-smt-partie-1',
    referenceEssai: 'module-smt-partie-1-essai',
    description: 'Smart Money Technique, partie 1 (épisodes 0 à 19) - AO Knowledge',
    prefixeCapture: 'smt-p1-capture-',
    renonciation: true,
    module: { slug: 'la-formation-complete', titre: 'Smart Money Technique, partie 1' },
  },
  'smt-partie-2': {
    cle: 'smt-partie-2',
    slug: OFFRE_SMT_PARTIE_2,
    nom: 'Smart Money Technique, partie 2',
    prixDefautEur: null,
    reference: 'module-smt-partie-2',
    referenceEssai: 'module-smt-partie-2-essai',
    description: 'Smart Money Technique, partie 2 (épisodes 20 à 39) - AO Knowledge',
    prefixeCapture: 'smt-p2-capture-',
    renonciation: true,
    module: { slug: 'la-formation-complete', titre: 'Smart Money Technique, partie 2' },
    // Black Friday 2026 : la partie 2 au tarif membre du Live Club (offre ...-partie-2-membres-bf en base).
    referenceMembre: 'module-smt-partie-2-membre',
  },
  // La formation complete avec le pack coaching de 8 h (30/11/2026). Prix lu
  // en base SEULEMENT (2 999) ; case de renonciation exigee (la formation
  // s'ouvre tout de suite, le coaching se livre ensuite en seances) ; vente
  // publique pas avant le 01/12/2026 a 0 h (Paris).
  'formation-coaching': {
    cle: 'formation-coaching',
    slug: OFFRE_FORMATION_COACHING,
    nom: 'Formation complete + coaching 8 h',
    prixDefautEur: null,
    reference: 'formation-coaching-8h',
    referenceEssai: 'formation-coaching-8h-essai',
    description: '10% Club - formation complète et 8 h de coaching avec Brice - AO Knowledge',
    prefixeCapture: 'formcoach-capture-',
    renonciation: true,
    regroupe: { acces: OFFRE_CLUB, pack: OFFRE_COACHING },
    ouvertureLe: OUVERTURE_FORMATION_COACHING,
  },
}

/**
 * La date d'ouverture de l'offre est-elle passee a `quand` ? Toujours vrai
 * pour une offre sans date. Une date illisible ferme (jamais d'ouverture par
 * erreur).
 */
export function venteOuverteA(offre: OffrePayPal, quand: Date): boolean {
  if (!offre.ouvertureLe) return true
  const t = Date.parse(offre.ouvertureLe)
  return Number.isFinite(t) && Number.isFinite(quand.getTime()) && quand.getTime() >= t
}

/**
 * La vente publique d'une offre : sa variable (« 1 ») ET sa date d'ouverture
 * passee. La variable peut donc se poser a l'avance : la vente s'ouvre seule
 * a l'heure dite, sans redeploiement. L'essai admin ne passe pas par ici.
 */
export function ventePubliqueDe(offre: OffrePayPal, variable: string | undefined, maintenant: Date): boolean {
  return variable?.trim() === '1' && venteOuverteA(offre, maintenant)
}

/** La reference de la ligne du pack d'une offre regroupee : celle de la commande, suffixee (l'index unique la veut distincte). */
export const referencePack = (orderId: string) => `${orderId.toUpperCase()}-COACHING`

/**
 * L'offre demandee par la page : absente = le 10% Club (les pages d'avant le
 * 08/11 n'envoient rien), sinon une cle de OFFRES_PAYPAL ('club', 'coaching',
 * 'smt', 'smt-partie-1', 'smt-partie-2'), sinon null (la route rend 400).
 */
export function offrePayPal(v: unknown): OffrePayPal | null {
  if (v === undefined || v === null) return OFFRES_PAYPAL.club
  if (typeof v !== 'string' || !Object.prototype.hasOwnProperty.call(OFFRES_PAYPAL, v)) return null
  return OFFRES_PAYPAL[v as CleOffre]
}

/** L'offre et le mode essai portes par un reference_id relu chez PayPal, ou null (pas une commande de ce tunnel). */
export function offreDeReference(v: unknown): { offre: OffrePayPal; essai: boolean; membre?: true } | null {
  for (const offre of Object.values(OFFRES_PAYPAL)) {
    if (v === offre.reference) return { offre, essai: false }
    if (v === offre.referenceEssai) return { offre, essai: true }
    // (20/11/2026) Une commande au tarif membre : la capture reverifie le membre et la fenetre.
    if (offre.referenceMembre && v === offre.referenceMembre) return { offre, essai: false, membre: true }
  }
  return null
}

/** custom_id : 127 caracteres au plus chez PayPal, prefixe compris. */
export const MAX_CUSTOM_ID = 127

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

/** L'identifiant d'une commande ou d'une capture PayPal (17 caracteres en pratique). */
export const estIdPayPal = (v: unknown): v is string => typeof v === 'string' && /^[A-Z0-9]{10,40}$/i.test(v)

/**
 * L'email d'un acheteur sans compte : minuscules, sans espaces, forme
 * raisonnable, assez court pour tenir dans custom_id avec son prefixe « e: ».
 */
export function emailClub(v: unknown): string | null {
  if (typeof v !== 'string') return null
  const e = v.trim().toLowerCase()
  if (e.length < 6 || e.length > MAX_CUSTOM_ID - 2) return null
  if (!/^[^\s@<>()[\]\\,;:"]+@[^\s@<>()[\]\\,;:"]+\.[a-z]{2,}$/.test(e)) return null
  return e
}

export type Titulaire = { userId: string; email?: undefined } | { email: string; userId?: undefined }

/**
 * A qui se rattache l'achat : le compte du jeton d'abord (l'email du corps
 * est alors ignore), sinon l'email envoye par la page. Sur /merci, c'est
 * l'email de l'achat du 10% Club que la page a garde (ou celui que l'acheteur
 * tape) : le coaching se rattache ainsi a la meme personne que le Club.
 * null : ni compte ni email valable (la route rend 400 'email').
 */
export function titulaireDe(p: { userId: string | null; email: unknown }): Titulaire | null {
  if (p.userId && UUID.test(p.userId)) return { userId: p.userId.toLowerCase() }
  const email = emailClub(p.email)
  return email ? { email } : null
}

/** Le custom_id de la commande : le compte connecte d'abord, sinon l'email tape. */
export function customIdDe(t: Titulaire): string {
  if (t.userId) return `u:${t.userId.toLowerCase()}`
  return `e:${t.email}`
}

/** Le titulaire lu dans un custom_id, ou null s'il n'est pas de nous. */
export function lireCustomId(v: unknown): Titulaire | null {
  if (typeof v !== 'string' || v.length > MAX_CUSTOM_ID) return null
  if (v.startsWith('u:') && UUID.test(v.slice(2))) return { userId: v.slice(2).toLowerCase() }
  if (v.startsWith('e:')) {
    const email = emailClub(v.slice(2))
    return email && email === v.slice(2) ? { email } : null
  }
  return null
}

/**
 * (03/12/2026) L'origine marketing d'une commande : les UTM de la premiere
 * visite que le site a gardes (src/lib/utm.ts du site v3, seulement apres
 * l'accord de mesure d'audience). Ils ne vont PAS dans custom_id (le
 * titulaire, relu a la capture) : la route de la commande les note dans
 * academie_commandes_origine, reliee a l'achat par l'identifiant de la
 * commande (academie_acces.reference = order_id).
 */
export const NOMS_UTM = ['utm_source', 'utm_medium', 'utm_campaign', 'utm_term', 'utm_content'] as const
export type Utm = Partial<Record<(typeof NOMS_UTM)[number], string>>

/** Meme regle que le site (et que Stripe) : lettres, chiffres, tiret, souligne ; 150 caracteres au plus. */
function valeurUtm(v: unknown): string | null {
  if (typeof v !== 'string') return null
  const t = v.trim().replace(/[^A-Za-z0-9_-]+/g, '_').slice(0, 150)
  return t && /[A-Za-z0-9]/.test(t) ? t : null
}

/** Les UTM lus dans le corps de la commande, ou null (absents, illisibles ou vides). Tout autre champ est ignore. */
export function utmCommande(v: unknown): Utm | null {
  if (!v || typeof v !== 'object' || Array.isArray(v)) return null
  const o = v as Record<string, unknown>
  const u: Utm = {}
  for (const n of NOMS_UTM) {
    const x = valeurUtm(o[n])
    if (x) u[n] = x
  }
  return Object.keys(u).length ? u : null
}

export type Decision = 'ok' | 'ferme' | 'jeton' | 'droit'

/**
 * Qui peut creer une commande. Vente fermee (CLUB_PAYPAL_PUBLIC absente) :
 * seulement une demande essai d'un compte admin. Vente ouverte : tout le
 * monde, et l'essai a 1 EUR reste reserve a l'admin.
 */
export function decisionCommande(p: { ouvert: boolean; essai: boolean; connecte: boolean; admin: boolean }): Decision {
  if (p.essai) {
    if (!p.connecte) return 'jeton'
    return p.admin ? 'ok' : 'droit'
  }
  return p.ouvert ? 'ok' : 'ferme'
}

/**
 * Le montant de la commande, en euros : 1 en essai, sinon le prix en base,
 * a defaut celui de l'offre (1 999 pour le Club). null : l'offre n'a pas de
 * prix a defaut (coaching) et la base n'en donne pas, rien ne se vend.
 */
export function montantAttendu(p: { essai: boolean; prixBase: number | null; offre?: OffrePayPal }): number | null {
  if (p.essai) return PRIX_ESSAI_EUR
  if (typeof p.prixBase === 'number' && Number.isFinite(p.prixBase) && p.prixBase > 0) return p.prixBase
  return (p.offre ?? OFFRES_PAYPAL.club).prixDefautEur
}

/**
 * Le prix d'une commande a creer, d'apres la ligne de l'offre en base (null
 * si l'offre n'y est pas, undefined si on ne l'a pas lue). Une offre sans
 * prix a defaut (coaching) ne se vend pas, meme en essai, tant qu'elle n'est
 * pas en base : l'achat ne pourrait pas y etre note apres la capture.
 */
export function prixCommande(p: { offre: OffrePayPal; essai: boolean; ligne: { prix: number | null } | null | undefined }):
  { ok: true; montantEur: number } | { ok: false } {
  if (p.offre.prixDefautEur === null && !p.ligne) return { ok: false }
  const montantEur = montantAttendu({ essai: p.essai, prixBase: p.ligne?.prix ?? null, offre: p.offre })
  return montantEur === null ? { ok: false } : { ok: true, montantEur }
}

/** « 1999.00 » : le format de PayPal (deux decimales, point). */
export const valeurPayPal = (eur: number) => (Math.round(eur * 100) / 100).toFixed(2)

/** Une valeur PayPal en centimes, ou null. */
export function centimes(v: unknown): number | null {
  if (typeof v !== 'string' || !/^\d{1,10}(\.\d{1,2})?$/.test(v)) return null
  return Math.round(Number(v) * 100)
}

/**
 * Le corps de POST /v2/checkout/orders. application_context plutot que
 * payment_source.paypal.experience_context : avec les boutons du JS SDK,
 * l'acheteur peut choisir la carte (formulaire invite) ou le 4x, et
 * application_context vaut pour toutes les sources (NO_SHIPPING compris).
 */
export function corpsCommande(p: {
  titulaire: Titulaire; montantEur: number; essai: boolean; offre?: OffrePayPal
  /** (20/11/2026) Le montant est un tarif membre : reference_id = referenceMembre de l'offre (jamais en essai). */
  membre?: boolean
}): Record<string, unknown> {
  const offre = p.offre ?? OFFRES_PAYPAL.club
  const reference = p.essai ? offre.referenceEssai : p.membre && offre.referenceMembre ? offre.referenceMembre : offre.reference
  return {
    intent: 'CAPTURE',
    purchase_units: [{
      reference_id: reference,
      description: offre.description,
      custom_id: customIdDe(p.titulaire),
      amount: { currency_code: 'EUR', value: valeurPayPal(p.montantEur) },
    }],
    application_context: {
      brand_name: 'AO Knowledge',
      shipping_preference: 'NO_SHIPPING',
      user_action: 'PAY_NOW',
      locale: 'fr-FR',
    },
  }
}

/**
 * La reference unique de l'acces (academie_acces.reference, index
 * academie_acces_paypal_reference_idx) : l'identifiant de la commande. Une
 * commande ouvre l'acces une seule fois, quel que soit le nombre d'appels.
 */
export const cleIdempotence = (orderId: string) => orderId.toUpperCase()

/** L'en-tete PayPal-Request-Id de la capture : la rejouer rend la meme reponse chez PayPal. */
export const requeteCapture = (orderId: string, offre: CleOffre = 'club') =>
  `${OFFRES_PAYPAL[offre].prefixeCapture}${cleIdempotence(orderId)}`

export type CaptureLue = { id: string; statut: string; centimes: number | null }

export type CommandeLue = {
  orderId: string
  /** Statut de la commande : CREATED, APPROVED, COMPLETED, VOIDED, PAYER_ACTION_REQUIRED... */
  statut: string
  essai: boolean
  /** L'offre lue dans reference_id (jamais dans la requete de la page). */
  offre: CleOffre
  titulaire: Titulaire
  centimes: number
  devise: string
  /** create_time de la commande : la case de renonciation est cochee avant sa creation. */
  creeLe: Date | null
  payeurEmail: string | null
  /** payer.name.given_name, brut (le mail d'acces le met en forme avec prenomDe, mails-achat-pur.ts). */
  payeurPrenom: string | null
  capture: CaptureLue | null
  /** (20/11/2026) Commande au tarif membre (reference_id referenceMembre) ; absent sinon. */
  membre?: true
}

export type LectureCommande =
  | { ok: true; commande: CommandeLue }
  | { ok: false; raison: 'pas_club' | 'incomplet' }

function objet(v: unknown): Record<string, unknown> {
  return v && typeof v === 'object' && !Array.isArray(v) ? v as Record<string, unknown> : {}
}

function date(v: unknown): Date | null {
  if (typeof v !== 'string') return null
  const d = new Date(v)
  return Number.isNaN(d.getTime()) ? null : d
}

/** La capture qui compte : une COMPLETED s'il y en a, sinon la premiere. */
function captureDe(unite: Record<string, unknown>): CaptureLue | null {
  const captures = objet(unite.payments).captures
  if (!Array.isArray(captures) || !captures.length) return null
  const lues = captures.map(objet).filter(c => estIdPayPal(c.id)).map(c => ({
    id: String(c.id),
    statut: typeof c.status === 'string' ? c.status : 'INCONNU',
    centimes: centimes(objet(c.amount).value),
  }))
  return lues.find(c => c.statut === 'COMPLETED') ?? lues[0] ?? null
}

/**
 * Une commande PayPal relue (GET /v2/checkout/orders/:id, ou la reponse de la
 * capture) : l'achat qu'elle porte (10% Club ou coaching), ou pourquoi rien.
 * Seules comptent nos commandes : un reference_id de OFFRES_PAYPAL (club-10,
 * coaching-8h, ou leur essai) et un custom_id que nous avons pose. La raison
 * 'pas_club' garde son nom d'avant le 08/11 : « pas une commande de ce tunnel ».
 */
export function lireCommande(o: Record<string, unknown>): LectureCommande {
  const unites = Array.isArray(o.purchase_units) ? o.purchase_units.map(objet) : []
  const u = unites[0] ?? {}
  const ref = offreDeReference(u.reference_id)
  if (!estIdPayPal(o.id) || !ref || unites.length !== 1) {
    return { ok: false, raison: 'pas_club' }
  }
  const capture = captureDe(u)
  // La capture repete custom_id : utile quand purchase_units vient d'une reponse minimale.
  const customs = Array.isArray(objet(u.payments).captures) ? (objet(u.payments).captures as unknown[]).map(c => objet(c).custom_id) : []
  const titulaire = lireCustomId(u.custom_id) ?? lireCustomId(customs.find(c => typeof c === 'string'))
  const montant = objet(u.amount)
  const total = centimes(montant.value)
  if (!titulaire || total === null || typeof montant.currency_code !== 'string') return { ok: false, raison: 'incomplet' }
  const payeur = objet(o.payer)
  const payeurEmail = typeof payeur.email_address === 'string' ? payeur.email_address.trim().toLowerCase() || null : null
  return {
    ok: true,
    commande: {
      orderId: cleIdempotence(String(o.id)),
      statut: typeof o.status === 'string' ? o.status : 'INCONNU',
      essai: ref.essai,
      offre: ref.offre.cle,
      titulaire,
      centimes: total,
      devise: montant.currency_code,
      creeLe: date(o.create_time),
      payeurEmail,
      payeurPrenom: typeof objet(payeur.name).given_name === 'string' ? String(objet(payeur.name).given_name).trim() || null : null,
      capture,
      ...(ref.membre ? { membre: true as const } : {}),
    },
  }
}

export type EtatCapture =
  | 'a_capturer' | 'capturee' | 'en_attente' | 'refusee' | 'remboursee' | 'non_approuvee' | 'annulee' | 'inconnu'

/** Ou en est le paiement : ce qui decide la capture, puis l'acces. */
export function etatCapture(c: Pick<CommandeLue, 'statut' | 'capture'>): EtatCapture {
  if (c.capture) {
    const s = c.capture.statut
    if (s === 'COMPLETED' || s === 'PARTIALLY_REFUNDED') return 'capturee'
    if (s === 'PENDING') return 'en_attente'
    if (s === 'DECLINED' || s === 'FAILED') return 'refusee'
    if (s === 'REFUNDED') return 'remboursee'
    return 'inconnu'
  }
  if (c.statut === 'APPROVED') return 'a_capturer'
  if (c.statut === 'CREATED' || c.statut === 'SAVED' || c.statut === 'PAYER_ACTION_REQUIRED') return 'non_approuvee'
  if (c.statut === 'VOIDED') return 'annulee'
  return 'inconnu'
}

/**
 * La commande porte-t-elle le bon montant (EUR, 1 EUR en essai, le prix de
 * son offre sinon) ? Une offre sans prix en base ni prix a defaut : jamais.
 */
export function montantConforme(
  c: Pick<CommandeLue, 'centimes' | 'devise' | 'essai'> & { offre?: CleOffre }, prixBase: number | null,
): boolean {
  const attendu = montantAttendu({ essai: c.essai, prixBase, offre: OFFRES_PAYPAL[c.offre ?? 'club'] })
  return attendu !== null && c.devise === 'EUR' && c.centimes === Math.round(attendu * 100)
}

/** Le premier « issue » d'une erreur PayPal (ORDER_ALREADY_CAPTURED, INSTRUMENT_DECLINED...), sans valeur ni description. */
export function issuePayPal(corps: unknown): string {
  const d = objet(corps).details
  const premier = Array.isArray(d) ? objet(d[0]).issue : undefined
  if (typeof premier === 'string' && /^[A-Z_]{3,80}$/.test(premier)) return premier
  const nom = objet(corps).name
  return typeof nom === 'string' && /^[A-Z_]{3,80}$/.test(nom) ? nom : 'INCONNU'
}

/** La note de l'acces : de quoi retrouver le paiement chez PayPal (1 000 caracteres au plus). */
export function noteAcces(p: {
  orderId: string; captureId: string; centimes: number; essai: boolean; renonciationLe: Date | null
  payeurEmail: string | null; email: string | null; offre?: CleOffre
  /** (20/11/2026) Le slug du tarif membre paye, s'il y en a un. */
  tarif?: string | null
}): string {
  const offre = OFFRES_PAYPAL[p.offre ?? 'club']
  const bouts = [
    `PayPal ${offre.nom} : commande ${p.orderId}, capture ${p.captureId}, ${(p.centimes / 100).toFixed(2)} EUR`,
    p.essai ? 'ACHAT TEST (essai a 1 EUR, a rembourser)' : null,
    p.tarif ? `Tarif membre ${p.tarif}` : null,
    !offre.renonciation ? 'seances a fixer avec Brice, aucun contenu ouvert' : p.renonciationLe ? null : 'renonciation datee de la capture (date de commande illisible)',
    p.payeurEmail && p.payeurEmail !== p.email ? `email du payeur PayPal : ${p.payeurEmail}` : null,
  ]
  return bouts.filter(Boolean).join(' | ').slice(0, 1000)
}

/**
 * (30/11/2026) La note de la ligne du pack d'une offre regroupee : de quoi
 * retrouver la commande, et pourquoi la ligne ne porte aucun montant (il est
 * sur la ligne de l'acces, une seule fois).
 */
export function notePackRegroupe(p: { orderId: string; captureId: string; centimes: number; essai: boolean; offre: CleOffre }): string {
  const offre = OFFRES_PAYPAL[p.offre]
  return [
    `PayPal ${offre.nom} : commande ${p.orderId}, capture ${p.captureId}`,
    p.essai ? 'ACHAT TEST (essai a 1 EUR, a rembourser)' : null,
    `pack inclus, montant (${(p.centimes / 100).toFixed(2)} EUR) porte une seule fois par la ligne ${offre.regroupe?.acces ?? '?'} de la meme commande (reference ${p.orderId})`,
    'seances a fixer avec Brice',
  ].filter(Boolean).join(' | ').slice(0, 1000)
}

// ---------------------------------------------------------------------------
// L'email d'acces (Resend, depuis support@ ; replyTo support@)
// ---------------------------------------------------------------------------

export const URL_ACADEMIE = 'https://aoknowledge.com/academie'
export const URL_CONNEXION = 'https://aoknowledge.com/connexion'
export const URL_COMPTES_LIES = 'https://aoknowledge.com/mon-espace/parametres/comptes'

export type ModeleEmailClub = {
  sujet: string
  /** Paragraphes ; {lien:<url>|<texte>} devient un lien en HTML et « texte : url » en texte brut. */
  paragraphes: string[]
  /** null : pas de bouton (le mail du coaching sans lien de reservation). */
  bouton: { texte: string; url: string } | null
}

export const URL_CONDITIONS = 'https://aoknowledge.com/conditions-generales'

/** La signature des mails d'achat (brief F1, Brice 30/10 : vouvoiement, « Brice et Mélanie »). */
export const SIGNATURE_CLUB = ['À bientôt sur les marchés,', 'Brice et Mélanie'] as const

/**
 * L'email d'acces : ce qui est ouvert, ou entrer, avec quelle adresse, et
 * comment en ajouter une. Texte valide de la Formation complete (brief F1,
 * 30/10, D:\2_Creation\Productions\Ecriture\2026-10-30-mails-confirmation-achat.md,
 * section 5), MOT POUR MOT : le meme que modeleFormation (mails-achat-pur.ts),
 * verifie par scripts/verifier-mails-achat.mjs. montant (« 1 999 euros ») et
 * prenom deja mis en forme par l'appelant (formaterEuros, prenomDe) ; absents,
 * la phrase s'en passe.
 */
export function modeleEmailClub(p: { email: string; essai: boolean; montant?: string | null; prenom?: string | null }): ModeleEmailClub {
  const paiement = p.montant ? `votre paiement de ${p.montant} est bien reçu` : 'votre paiement est bien reçu'
  return {
    sujet: `${p.essai ? '[Essai] ' : ''}Votre accès au 10% Club est ouvert`,
    paragraphes: [
      p.prenom ? `Bonjour ${p.prenom},` : 'Bonjour,',
      `Bienvenue dans le 10% Club. Merci, ${paiement}, et la formation complète est ouverte, à vie. Si vous payez en 4 fois, les échéances sont gérées par PayPal, pas par nous.`,
      "Tout est dans l'académie : le parcours de 0 à 5, Psychologie et émotions, les Chroniques de l'Accélérateur, Journaling, nos articles privés, les archives et les replays du Live Club. Le Carnet du Trader et Pilotage sont aussi ouverts en Premium pendant 1 an, avec la même adresse. Un mail vous prévient avant la fin de cette année.",
      `Pour entrer : {lien:${URL_CONNEXION}|aoknowledge.com/connexion}, avec ${p.email}, l'adresse de votre achat. C'est elle qui ouvre l'accès. Pas encore de compte ? Il se crée à votre première connexion. Une autre adresse vous convient mieux ? Une fois connecté, ajoutez-la dans Mon espace, Comptes liés : {lien:${URL_COMPTES_LIES}|aoknowledge.com/mon-espace/parametres/comptes}`,
      'Vous pouvez reprendre le parcours depuis le début ou au niveau qui est le vôtre : votre progression se garde toute seule.',
      `Vous avez demandé l'accès immédiat en payant, ce qui vaut renonciation à votre droit de rétractation (nos conditions : {lien:${URL_CONDITIONS}|aoknowledge.com/conditions-generales}). Votre reçu, lui, vient de PayPal.`,
      'Une question, un souci ? Répondez à cet email, ou écrivez à support@aoknowledge.com : ça arrive chez nous dans les deux cas.',
    ],
    bouton: { texte: "Ouvrir l'académie", url: URL_ACADEMIE },
  }
}

export function echapper(t: string): string {
  return t.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&#39;')
}

const LIEN = /\{lien:(https:\/\/[^|}]+)\|([^}]+)\}/g

function paragrapheHtml(p: string): string {
  let html = ''
  let dernier = 0
  for (const m of p.matchAll(LIEN)) {
    html += echapper(p.slice(dernier, m.index))
    html += `<a href="${echapper(m[1])}" style="color:#111827">${echapper(m[2])}</a>`
    dernier = (m.index ?? 0) + m[0].length
  }
  return html + echapper(p.slice(dernier))
}

/** Meme gabarit que les emails du Live Club (liveclub/emails.ts), signe Brice et Melanie (brief F1). */
export function htmlEmailClub(m: ModeleEmailClub): string {
  const corps = m.paragraphes.map(p => `<p style="margin:0 0 16px;line-height:1.5">${paragrapheHtml(p)}</p>`).join('\n')
  const bouton = m.bouton
    ? `<p style="margin:24px 0"><a href="${echapper(m.bouton.url)}" style="display:inline-block;padding:12px 20px;border-radius:8px;background:#111827;color:#ffffff;text-decoration:none;font-weight:600">${echapper(m.bouton.texte)}</a></p>
<p style="margin:0 0 16px;font-size:13px;color:#6b7280">Si le bouton ne marche pas, copiez ce lien : ${echapper(m.bouton.url)}</p>
`
    : ''
  return `<!doctype html><html lang="fr"><body style="margin:0;padding:24px;background:#ffffff;color:#111827;font-family:-apple-system,Segoe UI,Roboto,Helvetica,Arial,sans-serif;font-size:15px">
<div style="max-width:560px;margin:0 auto">
${corps}
${bouton}<p style="margin:32px 0 0;line-height:1.5">${SIGNATURE_CLUB.map(echapper).join('<br>')}</p>
</div></body></html>`
}

export function texteEmailClub(m: ModeleEmailClub): string {
  const paragraphes = m.paragraphes.map(p => p.replace(LIEN, (_t, url: string) => url))
  return [...paragraphes, ...(m.bouton ? [`${m.bouton.texte} : ${m.bouton.url}`] : []), SIGNATURE_CLUB.join('\n')].join('\n\n')
}

// ---------------------------------------------------------------------------
// Un module de l'academie vendu par PayPal (14/11/2026) : l'email d'acces
// ---------------------------------------------------------------------------

/** L'adresse d'un module (meme forme que lienDuModule, mails-achat-pur.ts). */
export const lienModulePayPal = (slug: string) => `${URL_ACADEMIE}/${encodeURIComponent(slug)}`

/**
 * L'email d'un module achete par PayPal : le texte valide du mail d'un module
 * achete par carte (modeleModule, mails-achat-pur.ts, brief F1), avec ce qui
 * change chez PayPal : le 4x gere par PayPal, le recu qui vient de PayPal
 * (pas de Mon espace, rubrique Achats), et le rappel des Comptes lies du
 * mail du Club. Meme gabarit, meme expediteur et meme signature que le mail
 * du Club. titre : le nom public du module ; lien : son adresse (https).
 */
export function modeleEmailModule(p: {
  email: string; essai: boolean; montant?: string | null; prenom?: string | null; titre: string; lien: string
}): ModeleEmailClub {
  const leModule = `le module « ${p.titre} »`
  const paiement = p.montant
    ? `Merci, votre paiement est bien passé : ${p.montant} pour ${leModule}.`
    : `Merci, votre paiement est bien passé pour ${leModule}.`
  return {
    sujet: `${p.essai ? '[Essai] ' : ''}Le module ${p.titre} est ouvert`,
    paragraphes: [
      p.prenom ? `Bonjour ${p.prenom},` : 'Bonjour,',
      `${paiement} Il est ouvert sur votre compte AOKnowledge, à vie. Si vous payez en 4 fois, les échéances sont gérées par PayPal, pas par nous.`,
      `Pour y entrer : {lien:${p.lien}|${p.lien.replace(/^https:\/\//, '')}}, avec ${p.email}, l'adresse de votre achat. C'est elle qui ouvre l'accès. Pas encore de compte ? Il se crée à votre première connexion, avec cette adresse. Une autre adresse vous convient mieux ? Une fois connecté, ajoutez-la dans Mon espace, Comptes liés : {lien:${URL_COMPTES_LIES}|aoknowledge.com/mon-espace/parametres/comptes}`,
      'Pour commencer, lancez la première leçon. Votre progression se garde toute seule, et le module reste dans « Mes cours » sur aoknowledge.com/mon-espace, avec un bouton « Continuer » pour reprendre où vous vous êtes arrêté.',
      `Vous avez demandé l'accès immédiat en payant, ce qui vaut renonciation à votre droit de rétractation (nos conditions : {lien:${URL_CONDITIONS}|aoknowledge.com/conditions-generales}). Votre reçu, lui, vient de PayPal.`,
      'Une question, un souci ? Répondez à cet email, ou écrivez à support@aoknowledge.com : ça arrive chez nous dans les deux cas.',
    ],
    bouton: { texte: 'Ouvrir le module', url: p.lien },
  }
}

// ---------------------------------------------------------------------------
// Le coaching de 8 h (08/11/2026) : l'email de l'acheteur et l'alerte de l'equipe
// ---------------------------------------------------------------------------

/**
 * Le lien de reservation des seances. Aucun lien propre au coaching de 8 h
 * le 08/11 : cal.com/brice-delannay montre l'appel decouverte (30 min) et une
 * consultation PAYANTE (50 min, 250 EUR) ; les evenements caches deep-dive et
 * elite-trader-mentorship servent d'autres offres. Sans lien, l'email dit
 * que Brice contacte l'acheteur sous 48 h, et l'alerte le lui rappelle. Un
 * lien se pose sans code par la variable COACHING_RESERVATION_URL (journal).
 */
export const URL_RESERVATION_COACHING: string | null = null

/** Un lien de reservation acceptable (https, sans espace, 300 caracteres au plus), ou null. */
export function lienReservation(v: unknown): string | null {
  if (typeof v !== 'string') return null
  const u = v.trim()
  if (!/^https:\/\/[^\s<>"'{}|\\^`]+$/.test(u) || u.length > 300) return null
  try {
    return new URL(u).protocol === 'https:' ? u : null
  } catch {
    return null
  }
}

/**
 * L'email de l'acheteur du coaching : meme expediteur, meme gabarit et meme
 * signature que le mail du Club (vouvoiement, brief F1). Ce qui est paye, ce
 * que contiennent les seances (les points de /merci), l'adresse a laquelle
 * l'achat est rattache, puis la suite : le lien de reservation s'il existe,
 * sinon « Brice vous contacte sous 48 h ». Aucun acces a l'academie : le
 * coaching se livre en seances.
 * 09/11 (Brice) : le pack n'est pas de l'ETM, c'est un accompagnement pendant
 * que l'eleve parcourt la formation (check-ups, lecons bien comprises,
 * exercices et guidelines), en heures, sans date limite. Aucune promesse de
 * resultat.
 * 10/11 (Brice, carte coaching-acces-prioritaire, reponse B) : « Remets acces
 * prioritaire par message entre les seances », comme le 5e point de /merci.
 */
export function modeleEmailCoaching(p: {
  email: string; essai: boolean; montant?: string | null; prenom?: string | null; reservation: string | null
}): ModeleEmailClub {
  const paiement = p.montant ? `votre paiement de ${p.montant} est bien reçu` : 'votre paiement est bien reçu'
  const reservation = lienReservation(p.reservation)
  return {
    sujet: `${p.essai ? '[Essai] ' : ''}Votre coaching avec Brice est confirmé`,
    paragraphes: [
      p.prenom ? `Bonjour ${p.prenom},` : 'Bonjour,',
      `Merci, ${paiement} : vos 8 h de coaching individuel avec Brice vous attendent. Si vous payez en 4 fois, les échéances sont gérées par PayPal, pas par nous.`,
      "Ce coaching vous accompagne pendant que vous parcourez la formation. À chaque séance, Brice fait le point avec vous : il vérifie que les leçons sont bien comprises et vous donne des exercices et des guidelines à travailler d'ici la suivante. Entre deux séances, vous avez un accès prioritaire par message.",
      "Vos 8 h n'ont pas de date limite : elles suivent votre avancée dans la formation, à votre rythme.",
      reservation
        ? `Pour fixer votre première séance, choisissez votre créneau : {lien:${reservation}|${reservation.replace(/^https:\/\//, '')}}`
        : 'Brice vous contacte sous 48 h pour fixer votre première séance.',
      `Votre coaching est enregistré avec ${p.email}, l'adresse de votre achat. C'est elle que nous utilisons pour vous joindre. Votre reçu, lui, vient de PayPal.`,
      "Une question d'ici là ? Répondez à cet email, ou écrivez à support@aoknowledge.com : ça arrive chez nous dans les deux cas.",
    ],
    bouton: reservation ? { texte: 'Réserver ma première séance', url: reservation } : null,
  }
}

/**
 * L'alerte de l'equipe a chaque coaching paye (Telegram, Agent AOK, comme la
 * capture en attente) : qui, combien, s'il a bien un achat du 10% Club, si
 * l'email est parti, et ce qu'il reste a faire. Rien que PayPal ne sache deja.
 */
export function texteAlerteCoaching(p: {
  orderId: string; captureId: string; centimes: number; essai: boolean
  email: string | null; payeurEmail: string | null; membreClub: boolean | null
  emailEnvoye: boolean; reservation: string | null
  /** (30/11/2026) Le coaching vendu avec la formation (offre formation-coaching, la version a 2 999 EUR). */
  avecFormation?: boolean
}): string {
  if (p.avecFormation) {
    const mail = !p.emailEnvoye
      ? "Emails de confirmation NON envoyes (ou pas tous) : prevenir l'acheteur a la main."
      : p.reservation ? 'Emails envoyes (formation, puis coaching avec le lien de reservation).' : 'Emails envoyes (formation, puis coaching : il dit que Brice le contacte sous 48 h).'
    return [
      `Formation complete + coaching 8 h PAYE (version 2 999 EUR avec la formation)${p.essai ? ' (essai a 1 EUR, a rembourser)' : ''} : ${(p.centimes / 100).toFixed(2)} EUR par PayPal.`,
      `Acheteur : ${p.email ?? 'email inconnu'}${p.payeurEmail && p.payeurEmail !== p.email ? ` (payeur PayPal : ${p.payeurEmail})` : ''}.`,
      'La formation complete est ouverte et le pack coaching 8 h note, par la meme commande.',
      mail,
      p.reservation ? null : 'A FAIRE : le contacter sous 48 h pour fixer la premiere seance.',
      `Commande ${p.orderId}, capture ${p.captureId}.`,
    ].filter(Boolean).join('\n')
  }
  const club = p.membreClub === true
    ? 'Rattache a un achat du 10% Club (meme compte ou meme email).'
    : p.membreClub === false
      ? 'AUCUN achat du 10% Club trouve pour ce compte ou cet email : verifier qui a paye.'
      : "Achat du 10% Club non verifie (base illisible)."
  const mail = !p.emailEnvoye
    ? "Email de confirmation NON envoye : prevenir l'acheteur a la main."
    : p.reservation ? "Email envoye avec le lien de reservation." : 'Email envoye : il dit que Brice le contacte sous 48 h.'
  return [
    `Coaching 8 h PAYE${p.essai ? ' (essai a 1 EUR, a rembourser)' : ''} : ${(p.centimes / 100).toFixed(2)} EUR par PayPal.`,
    `Acheteur : ${p.email ?? 'email inconnu'}${p.payeurEmail && p.payeurEmail !== p.email ? ` (payeur PayPal : ${p.payeurEmail})` : ''}.`,
    club,
    mail,
    p.reservation ? null : 'A FAIRE : le contacter sous 48 h pour fixer la premiere seance.',
    `Commande ${p.orderId}, capture ${p.captureId}.`,
  ].filter(Boolean).join('\n')
}

/** L'alerte d'un paiement encaisse dont l'achat n'a pas pu etre note (base, offre absente) : a reprendre a la main. */
export function texteAlerteNonNote(p: { orderId: string; captureId: string; centimes: number; essai: boolean; email: string | null; offre: CleOffre }): string {
  const offre = OFFRES_PAYPAL[p.offre]
  return [
    `${offre.nom} : paiement PayPal ENCAISSE mais NON NOTE en base${p.essai ? ' (essai)' : ''}.`,
    `Commande ${p.orderId}, capture ${p.captureId}, ${(p.centimes / 100).toFixed(2)} EUR${p.email ? `, pour ${p.email}` : ''}.`,
    offre.regroupe ? "Ni la formation ni le pack coaching 8 h ne sont notes : aucun acces ouvert, aucun email parti." : null,
    `Relancer la capture une fois la base revenue (elle est idempotente) : POST https://journal.aoknowledge.com/api/club/paypal/capturer {"order_id":"${p.orderId}"}`,
  ].filter(Boolean).join('\n')
}

/** L'alerte de l'equipe pour une capture en attente (Telegram, Agent AOK). Pas de secret, rien que PayPal ne sache deja. */
export function texteAlerteEnAttente(p: {
  orderId: string; captureId: string; centimes: number; essai: boolean; email: string | null; offre?: CleOffre
}): string {
  const offre = OFFRES_PAYPAL[p.offre ?? 'club']
  const coaching = offre.cle === 'coaching'
  return [
    `${offre.nom} : paiement PayPal EN ATTENTE${p.essai ? ' (essai)' : ''}.`,
    `Commande ${p.orderId}, capture ${p.captureId}, ${(p.centimes / 100).toFixed(2)} EUR${p.email ? `, ${coaching ? 'achat' : 'acces'} prevu pour ${p.email}` : ''}.`,
    offre.regroupe
      ? "La formation n'est PAS ouverte et le coaching n'est PAS note. Pas de webhook PayPal pour l'instant : une fois le paiement confirme chez PayPal, relancer la capture (elle ouvre la formation, note le coaching, envoie les deux emails et l'alerte) :"
      : coaching
      ? "Le coaching n'est PAS encore note. Pas de webhook PayPal pour l'instant : une fois le paiement confirme chez PayPal, relancer la capture (elle note l'achat, envoie l'email et l'alerte) :"
      : "L'acces n'est PAS ouvert. Pas de webhook PayPal pour l'instant : une fois le paiement confirme chez PayPal, relancer la capture (elle ouvre l'acces et envoie l'email) :",
    `POST https://journal.aoknowledge.com/api/club/paypal/capturer {"order_id":"${p.orderId}"}`,
  ].join('\n')
}
