// TOUS LES FORFAITS DU LIVE CLUB, SITUES (Brice, 07/12/2026 : « Notre bot doit
// etre capable de comprendre tous les liens existants et donc tous les
// forfaits, de pouvoir les situer dans le Cockpit, tout en proposant le bon a
// une personne qui a envie de passer par le bot. »). Module PUR : aucune base,
// aucun reseau. scripts/verifier-forfaits.mjs le teste avec Node seul.
//
// LA table de correspondance unique : une periode (1, 3, 6 mois...) et un
// montant (ou un id de prix Stripe) donnent un libelle lisible, ex.
// « 3 mois · 239 € (Black Friday) ». Elle SITUE, elle ne juge jamais :
// « si le client est entre a 249 ou 239 en dehors des dates, tant pis, le
// client a acces a ce qu'on lui a vendu » (Brice, 07/12). Un abonnement de
// 3 mois, quel que soit son montant et sa date d'achat, est un forfait de
// 3 mois valide : la formule se lit sur la periode du prix (pur.ts,
// formuleDuPrix), jamais sur le montant. Un montant inconnu se dit
// « (prix non répertorié) », pour l'equipe seulement, jamais au membre.

import { formaterMontant } from './pur'

/** Le mensuel du Live Club, 99 EUR (meme id que changement-formule-pur.ts, PRIX_MENSUEL_LIVECLUB). */
const PRIX_MENSUEL_99 = 'price_1TdA3RCbHiN0O0XixdHcppnE'
/** LE prix du forfait de 3 mois hors promo, 267 EUR : celui que le bot propose (cockpit-gestes-membre-pur.ts, PRIX_REFERENCE_PAR_DEFAUT). */
export const PRIX_FORFAIT_3_MOIS_267 = 'price_1UdsPkCbHiN0O0XiPgpXJIIt'
/** Le forfait de 3 mois a 239 EUR negocie par Adil (lien encore actif). Jamais propose par le bot. */
export const PRIX_FORFAIT_3_MOIS_ADIL = 'price_1UeGf4CbHiN0O0Xi0vQFXXQy'

export type FormuleSituee = 'mensuel' | 'forfait_3_mois' | 'forfait_6_mois' | 'autre'

export type PrixConnu = {
  mois: number
  centimes: number
  /** L'id Stripe quand il est connu (compte de Melanie). */
  prixId: string | null
  /** La precision entre parentheses du libelle, ou null. */
  note: string | null
}

/**
 * Les prix connus du Live Club. Un prix de 3 mois a 239 ou 249 EUR n'est
 * JAMAIS propose par le bot (cockpit-gestes-membre-pur.ts,
 * MONTANTS_JAMAIS_REFERENCE), mais un membre qui l'a achete le garde, a
 * n'importe quelle date, renouvele a ce prix.
 */
export const PRIX_LIVE_CLUB_CONNUS: readonly PrixConnu[] = [
  { mois: 1, centimes: 9900, prixId: PRIX_MENSUEL_99, note: null },
  { mois: 1, centimes: 13900, prixId: null, note: null },
  { mois: 3, centimes: 23900, prixId: PRIX_FORFAIT_3_MOIS_ADIL, note: 'Black Friday' },
  { mois: 3, centimes: 24900, prixId: null, note: 'ancien prix Black Friday' },
  { mois: 3, centimes: 26700, prixId: PRIX_FORFAIT_3_MOIS_267, note: null },
]

/**
 * Le nombre de mois d'une periode, sous toutes ses formes : un objet
 * price.recurring de Stripe ({ interval, interval_count }), la periodicite du
 * bot (« mois », « 3 mois ») ou celle de cockpit_abonnements (« month »,
 * « quarter », « year »). null si illisible.
 */
export function moisDePeriode(x: unknown): number | null {
  if (x && typeof x === 'object') {
    const r = x as { interval?: unknown; interval_count?: unknown }
    const n = typeof r.interval_count === 'number' && r.interval_count > 0 ? r.interval_count : 1
    if (r.interval === 'month') return n
    if (r.interval === 'year') return 12 * n
    return null
  }
  if (typeof x !== 'string') return null
  const s = x.trim().toLowerCase()
  if (['month', 'monthly', 'mois', 'mensuel', '1 mois'].includes(s)) return 1
  if (['quarter', 'quarterly', 'trimestre', 'trimestriel'].includes(s)) return 3
  if (['semester', 'half_year', 'semestre', 'semestriel'].includes(s)) return 6
  if (['year', 'yearly', 'an', 'annuel', 'annee', 'année'].includes(s)) return 12
  const m = /^(\d{1,2}) ?(mois|months?)$/.exec(s)
  return m ? Number(m[1]) : null
}

export function formuleDeMois(mois: number | null): FormuleSituee {
  return mois === 1 ? 'mensuel' : mois === 3 ? 'forfait_3_mois' : mois === 6 ? 'forfait_6_mois' : 'autre'
}

export type ForfaitSitue = {
  formule: FormuleSituee
  mois: number | null
  centimes: number | null
  /** Le prix trouve dans la table, ou null (montant non repertorie ou non lu). */
  connu: PrixConnu | null
  /** « 3 mois · 239 € (Black Friday) », « mois · 99 € », « 3 mois · 255 € (prix non répertorié) ». */
  libelle: string
}

/**
 * Situe un abonnement : sa periode (sous toute forme, voir moisDePeriode), son
 * montant par periode en centimes (avant remise), et l'id de son prix s'il
 * est lu. L'id gagne sur le montant ; sinon le couple (mois, montant).
 */
export function situerForfait(o: { periode: unknown; centimes: number | null | undefined; prixId?: string | null; devise?: string | null }): ForfaitSitue {
  const parId = o.prixId ? PRIX_LIVE_CLUB_CONNUS.find(p => p.prixId === o.prixId) ?? null : null
  const mois = parId?.mois ?? moisDePeriode(o.periode)
  const centimes = typeof o.centimes === 'number' && Number.isFinite(o.centimes) ? Math.round(o.centimes) : (parId?.centimes ?? null)
  const devise = (o.devise ?? 'eur').toLowerCase()
  const connu = parId ?? (mois !== null && centimes !== null && devise === 'eur'
    ? PRIX_LIVE_CLUB_CONNUS.find(p => p.mois === mois && p.centimes === centimes) ?? null
    : null)
  const periode = mois === null ? 'formule non lue' : mois === 1 ? 'mois' : `${mois} mois`
  let prix: string
  if (centimes === null) prix = 'montant non lu'
  else {
    const montant = formaterMontant(centimes, devise)
    // Le forfait de 6 mois n'a pas de prix repertorie : son montant suffit (jamais mis en avant).
    const note = connu ? connu.note : mois === 6 ? null : 'prix non répertorié'
    prix = note ? `${montant} (${note})` : montant
  }
  return { formule: formuleDeMois(mois), mois, centimes, connu, libelle: `${periode} · ${prix}` }
}

/** Un abonnement lu par le bot (AbonnementResume) : periodicite « mois », « 3 mois », montant avant remise. */
export function situerAbonnement(a: { periodicite: string | null; montantPeriode: { centimes: number; devise: string } | null }): ForfaitSitue {
  return situerForfait({ periode: a.periodicite, centimes: a.montantPeriode?.centimes ?? null, devise: a.montantPeriode?.devise ?? 'eur' })
}

/**
 * Le libelle d'une ligne de cockpit_abonnements (montant en euros, periodicite
 * « month », « quarter », « year »...). Le montant AVANT remise (montant) :
 * c'est le prix achete ; montant_paye dit ce qui est preleve apres remise.
 */
export function libelleLigneCockpit(l: { montant: unknown; periodicite: unknown }): string {
  const euros = typeof l.montant === 'number' ? l.montant : typeof l.montant === 'string' && l.montant.trim() !== '' ? Number(l.montant) : NaN
  return situerForfait({ periode: l.periodicite, centimes: Number.isFinite(euros) ? Math.round(euros * 100) : null }).libelle
}
