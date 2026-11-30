// Connexion par passkey (WebAuthn : visage ou empreinte) (30/11/2026) : les
// regles, sans base ni reseau. Le serveur : passkey.ts. Les routes :
// /api/cockpit/passkey/*. Migration : 20261130120000_aok_passkeys.sql (tables
// aok_passkeys et aok_passkey_challenges, serveur seul).
//
// Livre pour le Cockpit, pense pour s'ouvrir aux membres :
// - la cle est rattachee au profil commun (profiles.id), l'acces a l'app
//   (cockpit_allowlist) est relu a CHAQUE connexion, apres la signature ;
// - rpID aoknowledge.com par defaut (une passkey pour tous les sous-domaines),
//   origines acceptees en liste, par app.
// La session s'ouvre comme pour le lien magique : generateLink('recovery') du
// service role, sans email (genererJetonConnexion de cockpit-lien-magique.ts),
// puis verifyOtp({ token_hash }) dans le cockpit.
//
// Jamais le challenge, l'IP ni le token_hash dans un log ni en base : leurs
// HMAC (base) ou 8 caracteres de HMAC (log).

import { createHmac } from 'node:crypto'
import type { JetonSupabase, Reponse } from './cockpit-lien-magique-pur'

/**
 * Le type du jeton Supabase, le meme que celui du lien magique (TYPE_JETON_SUPABASE
 * de cockpit-lien-magique-pur.ts : le script de verification controle l'egalite).
 * Repete ici parce que Node, qui lance les scripts de verification, n'importe
 * une valeur d'un autre .ts qu'avec son extension.
 */
export const TYPE_JETON_SUPABASE = 'recovery'

// ---------------------------------------------------------------------------
// Constantes (pensees pour des centaines de comptes)
// ---------------------------------------------------------------------------

/** Un challenge vit 5 minutes et ne sert qu'une fois. */
export const CHALLENGE_VALIDITE_MINUTES = 5
/** Demandes de connexion par IP. */
export const CONNEXION_IP_HEURE = 20
export const CONNEXION_IP_JOUR = 100
/** Toutes les demandes (connexion et enregistrement), toutes IP confondues. */
export const DEMANDES_TOTAL_HEURE = 2000
/** Verifications ratees (signature, compte refuse) d'un meme compte : au-dela, il passe par l'email pour l'heure. */
export const ECHECS_COMPTE_HEURE = 10
/** Demandes d'enregistrement d'un meme compte. */
export const ENREGISTREMENTS_COMPTE_HEURE = 10
/** Appareils par compte. */
export const PASSKEYS_MAX_PAR_COMPTE = 10
/** Le journal des demandes ne garde que 30 jours. */
export const JOURNAL_JOURS = 30
export const RP_ID_DEFAUT = 'aoknowledge.com'
export const RP_NOM = 'AO Knowledge'
export const ORIGINES_COCKPIT_DEFAUT = ['https://cockpit.aoknowledge.com']
export const NOM_MAX = 60

export type Ceremonie = 'connexion' | 'enregistrement'
export type Issue =
  | 'emis' | 'ok' | 'limite' | 'expire' | 'inconnue' | 'signature' | 'hors_allowlist' | 'compte' | 'generation' | 'doublon' | 'plein'

export const MESSAGES = {
  inconnue: "Cet appareil n'est pas enregistré. Connectez-vous par email, puis enregistrez-le.",
  lecture: "La réponse de l'appareil n'est pas lisible. Réessayez, ou connectez-vous par email.",
  expire: 'La demande a expiré. Réessayez.',
  signature: "L'appareil n'a pas été reconnu. Réessayez, ou connectez-vous par email.",
  refuse: "Ce compte n'ouvre plus le Cockpit. Connectez-vous par email si vous pensez que c'est une erreur.",
  limite: "Trop d'essais d'affilée. Connectez-vous par email, ou réessayez dans une heure.",
  generation: "La connexion n'a pas pu être préparée. Réessayez dans un moment, ou connectez-vous par email.",
  indisponible: 'La connexion par passkey ne répond pas pour le moment. Connectez-vous par email.',
  coupe: 'La connexion par passkey est coupée pour le moment. Connectez-vous par email.',
  plein: `Ce compte a déjà ${PASSKEYS_MAX_PAR_COMPTE} appareils. Retirez-en un avant d'en ajouter un autre.`,
  doublon: 'Cet appareil est déjà enregistré sur ce compte.',
  enregistrement: "L'appareil n'a pas pu être enregistré. Réessayez.",
} as const

const refus = (erreur: keyof typeof MESSAGES, status: number): Reponse =>
  ({ status, corps: { ok: false, erreur, message: MESSAGES[erreur] } })

// ---------------------------------------------------------------------------
// Configuration : rpID et origines
// ---------------------------------------------------------------------------

export type ConfigWebAuthn = { rpId: string; origines: string[] }

const HOTE = /^(?=.{1,253}$)([a-z0-9]([a-z0-9-]{0,61}[a-z0-9])?)(\.[a-z0-9]([a-z0-9-]{0,61}[a-z0-9])?)*$/

/**
 * rpID et origines acceptees. Regle WebAuthn : l'hote de chaque origine doit
 * etre le rpID ou un de ses sous-domaines (rpID = suffixe de domaine
 * enregistrable de l'origine). https obligatoire, sauf http://localhost (dev).
 * Une origine qui ne tient pas la regle est ecartee ; aucune origine valable :
 * null (la route rend 503 'config').
 */
export function lireConfig(env: { rpId?: string | null; origines?: string | null }, originesDefaut: string[]): ConfigWebAuthn | null {
  const rpId = (env.rpId?.trim() || RP_ID_DEFAUT).toLowerCase()
  if (!HOTE.test(rpId)) return null
  const brutes = env.origines?.trim() ? env.origines.split(',') : originesDefaut
  const origines: string[] = []
  for (const b of brutes) {
    let u: URL
    try { u = new URL(b.trim()) } catch { continue }
    const local = u.protocol === 'http:' && u.hostname === 'localhost'
    if (u.protocol !== 'https:' && !local) continue
    if (u.pathname !== '/' || u.search || u.hash || u.username || u.password) continue
    const hote = u.hostname.toLowerCase()
    if (hote !== rpId && !hote.endsWith(`.${rpId}`)) continue
    if (!origines.includes(u.origin)) origines.push(u.origin)
  }
  return origines.length ? { rpId, origines } : null
}

// ---------------------------------------------------------------------------
// HMAC (cles derivees du secret du serveur, une par usage)
// ---------------------------------------------------------------------------

const USAGE_CHALLENGE = 'aok/passkey/challenge/v1'
const USAGE_IP = 'aok/passkey/ip/v1'

const hmac = (secret: string, usage: string, valeur: string) =>
  createHmac('sha256', createHmac('sha256', secret).update(usage, 'utf8').digest()).update(valeur, 'utf8').digest('hex')

export const hmacChallenge = (secret: string, challenge: string) => hmac(secret, USAGE_CHALLENGE, challenge)
export const hmacIp = (secret: string, ip: string | null) => hmac(secret, USAGE_IP, ip ?? 'aucune')
export const ref = (h: string) => h.slice(0, 8)

// ---------------------------------------------------------------------------
// Lecture de la reponse du navigateur
// ---------------------------------------------------------------------------

const B64URL = /^[A-Za-z0-9_-]+$/

export type ReponseLue = {
  credentialId: string
  challenge: string
  typeClient: string
  origine: string
  /** Pour une connexion : l'identifiant de l'utilisateur rendu par l'appareil (le profile_id), s'il y est. */
  userHandle: string | null
}

function base64urlTexte(v: string): string | null {
  if (!B64URL.test(v) || v.length > 20000) return null
  try { return Buffer.from(v, 'base64url').toString('utf8') } catch { return null }
}

/**
 * Lit la reponse de startRegistration / startAuthentication : l'identifiant
 * de la cle et le challenge signe (dans clientDataJSON). Ne verifie AUCUNE
 * signature : c'est le travail de simplewebauthn, apres la consommation du
 * challenge. null si la forme ne va pas.
 */
export function lireReponse(brut: unknown): ReponseLue | null {
  if (!brut || typeof brut !== 'object') return null
  const r = brut as { id?: unknown; rawId?: unknown; type?: unknown; response?: { clientDataJSON?: unknown; userHandle?: unknown } }
  if (typeof r.id !== 'string' || r.id.length < 16 || r.id.length > 1400 || !B64URL.test(r.id)) return null
  if (r.rawId !== r.id || r.type !== 'public-key') return null
  if (!r.response || typeof r.response !== 'object' || typeof r.response.clientDataJSON !== 'string') return null
  const texte = base64urlTexte(r.response.clientDataJSON)
  if (!texte) return null
  let cd: { challenge?: unknown; type?: unknown; origin?: unknown }
  try { cd = JSON.parse(texte) } catch { return null }
  if (typeof cd.challenge !== 'string' || !B64URL.test(cd.challenge) || cd.challenge.length < 16 || cd.challenge.length > 200) return null
  if (typeof cd.type !== 'string' || typeof cd.origin !== 'string') return null
  let userHandle: string | null = null
  if (typeof r.response.userHandle === 'string' && r.response.userHandle) {
    userHandle = base64urlTexte(r.response.userHandle)
    if (userHandle === null) return null
  }
  return { credentialId: r.id, challenge: cd.challenge, typeClient: cd.type, origine: cd.origin, userHandle }
}

/** Le nom d'un appareil : celui tape (nettoye), sinon deduit du navigateur. */
export function nomAppareil(brut: unknown, userAgent: string | null): string {
  if (typeof brut === 'string') {
    const n = brut.replace(/[\u0000-\u001f\u007f]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, NOM_MAX).trim()
    if (n) return n
  }
  const ua = userAgent ?? ''
  if (/iPhone/i.test(ua)) return 'iPhone'
  if (/iPad/i.test(ua)) return 'iPad'
  if (/Android/i.test(ua)) return 'Téléphone Android'
  if (/Macintosh|Mac OS X/i.test(ua)) return 'Mac'
  if (/Windows/i.test(ua)) return 'PC Windows'
  if (/Linux/i.test(ua)) return 'Ordinateur Linux'
  return 'Appareil'
}

// ---------------------------------------------------------------------------
// Options (connexion et enregistrement)
// ---------------------------------------------------------------------------

export type CompteursIp = { ipHeure: number; ipJour: number; totalHeure: number }

export function limiteConnexion(c: CompteursIp): boolean {
  return c.ipHeure >= CONNEXION_IP_HEURE || c.ipJour >= CONNEXION_IP_JOUR || c.totalHeure >= DEMANDES_TOTAL_HEURE
}

export type LigneDemande = {
  ceremonie: Ceremonie
  challengeHmac: string | null
  ipHmac: string
  profileId: string | null
  issue: 'emis' | 'limite' | 'plein'
  validiteMinutes: number | null
}

export type TxOptions = {
  compterIp(ipHmac: string): Promise<CompteursIp>
  /** Enregistre la ligne, puis purge le journal au-dela de JOURNAL_JOURS. */
  consigner(l: LigneDemande): Promise<void>
}

export type OptionsGenerees = { options: Record<string, unknown>; challenge: string }

export type PortsOptionsConnexion = {
  secret: string
  /** Verrou par IP (deux demandes simultanees d'une IP ne passent pas sous le plafond ensemble). */
  dansVerrou<T>(ipHmac: string, f: (tx: TxOptions) => Promise<T>): Promise<T>
  generer(): Promise<OptionsGenerees>
  journal(ligne: string): void
  codeErreur(err: unknown): string
}

/** POST /api/cockpit/passkey/connexion/options : un challenge de connexion. */
export async function optionsConnexion(ip: string | null, p: PortsOptionsConnexion): Promise<Reponse> {
  const ipHmac = hmacIp(p.secret, ip)
  try {
    return await p.dansVerrou(ipHmac, async tx => {
      const c = await tx.compterIp(ipHmac)
      if (limiteConnexion(c)) {
        await tx.consigner({ ceremonie: 'connexion', challengeHmac: null, ipHmac, profileId: null, issue: 'limite', validiteMinutes: null })
        p.journal(`options connexion ip=${ref(ipHmac)} : limite`)
        return refus('limite', 429)
      }
      const g = await p.generer()
      await tx.consigner({
        ceremonie: 'connexion', challengeHmac: hmacChallenge(p.secret, g.challenge), ipHmac, profileId: null,
        issue: 'emis', validiteMinutes: CHALLENGE_VALIDITE_MINUTES,
      })
      return { status: 200, corps: { ok: true, options: g.options } }
    })
  } catch (err) {
    p.journal(`options connexion ip=${ref(ipHmac)} : base ${p.codeErreur(err)}`)
    return refus('indisponible', 503)
  }
}

export type CompteursCompte = { enregistrementsHeure: number; passkeys: number; totalHeure: number }

export type TxOptionsEnregistrement = TxOptions & {
  compterCompte(profileId: string): Promise<CompteursCompte>
  existantes(profileId: string): Promise<{ credentialId: string; transports: string[] }[]>
  identite(profileId: string): Promise<{ email: string | null } | null>
}

export type PortsOptionsEnregistrement = {
  secret: string
  dansVerrou<T>(profileId: string, f: (tx: TxOptionsEnregistrement) => Promise<T>): Promise<T>
  generer(p: { profileId: string; nomUtilisateur: string; exclure: { credentialId: string; transports: string[] }[] }): Promise<OptionsGenerees>
  journal(ligne: string): void
  codeErreur(err: unknown): string
}

/** POST /api/cockpit/passkey/enregistrement/options : session Cockpit exigee (route). */
export async function optionsEnregistrement(profileId: string, ip: string | null, p: PortsOptionsEnregistrement): Promise<Reponse> {
  const ipHmac = hmacIp(p.secret, ip)
  const cid = profileId.slice(0, 8)
  try {
    return await p.dansVerrou(profileId, async tx => {
      const c = await tx.compterCompte(profileId)
      if (c.enregistrementsHeure >= ENREGISTREMENTS_COMPTE_HEURE || c.totalHeure >= DEMANDES_TOTAL_HEURE) {
        await tx.consigner({ ceremonie: 'enregistrement', challengeHmac: null, ipHmac, profileId, issue: 'limite', validiteMinutes: null })
        p.journal(`options enregistrement compte=${cid} : limite`)
        return refus('limite', 429)
      }
      if (c.passkeys >= PASSKEYS_MAX_PAR_COMPTE) {
        await tx.consigner({ ceremonie: 'enregistrement', challengeHmac: null, ipHmac, profileId, issue: 'plein', validiteMinutes: null })
        return refus('plein', 409)
      }
      const qui = await tx.identite(profileId)
      if (!qui) return refus('enregistrement', 404)
      const exclure = await tx.existantes(profileId)
      const g = await p.generer({ profileId, nomUtilisateur: qui.email ?? profileId, exclure })
      await tx.consigner({
        ceremonie: 'enregistrement', challengeHmac: hmacChallenge(p.secret, g.challenge), ipHmac, profileId,
        issue: 'emis', validiteMinutes: CHALLENGE_VALIDITE_MINUTES,
      })
      return { status: 200, corps: { ok: true, options: g.options } }
    })
  } catch (err) {
    p.journal(`options enregistrement compte=${cid} : base ${p.codeErreur(err)}`)
    return refus('indisponible', 503)
  }
}

// ---------------------------------------------------------------------------
// Consommation d'un challenge (commune)
// ---------------------------------------------------------------------------

export type ChallengeConsomme =
  | { etat: 'ok'; id: number; profileId: string | null }
  | { etat: 'inconnu' | 'expire' | 'utilise' }

// ---------------------------------------------------------------------------
// Enregistrement (verification)
// ---------------------------------------------------------------------------

export type CleVerifiee = {
  credentialId: string
  clePublique: Uint8Array
  compteur: number
  transports: string[]
  multiAppareils: boolean
  sauvegardee: boolean
}

export type PortsEnregistrement = {
  secret: string
  config: ConfigWebAuthn
  /**
   * Pose utilise_le si le challenge existe, est d'enregistrement, a ce compte,
   * pas encore utilise et pas expire (horloge de la base). Atomique : un
   * challenge ne sert qu'une fois.
   */
  consommer(challengeHmac: string, ceremonie: Ceremonie, profileId: string | null): Promise<ChallengeConsomme>
  verifier(p: { reponse: unknown; challenge: string; config: ConfigWebAuthn }): Promise<{ ok: true; cle: CleVerifiee } | { ok: false; raison: string }>
  compterPasskeys(profileId: string): Promise<number>
  /** Insere la cle ; 'doublon' si le credential_id existe deja. */
  inserer(profileId: string, cle: CleVerifiee, nom: string): Promise<{ ok: true; id: number } | { ok: false; doublon: true }>
  issue(challengeId: number, issue: Issue, passkeyId: number | null): Promise<void>
  journal(ligne: string): void
  codeErreur(err: unknown): string
}

export async function verifierEnregistrement(
  profileId: string, corps: { reponse?: unknown; nom?: unknown } | null, userAgent: string | null, p: PortsEnregistrement,
): Promise<Reponse> {
  const lue = lireReponse(corps?.reponse)
  if (!lue || lue.typeClient !== 'webauthn.create') return refus('lecture', 400)
  const cid = profileId.slice(0, 8)
  const ch = hmacChallenge(p.secret, lue.challenge)
  try {
    const c = await p.consommer(ch, 'enregistrement', profileId)
    if (c.etat !== 'ok') {
      p.journal(`enregistrement compte=${cid} challenge=${ref(ch)} : ${c.etat}`)
      return refus('expire', 410)
    }
    const v = await p.verifier({ reponse: corps?.reponse, challenge: lue.challenge, config: p.config })
    if (!v.ok) {
      await p.issue(c.id, 'signature', null)
      p.journal(`enregistrement compte=${cid} : refuse (${v.raison})`)
      return refus('enregistrement', 400)
    }
    if ((await p.compterPasskeys(profileId)) >= PASSKEYS_MAX_PAR_COMPTE) {
      await p.issue(c.id, 'plein', null)
      return refus('plein', 409)
    }
    const nom = nomAppareil(corps?.nom, userAgent)
    const r = await p.inserer(profileId, v.cle, nom)
    if (!r.ok) {
      await p.issue(c.id, 'doublon', null)
      return refus('doublon', 409)
    }
    await p.issue(c.id, 'ok', r.id)
    p.journal(`enregistrement compte=${cid} : ok`)
    return { status: 200, corps: { ok: true, appareil: { id: r.id, nom } } }
  } catch (err) {
    p.journal(`enregistrement compte=${cid} : base ${p.codeErreur(err)}`)
    return refus('indisponible', 503)
  }
}

// ---------------------------------------------------------------------------
// Connexion (verification)
// ---------------------------------------------------------------------------

export type PasskeyStockee = {
  id: number
  profileId: string
  credentialId: string
  clePublique: Uint8Array
  compteur: number
  transports: string[]
}

/** Le compte relu a CHAQUE connexion. */
export type CompteConnexion = {
  /** Dans cockpit_allowlist (le controle de l'app, a part de la cle). */
  autorise: boolean
  /** auth.users.email tel que stocke (pour generateLink), ou null. */
  emailConnexion: string | null
}

export type PortsConnexion = {
  secret: string
  config: ConfigWebAuthn
  consommer(challengeHmac: string, ceremonie: Ceremonie, profileId: string | null): Promise<ChallengeConsomme>
  passkey(credentialId: string): Promise<PasskeyStockee | null>
  echecsCompteHeure(profileId: string): Promise<number>
  verifier(p: { reponse: unknown; challenge: string; passkey: PasskeyStockee; config: ConfigWebAuthn }): Promise<{ ok: true; compteur: number } | { ok: false; raison: string }>
  compte(profileId: string): Promise<CompteConnexion | null>
  marquerUtilisee(passkeyId: number, compteur: number): Promise<void>
  issue(challengeId: number, issue: Issue, profileId: string | null, passkeyId: number | null): Promise<void>
  /** generateLink({ type: 'recovery', email }) du lien magique : ne cree jamais de compte, n'envoie rien. */
  genererJeton(emailConnexion: string): Promise<JetonSupabase>
  journal(ligne: string): void
  codeErreur(err: unknown): string
}

/**
 * POST /api/cockpit/passkey/connexion. Ordre : lecture, challenge consomme
 * (une seule fois), cle retrouvee, cadence du compte, signature verifiee,
 * PUIS l'allowlist relue (un refus d'allowlist ne se lit qu'avec une vraie
 * signature), puis le jeton Supabase du compte.
 */
export async function connecter(brut: unknown, p: PortsConnexion): Promise<Reponse> {
  const lue = lireReponse(brut)
  if (!lue || lue.typeClient !== 'webauthn.get') return refus('lecture', 400)
  const ch = hmacChallenge(p.secret, lue.challenge)
  const qui = `challenge=${ref(ch)}`

  let c: ChallengeConsomme
  let cle: PasskeyStockee | null
  try {
    c = await p.consommer(ch, 'connexion', null)
    if (c.etat !== 'ok') {
      p.journal(`connexion ${qui} : ${c.etat}`)
      return refus('expire', 410)
    }
    cle = await p.passkey(lue.credentialId)
  } catch (err) {
    p.journal(`connexion ${qui} : base ${p.codeErreur(err)}`)
    return refus('indisponible', 503)
  }
  const challengeId = c.id
  const marquer = async (issue: Issue, profileId: string | null, passkeyId: number | null) => {
    try { await p.issue(challengeId, issue, profileId, passkeyId) } catch (err) { p.journal(`connexion ${qui} : journal ${p.codeErreur(err)}`) }
  }

  if (!cle) {
    await marquer('inconnue', null, null)
    p.journal(`connexion ${qui} : cle inconnue`)
    return refus('inconnue', 404)
  }
  const cid = cle.profileId.slice(0, 8)
  if (lue.userHandle !== null && lue.userHandle.toLowerCase() !== cle.profileId.toLowerCase()) {
    await marquer('signature', cle.profileId, cle.id)
    p.journal(`connexion ${qui} compte=${cid} : userHandle d'un autre compte`)
    return refus('signature', 401)
  }

  let compte: CompteConnexion | null
  try {
    if ((await p.echecsCompteHeure(cle.profileId)) >= ECHECS_COMPTE_HEURE) {
      await marquer('limite', cle.profileId, cle.id)
      p.journal(`connexion ${qui} compte=${cid} : limite`)
      return refus('limite', 429)
    }
    const v = await p.verifier({ reponse: brut, challenge: lue.challenge, passkey: cle, config: p.config })
    if (!v.ok) {
      await marquer('signature', cle.profileId, cle.id)
      p.journal(`connexion ${qui} compte=${cid} : signature refusee (${v.raison})`)
      return refus('signature', 401)
    }
    // L'allowlist, relue a chaque connexion : la cle n'ouvre qu'un compte encore autorise.
    compte = await p.compte(cle.profileId)
    if (!compte || !compte.autorise || !compte.emailConnexion) {
      await marquer(!compte || !compte.emailConnexion ? 'compte' : 'hors_allowlist', cle.profileId, cle.id)
      p.journal(`connexion ${qui} compte=${cid} : refuse (${!compte ? 'compte absent' : !compte.autorise ? 'hors allowlist' : 'sans email'})`)
      return refus('refuse', 403)
    }
    await p.marquerUtilisee(cle.id, v.compteur)
  } catch (err) {
    p.journal(`connexion ${qui} compte=${cid} : base ${p.codeErreur(err)}`)
    return refus('indisponible', 503)
  }

  let j: JetonSupabase
  try {
    j = await p.genererJeton(compte.emailConnexion)
  } catch (err) {
    j = { ok: false, erreur: p.codeErreur(err) }
  }
  if (!j.ok || j.userId.toLowerCase() !== cle.profileId.toLowerCase() || j.type !== TYPE_JETON_SUPABASE || !j.tokenHash) {
    await marquer('generation', cle.profileId, cle.id)
    p.journal(`connexion ${qui} compte=${cid} : generation impossible (${j.ok ? `jeton d'un autre compte ou type ${j.type}` : j.erreur})`)
    return refus('generation', 502)
  }
  await marquer('ok', cle.profileId, cle.id)
  p.journal(`connexion ${qui} compte=${cid} : jeton rendu`)
  return { status: 200, corps: { ok: true, token_hash: j.tokenHash, type: TYPE_JETON_SUPABASE } }
}

/**
 * Le corps JSON d'une route passkey. Plus large que lireCorps (2 000
 * caracteres) : une reponse d'enregistrement porte l'attestation et la cle
 * publique (une cle RSA de Windows Hello depasse 2 000 caracteres).
 */
export const CORPS_PASSKEY_MAX = 16_000
export function lireCorpsPasskey(brut: string): Record<string, unknown> | null {
  if (brut.length > CORPS_PASSKEY_MAX) return null
  try {
    const o: unknown = JSON.parse(brut || '{}')
    return o && typeof o === 'object' && !Array.isArray(o) ? (o as Record<string, unknown>) : null
  } catch {
    return null
  }
}

/** Un identifiant d'appareil lu dans une requete de retrait. */
export function lireIdAppareil(v: unknown): number | null {
  const n = typeof v === 'string' && /^\d{1,15}$/.test(v) ? Number(v) : v
  return typeof n === 'number' && Number.isSafeInteger(n) && n > 0 ? n : null
}
