// LE CODE PERSONNEL DE LA SEANCE OFFERTE (offre Noel 2026, partie 2 de la
// formation SMT). Brief D:\7_Agents\briefs\2026-12-08-noel-code-seance-offerte.md,
// migration sites/Aoknowledgecom/supabase/migrations/20261211120000_coaching_codes_offerts.sql.
//
// Ce fichier ne lit ni la base ni le reseau, et n'importe aucune valeur (seulement
// des types) : il se charge tel quel sous Node et il est verifie hors ligne par
// scripts/verifier-codes-noel.mjs.
//   1. le code : NOEL-XXXX-XXXX, alphabet sans 0, O, 1 ni I (genererCodeNoel,
//      normaliserCodeNoel) ;
//   2. la fenetre d'emission : un achat de la partie 2 fait du 14/12 00:00 au
//      24/12 23:59, heure de Paris (dansFenetreNoel) ;
//   3. le webhook de Cal : la reponse « code » (valeur simple ou { value }), les
//      types d'evenement de la seance offerte et leur coach (variable
//      CAL_TYPES_SEANCE_OFFERTE), l'etat d'un code a la reservation ;
//   4. la ligne de « Mon coaching » (textes du Marketing, mot pour mot).

import type { Coach, Reserver } from './pur'

export const ALPHABET_CODE = '23456789ABCDEFGHJKLMNPQRSTUVWXYZ'
export const FORMAT_CODE = /^NOEL-[2-9A-HJ-NP-Z]{4}-[2-9A-HJ-NP-Z]{4}$/
export const OFFRE_CODE = 'smt-partie-2'
/** La duree du droit offert : une seance d'une heure (l'evenement Cal fait 50 min). */
export const MINUTES_CODE = 60
/** Le coach du droit tant qu'Adrien n'a pas de compte Cal (decision du 08/12). */
export const COACH_CODE_DEFAUT: Coach = 'brice'

/** 8 caracteres de l'alphabet a partir d'octets aleatoires (32 symboles : un octet & 31, sans biais). */
export function genererCodeNoel(octets: Uint8Array): string {
  if (octets.length < 8) throw new Error('8 octets au moins')
  let s = ''
  for (let i = 0; i < 8; i++) s += ALPHABET_CODE[octets[i] & 31]
  return `NOEL-${s.slice(0, 4)}-${s.slice(4)}`
}

export const estCodeNoel = (v: unknown): v is string => typeof v === 'string' && FORMAT_CODE.test(v)

/**
 * Ce que le membre a tape, remis en forme : majuscules, sans espaces, tirets
 * remis a leur place (« noel abcd efgh », « NOELABCDEFGH »). null si ce n'est pas
 * un code de la forme attendue (un 0, un O, un 1 ou un I ne sont jamais dans un code).
 */
export function normaliserCodeNoel(v: unknown): string | null {
  if (typeof v !== 'string') return null
  const brut = v.toUpperCase().replace(/[\s\-_.]/g, '')
  if (brut.length > 40) return null
  const m = /^NOEL([2-9A-HJ-NP-Z]{8})$/.exec(brut)
  if (!m) return null
  const code = `NOEL-${m[1].slice(0, 4)}-${m[1].slice(4)}`
  return estCodeNoel(code) ? code : null
}

// ---------------------------------------------------------------------------
// La fenetre d'emission
// ---------------------------------------------------------------------------

export const FENETRE_NOEL = { du: '2026-12-14', au: '2026-12-24' } as const

/** Le jour d'un instant, a Paris : « 2026-12-14 ». null si la date est illisible. */
export function jourParis(d: Date | string | number): string | null {
  const t = d instanceof Date ? d.getTime() : typeof d === 'number' ? d : Date.parse(d)
  if (!Number.isFinite(t)) return null
  const p = new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Paris', year: 'numeric', month: '2-digit', day: '2-digit' })
    .formatToParts(new Date(t))
  const v = (k: string) => p.find(x => x.type === k)?.value ?? ''
  return `${v('year')}-${v('month')}-${v('day')}`
}

/** Un achat fait du 14/12 00:00 au 24/12 23:59:59, heure de Paris, donne un code. */
export function dansFenetreNoel(d: Date | string | number): boolean {
  const j = jourParis(d)
  return j !== null && j >= FENETRE_NOEL.du && j <= FENETRE_NOEL.au
}

/** La reference d'un achat, unique par achat : « paypal:<commande> », « stripe:<cs_...> » (source et reference de academie_acces). */
export function referenceAchat(source: 'paypal' | 'stripe', reference: string): string {
  return `${source}:${reference}`
}

// ---------------------------------------------------------------------------
// Le webhook de Cal
// ---------------------------------------------------------------------------

// La reponse « code » d'une reservation (payload.responses.code, valeur simple ou
// { value }) est lue par lireEvenementCal (pur.ts) : champ code de l'evenement.

const COACHS_CONNUS = ['brice', 'melanie', 'adrien'] as const

/**
 * Les types d'evenement Cal de la seance offerte (variable CAL_TYPES_SEANCE_OFFERTE) :
 * slugs ou ids, separes par des virgules ou des espaces, chacun avec son coach
 * apres un « = » (« 8219571, seance-offerte-de-noel, 9999999=adrien »). Sans coach :
 * Brice. Un second type (le Cal d'Adrien) s'ajoute ici, sans toucher au code.
 */
export function lireTypesOfferts(v: string | null | undefined): Map<string, Coach> {
  const m = new Map<string, Coach>()
  for (const brut of (v ?? '').split(/[\s,]+/)) {
    const [t, c] = brut.split('=').map(x => x.trim().toLowerCase())
    if (!t) continue
    const coach = (COACHS_CONNUS as readonly string[]).includes(c ?? '') ? c as Coach : COACH_CODE_DEFAUT
    m.set(t, coach)
  }
  return m
}

/** Le coach du type d'evenement s'il est une seance offerte (slug ou id), sinon null. */
export function coachDuTypeOffert(types: readonly string[], offerts: ReadonlyMap<string, Coach>): Coach | null {
  for (const t of types) {
    const c = offerts.get(t.trim().toLowerCase())
    if (c) return c
  }
  return null
}

/** Ce qu'il faut d'un code pour decider a la reservation. */
export type CodeAReserver = { id: string; code: string; droit_id: string | null; reservation_uid: string | null; retire_le: Date | string | null }

export type EtatCode = 'valide' | 'absent' | 'inconnu' | 'retire' | 'deja_utilise'

/**
 * Le code d'une reservation est-il bon ? valide : il existe, n'est pas retire, et
 * il est libre, ou deja pris par CE rendez-vous (evenement rejoue) ou par celui
 * qu'il remplace (report).
 */
export function etatCodeNoel(code: string | null, ligne: CodeAReserver | null, uid: string, ancienUid: string | null): EtatCode {
  if (!code) return 'absent'
  if (!ligne) return 'inconnu'
  if (ligne.retire_le) return 'retire'
  if (ligne.reservation_uid && ligne.reservation_uid !== uid && ligne.reservation_uid !== ancienUid) return 'deja_utilise'
  return 'valide'
}

const RAISON: Record<Exclude<EtatCode, 'valide'>, string> = {
  absent: 'aucun code dans la réservation',
  inconnu: 'code inconnu',
  retire: 'code retiré',
  deja_utilise: 'code déjà utilisé',
}

/** L'alerte a l'equipe quand une reservation de seance offerte n'a pas de code valable (sans email ni nom). */
export function texteAlerteCodeInvalide(d: { etat: Exclude<EtatCode, 'valide'>; uid: string; debut: string; annulee: boolean | null }): string {
  const quand = new Date(d.debut).toLocaleString('fr-FR', { timeZone: 'Europe/Paris', dateStyle: 'short', timeStyle: 'short' })
  const suite = d.annulee === true
    ? 'La réservation a été annulée par l\'API Cal.'
    : d.annulee === false
      ? 'L\'annulation par l\'API Cal a échoué : à annuler à la main dans Cal.'
      : 'Pas de clé API Cal : à annuler à la main dans Cal.'
  return `Séance offerte de Noël : réservation du ${quand} (uid ${d.uid.slice(0, 8)}) refusée, ${RAISON[d.etat]}. ${suite}`
}

// ---------------------------------------------------------------------------
// La ligne de « Mon coaching »
// ---------------------------------------------------------------------------

/** Un code du membre, tel que la route le lit. */
export type CodeDuMembre = { code: string; utilise_le: Date | string | null; coach: Coach }

export const TITRE_CODE = "1 séance d'1 h offerte"
export const LIBELLE_RESERVER_CODE = 'Réserver ma séance'
export const phraseCodeLibre = (code: string) =>
  `Ton code : ${code}. Choisis ton créneau, puis entre ce code au moment de réserver. Il sert une seule fois.`
export const PHRASE_CODE_UTILISE = 'Séance réservée. Le détail est dans ton mail de Cal.com.'

/** Le lien de reservation avec le code prerempli (?code=...), ou null si l'adresse n'est pas une adresse https. */
export function urlAvecCode(base: string | null | undefined, code: string): string | null {
  const b = (base ?? '').trim()
  if (!b) return null
  let u: URL
  try { u = new URL(b) } catch { return null }
  if (u.protocol !== 'https:') return null
  u.searchParams.set('code', code)
  return u.toString()
}

export type LigneCode = {
  cle: string; coach: Coach; coach_nom: string; famille: 'seances'; pack: null; titre: string
  total_min: number; faites_min: number; prevues_min: number; restantes_min: number; nb_faites: number; nb_prevues: number
  phrase: string; detail: string; reserver: Reserver
  /** Ce qui distingue la ligne d'un code : le site affiche le titre en premier, et pas de bouton une fois le code utilise. */
  code: { code: string; utilise: boolean }
}

/**
 * La ligne d'un code. Le bouton (« Réserver ma séance ») pointe vers l'evenement
 * Cal gratuit avec le code ; une fois le code utilise, ou sans adresse, la ligne
 * garde un bouton « Écrire à » (les anciennes versions du site en attendent un).
 */
export function ligneCode(c: CodeDuMembre, urlCal: string | null | undefined, noms: Record<string, string>): LigneCode {
  const utilise = Boolean(c.utilise_le)
  const url = utilise ? null : urlAvecCode(urlCal, c.code)
  const nom = noms[c.coach] ?? c.coach
  const reserver: Reserver = url
    ? { type: 'lien', url, libelle: LIBELLE_RESERVER_CODE }
    : { type: 'contact', coach: c.coach, libelle: `Écrire à ${nom}` }
  return {
    cle: `code:${c.code}`, coach: c.coach, coach_nom: nom, famille: 'seances', pack: null, titre: TITRE_CODE,
    total_min: MINUTES_CODE, faites_min: 0, prevues_min: utilise ? MINUTES_CODE : 0, restantes_min: utilise ? 0 : MINUTES_CODE,
    nb_faites: 0, nb_prevues: utilise ? 1 : 0,
    phrase: utilise ? PHRASE_CODE_UTILISE : phraseCodeLibre(c.code), detail: '', reserver,
    code: { code: c.code, utilise },
  }
}

/** La cle de ligne que resumerCoaching donne au droit d'un code (pur.ts, cleLigne) : la route la remplace par ligneCode. */
export const estCleLigneCode = (cle: string) => /:code:NOEL-/.test(cle)
