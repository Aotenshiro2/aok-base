// (05/12, Brice) LES DOUBLONS D'ABONNEMENTS du Live Club : un membre qui paie
// deux abonnements vivants en meme temps (cas du 30/11 : un mensuel sur une
// adresse, puis un forfait de 3 mois pris par un lien de paiement avec une
// autre adresse, donc un autre client Stripe). Partie PURE, sans base ni
// reseau : la lecture vit dans identites-reliees.ts (bot) et dans la tache
// du passage du matin (passage.ts).
//
// 1. Les IDENTITES RELIEES d'un membre (identitesReliees) : l'union sans
//    doublon des clients Stripe et des emails de tous ses rattachements
//    (retires compris), de ceux de ses fiches du cockpit (membre_id), des
//    emails de cockpit_membre_emails et des clients de cockpit_abonnements
//    (compte melanie). Les clients de chaque email se lisent ensuite chez
//    Stripe (clientsStripeParEmail).
// 2. Le bot voit TOUS les abonnements du membre : la phrase de « Mon
//    abonnement » dit qu'il y en a deux (ou plus), et un geste refuse d'agir
//    au hasard (texteGesteDoublon).
// 3. L'alerte du matin a l'equipe (regrouperParIdentites, doublonsAAlerter,
//    texteAlerteDoublon), une fois par ensemble d'abonnements
//    (cleEnsembleDoublon). LECTURE SEULE : aucun geste chez Stripe.

import { formaterDateFr, formaterMontant, normaliserEmail, statutDonneDroit, type AbonnementResume } from './pur'
import { PRODUIT_ETM } from './changement-formule-pur'

const ID_CLIENT = /^cus_[A-Za-z0-9]{8,}$/
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

// ---------------------------------------------------------------------------
// 1. Les identites reliees
// ---------------------------------------------------------------------------

/** Emails relies resolus chez Stripe par le bot, au plus (deux appels Stripe chacun). */
export const MAX_EMAILS_RELIES = 8

/** Une ligne de cockpit_liveclub_rattachements (active ou retiree). */
export type LigneRattachementIdentite = {
  telegram_id?: bigint | number | string | null
  membre_id: string | null
  client_stripe: string | null
  compte: string | null
  email: string | null
}

export type IdentitesReliees = {
  /** Clients Stripe du compte melanie, sans doublon. */
  clients: string[]
  /** Emails normalises, sans doublon. */
  emails: string[]
  /** Fiches du cockpit (membre_id) reliees. */
  membres: string[]
}

/** Le client d'un rattachement ne compte que s'il vient du compte melanie (compte null ou 'melanie'), comme droitLiveClub. */
export function clientMelanieDuRattachement(l: Pick<LigneRattachementIdentite, 'client_stripe' | 'compte'>): string | null {
  const c = typeof l.client_stripe === 'string' ? l.client_stripe.trim() : ''
  if (!ID_CLIENT.test(c)) return null
  return l.compte == null || l.compte === 'melanie' ? c : null
}

/** Les membre_id valides de ces rattachements, sans doublon. */
export function membresDesRattachements(lignes: readonly Pick<LigneRattachementIdentite, 'membre_id'>[]): string[] {
  const m = new Set<string>()
  for (const l of lignes) {
    const id = typeof l.membre_id === 'string' ? l.membre_id.trim().toLowerCase() : ''
    if (UUID.test(id)) m.add(id)
  }
  return [...m]
}

/**
 * L'union des identites d'un membre. `rattachements` : ceux de son compte
 * Telegram (retires compris) ET ceux de ses membre_id ; `emailsMembres` :
 * cockpit_membre_emails de ces membre_id ; `abonnementsMembres` :
 * cockpit_abonnements de ces membre_id (seul le compte melanie compte : un
 * client d'un autre compte Stripe est inconnu de la cle melanie).
 */
export function identitesReliees(e: {
  rattachements: readonly LigneRattachementIdentite[]
  emailsMembres?: readonly { email: string | null }[]
  abonnementsMembres?: readonly { client_stripe: string | null; compte: string | null }[]
}): IdentitesReliees {
  const clients = new Set<string>()
  const emails = new Set<string>()
  for (const r of e.rattachements) {
    const c = clientMelanieDuRattachement(r)
    if (c) clients.add(c)
    const m = normaliserEmail(r.email)
    if (m) emails.add(m)
  }
  for (const l of e.emailsMembres ?? []) {
    const m = normaliserEmail(l.email)
    if (m) emails.add(m)
  }
  for (const a of e.abonnementsMembres ?? []) {
    const c = typeof a.client_stripe === 'string' ? a.client_stripe.trim() : ''
    if (a.compte === 'melanie' && ID_CLIENT.test(c)) clients.add(c)
  }
  return { clients: [...clients], emails: [...emails], membres: membresDesRattachements(e.rattachements) }
}

/**
 * Les clients a lire en plus de ceux d'aujourd'hui (le rattachement actif et
 * son email) : `surs` est la lecture d'avant le 05/12 (une panne y jette
 * toujours), `relies` ce que les identites ajoutent (une panne sur l'un
 * d'eux est sautee, le bot ne casse jamais). Les emails a resoudre chez
 * Stripe, hors celui du rattachement actif (deja dans `surs`).
 */
export function clientsEnPlus(
  actif: Pick<LigneRattachementIdentite, 'client_stripe' | 'compte' | 'email'>,
  ids: IdentitesReliees | null,
): { clients: string[]; emails: string[] } {
  if (!ids) return { clients: [], emails: [] }
  const base = clientMelanieDuRattachement(actif)
  const emailBase = normaliserEmail(actif.email)
  return {
    clients: ids.clients.filter(c => c !== base),
    emails: ids.emails.filter(m => m !== emailBase),
  }
}

/** Abonnements sans doublon d'id, dans l'ordre de lecture. */
export function sansDoublonDId(abonnements: readonly AbonnementResume[]): AbonnementResume[] {
  const vus = new Set<string>()
  const r: AbonnementResume[] = []
  for (const a of abonnements) {
    if (vus.has(a.id)) continue
    vus.add(a.id)
    r.push(a)
  }
  return r
}

// ---------------------------------------------------------------------------
// 2. Ce que le bot dit au membre
// ---------------------------------------------------------------------------

/**
 * Vivant pour un GESTE (pause, arret, changement de formule, reprise) :
 * active, trialing ou past_due, sans arret programme. Deux ou plus = le geste
 * refuse (texteGesteDoublon), il n'agit jamais au hasard.
 */
export function vivantSansArret(a: AbonnementResume): boolean {
  return statutDonneDroit(a.statut) && !a.arretPrevu
}

/** Le nombre en lettres pour 2 a 4, en chiffres au-dela. */
export function nombreEnLettres(n: number): string {
  return ({ 2: 'deux', 3: 'trois', 4: 'quatre' } as Record<number, string>)[n] ?? String(n)
}

/** La phrase d'un geste refuse a deux abonnements vivants ou plus. */
export function texteGesteDoublon(n: number): string {
  return `Tu as ${nombreEnLettres(n)} abonnements actifs, je passe la main à l'équipe pour régler ça sans que tu paies deux fois.`
}

/** « au mois », « forfait de 3 mois », sinon la periode lue. */
export function libelleFormule(a: Pick<AbonnementResume, 'formule' | 'periodicite'>): string {
  const f = a.formule?.formule
  if (f === 'mensuel' || (!f && a.periodicite === 'mois')) return 'au mois'
  if (f === 'forfait_3_mois' || (!f && a.periodicite === '3 mois')) return 'forfait de 3 mois'
  return a.periodicite ? `tous les ${a.periodicite}` : 'formule non lue'
}

/** « 49 € par mois », « 129 € tous les 3 mois », « prix non lu ». Prix des items, avant remise. */
export function libellePrix(a: Pick<AbonnementResume, 'montantPeriode' | 'periodicite' | 'aRemise'>): string {
  if (!a.montantPeriode) return 'prix non lu'
  const montant = formaterMontant(a.montantPeriode.centimes, a.montantPeriode.devise)
  const periode = a.periodicite === 'mois' ? ' par mois' : a.periodicite ? ` tous les ${a.periodicite}` : ''
  return `${montant}${periode}${a.aRemise ? ' (avant remise)' : ''}`
}

/** « prochaine échéance le 5 janvier 2027 », ou « prochaine échéance non lue ». */
export function libelleEcheance(a: Pick<AbonnementResume, 'finPeriode'>): string {
  return a.finPeriode ? `prochaine échéance le ${formaterDateFr(a.finPeriode)}` : 'prochaine échéance non lue'
}

/** Une ligne par abonnement : formule, prix, echeance. Aucun email ni identifiant. */
export function ligneAbonnementDoublon(a: AbonnementResume): string {
  return `- ${libelleFormule(a)}, ${libellePrix(a)}, ${libelleEcheance(a)}`
}

/**
 * La situation d'un membre a deux abonnements vivants ou plus (sans arret
 * programme) : jamais « un seul abonnement ». null s'il en a un ou aucun :
 * la phrase d'avant, a l'identique.
 */
export function situationPlusieursAbonnements(abonnements: readonly AbonnementResume[]): {
  texte: string
  faits: Record<string, unknown>
} | null {
  const vivants = abonnements.filter(vivantSansArret)
  if (vivants.length < 2) return null
  const n = vivants.length
  return {
    texte: `Tu as ${nombreEnLettres(n)} abonnements Live Club actifs en même temps :\n`
      + `${vivants.map(ligneAbonnementDoublon).join('\n')}\n\n`
      + `Si tu n'en voulais qu'un, dis-le moi ici : je passe la main à l'équipe pour que tu ne paies pas deux fois.`,
    faits: {
      nombre_abonnements_actifs: n,
      plusieurs_abonnements_actifs: true,
      consigne_plusieurs: `Le membre a ${n} abonnements actifs en meme temps : ne dis jamais qu'il n'en a qu'un. Un geste (pause, arret, changement) passe par l'equipe (demander_un_humain).`,
      abonnements_actifs: vivants.map(a => ({
        formule: libelleFormule(a),
        prix: libellePrix(a),
        prochaine_echeance: a.finPeriode ? formaterDateFr(a.finPeriode) : null,
        statut: a.pauseEffective ? 'en_pause' : a.statut,
      })),
    },
  }
}

// ---------------------------------------------------------------------------
// 3. L'alerte du matin a l'equipe
// ---------------------------------------------------------------------------

/** Le produit ETM (tarif symbolique) n'est jamais un doublon. */
export function estEtm(a: Pick<AbonnementResume, 'produit' | 'formule'>): boolean {
  return a.produit === PRODUIT_ETM || Boolean(a.formule?.produits.includes(PRODUIT_ETM))
}

/**
 * Vivant pour l'ALERTE : active, trialing ou past_due, non arrete a la fin de
 * periode, hors pause effective, hors ETM. `depuisMs` (essai a blanc
 * seulement, --depuis) : un abonnement annule a cette date ou apres compte
 * aussi (fin reelle, ended_at, lue dans termineLe).
 */
export function vivantPourAlerte(a: AbonnementResume, o: { depuisMs?: number | null } = {}): boolean {
  if (estEtm(a)) return false
  // Un abonnement a 0 (offert, compte d'equipe) ne preleve rien : pas de double paiement possible.
  if (a.montantPeriode && a.montantPeriode.centimes === 0) return false
  if (statutDonneDroit(a.statut)) return !a.arretPrevu && !a.pauseEffective
  if (o.depuisMs != null && a.statut === 'canceled' && a.termineLe) {
    const fin = Date.parse(a.termineLe)
    return Number.isFinite(fin) && fin >= o.depuisMs
  }
  return false
}

/** Les liens connus en base, pour regrouper les abonnements par personne. */
export type LiensIdentites = {
  /** cockpit_liveclub_rattachements, retires compris. */
  rattachements: readonly LigneRattachementIdentite[]
  /** cockpit_membre_emails. */
  emailsMembres: readonly { membre_id: string | null; email: string | null }[]
  /** cockpit_abonnements (client_stripe, compte). */
  abonnementsMembres: readonly { membre_id: string | null; client_stripe: string | null; compte: string | null }[]
  /** Email lu chez Stripe pour un client (null = inconnu). */
  emailsClients?: ReadonlyMap<string, string | null>
}

export type GroupeIdentites = {
  abonnements: AbonnementResume[]
  membres: string[]
  telegramIds: number[]
}

/**
 * Les clients Stripe deja relies a quelqu'un en base (rattachement melanie ou
 * cockpit_abonnements melanie) : les autres ont besoin de leur email lu chez
 * Stripe pour etre regroupes.
 */
export function clientsLiesEnBase(liens: Pick<LiensIdentites, 'rattachements' | 'abonnementsMembres'>): Set<string> {
  const s = new Set<string>()
  for (const r of liens.rattachements) {
    const c = clientMelanieDuRattachement(r)
    if (c) s.add(c)
  }
  for (const a of liens.abonnementsMembres) {
    const c = typeof a.client_stripe === 'string' ? a.client_stripe.trim() : ''
    if (a.compte === 'melanie' && ID_CLIENT.test(c)) s.add(c)
  }
  return s
}

/** Union-find minimal sur des cles texte. */
class Unions {
  private parent = new Map<string, string>()
  trouver(x: string): string {
    if (!this.parent.has(x)) { this.parent.set(x, x); return x }
    let racine = x
    while (this.parent.get(racine) !== racine) racine = this.parent.get(racine) as string
    let c = x
    while (c !== racine) {
      const suivant = this.parent.get(c) as string
      this.parent.set(c, racine)
      c = suivant
    }
    return racine
  }
  unir(a: string, b: string) {
    const ra = this.trouver(a)
    const rb = this.trouver(b)
    if (ra !== rb) this.parent.set(ra, rb)
  }
}

function idTelegram(v: unknown): number | null {
  const n = typeof v === 'bigint' ? Number(v) : typeof v === 'string' ? Number(v) : typeof v === 'number' ? v : NaN
  return Number.isSafeInteger(n) && n > 0 ? n : null
}

/**
 * Les abonnements regroupes par personne : deux abonnements sont a la meme
 * personne si leurs clients Stripe sont relies par un compte Telegram (ses
 * rattachements, retires compris), une fiche du cockpit (membre_id), un
 * email (rattachement, cockpit_membre_emails, email du client Stripe) ou
 * cockpit_abonnements. Un abonnement sans client reste seul.
 */
export function regrouperParIdentites(abonnements: readonly AbonnementResume[], liens: LiensIdentites): GroupeIdentites[] {
  const u = new Unions()
  const cus = (c: string) => `cus:${c}`
  const mem = (m: string) => `mem:${m.toLowerCase()}`
  const mail = (m: string) => `mail:${m}`
  const tg = (t: number) => `tg:${t}`
  const membreValide = (m: string | null) => (typeof m === 'string' && UUID.test(m.trim()) ? m.trim().toLowerCase() : null)

  for (const r of liens.rattachements) {
    const cles: string[] = []
    const t = idTelegram(r.telegram_id)
    if (t) cles.push(tg(t))
    const c = clientMelanieDuRattachement(r)
    if (c) cles.push(cus(c))
    const m = membreValide(r.membre_id)
    if (m) cles.push(mem(m))
    const e = normaliserEmail(r.email)
    if (e) cles.push(mail(e))
    for (let i = 1; i < cles.length; i++) u.unir(cles[0], cles[i])
  }
  for (const l of liens.emailsMembres) {
    const m = membreValide(l.membre_id)
    const e = normaliserEmail(l.email)
    if (m && e) u.unir(mem(m), mail(e))
  }
  for (const a of liens.abonnementsMembres) {
    const m = membreValide(a.membre_id)
    const c = typeof a.client_stripe === 'string' ? a.client_stripe.trim() : ''
    if (m && a.compte === 'melanie' && ID_CLIENT.test(c)) u.unir(mem(m), cus(c))
  }
  for (const [c, e] of liens.emailsClients ?? new Map<string, string | null>()) {
    const propre = normaliserEmail(e)
    if (ID_CLIENT.test(c) && propre) u.unir(cus(c), mail(propre))
  }

  const groupes = new Map<string, GroupeIdentites>()
  for (const a of abonnements) {
    const cle = a.clientStripe ? u.trouver(cus(a.clientStripe)) : `seul:${a.id}`
    const g = groupes.get(cle) ?? { abonnements: [], membres: [], telegramIds: [] }
    if (!g.abonnements.some(x => x.id === a.id)) g.abonnements.push(a)
    groupes.set(cle, g)
  }
  // Les fiches et comptes Telegram de chaque groupe (pour le prenom et le journal).
  for (const r of liens.rattachements) {
    const c = clientMelanieDuRattachement(r)
    const m = membreValide(r.membre_id)
    const t = idTelegram(r.telegram_id)
    const racine = c ? u.trouver(cus(c)) : m ? u.trouver(mem(m)) : t ? u.trouver(tg(t)) : null
    const g = racine ? groupes.get(racine) : undefined
    if (!g) continue
    if (m && !g.membres.includes(m)) g.membres.push(m)
    if (t && !g.telegramIds.includes(t)) g.telegramIds.push(t)
  }
  for (const a of liens.abonnementsMembres) {
    const m = membreValide(a.membre_id)
    if (!m) continue
    const g = groupes.get(u.trouver(mem(m)))
    if (g && !g.membres.includes(m)) g.membres.push(m)
  }
  return [...groupes.values()]
}

/** Les groupes a deux abonnements vivants ou plus (vivantPourAlerte), abonnements tries par id. */
export function doublonsAAlerter(groupes: readonly GroupeIdentites[], o: { depuisMs?: number | null } = {}): GroupeIdentites[] {
  const r: GroupeIdentites[] = []
  for (const g of groupes) {
    const vivants = g.abonnements.filter(a => vivantPourAlerte(a, o)).sort((a, b) => (a.id < b.id ? -1 : a.id > b.id ? 1 : 0))
    if (vivants.length >= 2) r.push({ ...g, abonnements: vivants })
  }
  return r
}

/** La cle d'idempotence : une alerte par ENSEMBLE d'abonnements (ids tries). */
export function cleEnsembleDoublon(abonnements: readonly Pick<AbonnementResume, 'id'>[]): string {
  return [...new Set(abonnements.map(a => a.id))].sort().join(',')
}

/**
 * Un mensuel et un forfait de 3 mois sur deux adresses differentes : la
 * bascule du matin (meme adresse seulement) ne l'a pas faite. `emailDuClient`
 * rend l'email lu chez Stripe (null = inconnu : on ne l'affirme pas).
 */
export function mensuelEtForfaitSurDeuxAdresses(
  abonnements: readonly AbonnementResume[],
  emailDuClient: (client: string | null) => string | null,
): boolean {
  const formule = (a: AbonnementResume) => {
    const l = libelleFormule(a)
    return l === 'au mois' ? 'mensuel' : l === 'forfait de 3 mois' ? 'forfait' : null
  }
  const mensuels = abonnements.filter(a => formule(a) === 'mensuel')
  const forfaits = abonnements.filter(a => formule(a) === 'forfait')
  for (const m of mensuels) {
    for (const f of forfaits) {
      const em = normaliserEmail(emailDuClient(m.clientStripe))
      const ef = normaliserEmail(emailDuClient(f.clientStripe))
      if (em && ef && em !== ef) return true
    }
  }
  return false
}

/** La regle du journal (cockpit_liveclub_gestes, geste 'rappel') : details.ensemble = cleEnsembleDoublon. */
export const REGLE_ALERTE_DOUBLON = 'doublon_abonnements_alerte'

export const MARQUEUR_ALERTE_DOUBLON = "[système] Alerte « abonnements en double », envoyée automatiquement par le passage du matin (ce n'est pas une question de l'équipe)."

/** Le prenom seul (premier mot), ou null. */
export function prenomSeul(prenom: string | null | undefined): string | null {
  const p = typeof prenom === 'string' ? prenom.trim().split(/\s+/)[0] ?? '' : ''
  return p ? p.slice(0, 40) : null
}

/**
 * Le texte de l'alerte a l'equipe : le prenom seul, le nombre d'abonnements,
 * pour chacun la formule, le prix et la prochaine echeance, et la phrase de
 * la bascule quand c'est un mensuel plus un forfait sur deux adresses.
 * Aucun email ni identifiant Stripe.
 */
export function texteAlerteDoublon(o: {
  prenom: string | null
  abonnements: readonly AbonnementResume[]
  deuxAdresses: boolean
}): string {
  const qui = prenomSeul(o.prenom) ?? 'Un membre'
  const n = o.abonnements.length
  return [
    `Live Club, abonnements en double : ${qui} a ${n} abonnements actifs en même temps.`,
    o.abonnements.map(ligneAbonnementDoublon).join('\n'),
    ...(o.deuxAdresses ? ['Un mensuel et un forfait de 3 mois sur deux adresses différentes : la bascule du matin (même adresse seulement) ne l\'a pas faite.'] : []),
    `Rien n'a été touché chez Stripe : à régler à la main (garder le bon, arrêter ou rembourser l'autre).`,
  ].join('\n\n')
}
