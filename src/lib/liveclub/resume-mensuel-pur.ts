// (30/11/2026, Brice) Le RESUME DU MOIS : regles et texte, sans import de
// base ni de reseau (lectures et envoi dans resume-mensuel.ts).
//
// « au 1er du mois, on a ce qu'il s'est passe le mois precedent ». Il part le
// 1er (jour de Paris) avec le passage du matin, en un message a part du
// resume du jour. Chaque ligne se lit « ce mois (mois d'avant, ecart) ». Une
// lecture ratee ou absente s'ecrit « non mesuré », jamais un chiffre devine.
// Aucun tiret long ni demi-cadratin dans le texte (verifie par
// scripts/verifier-resume-mensuel.mjs).

import { montantResume, nombreResume } from './resume-entete-pur'

const FORMAT_JOUR_PARIS = new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Paris', year: 'numeric', month: '2-digit', day: '2-digit' })

/** '2026-12-01' : le jour de Paris d'un instant. */
export function jourParisMensuel(iso: string): string {
  return FORMAT_JOUR_PARIS.format(new Date(iso))
}

/** Le resume du mois ne part que le 1er, jour de Paris (heure d'ete comme d'hiver). */
export function estPremierDuMoisParis(iso: string): boolean {
  return jourParisMensuel(iso).endsWith('-01')
}

export type BornesMois = {
  /** '2026-11' */
  mois: string
  /** Premier jour du mois, '2026-11-01' (inclus, minuit de Paris). */
  debut: string
  /** Premier jour du mois suivant, '2026-12-01' (exclu, minuit de Paris). */
  fin: string
  /** Dernier jour du mois, '2026-11-30'. */
  dernier: string
}

function premierDuMois(annee: number, mois: number): string {
  const a = annee + Math.floor((mois - 1) / 12)
  const m = ((mois - 1) % 12 + 12) % 12 + 1
  return `${a}-${String(m).padStart(2, '0')}-01`
}

/** Les bornes du mois qui commence au jour donne ('YYYY-MM-01' ou n'importe quel jour du mois). */
export function bornesDuMois(jour: string): BornesMois {
  const annee = Number(jour.slice(0, 4))
  const mois = Number(jour.slice(5, 7))
  const debut = premierDuMois(annee, mois)
  const fin = premierDuMois(annee, mois + 1)
  const d = new Date(`${fin}T12:00:00Z`)
  d.setUTCDate(d.getUTCDate() - 1)
  return { mois: debut.slice(0, 7), debut, fin, dernier: d.toISOString().slice(0, 10) }
}

/** Le mois a resumer (celui qui vient de finir, a Paris) et le mois d'avant, pour la comparaison. */
export function moisAResumer(maintenantIso: string): { courant: BornesMois; precedent: BornesMois } {
  const jour = jourParisMensuel(maintenantIso)
  const annee = Number(jour.slice(0, 4))
  const mois = Number(jour.slice(5, 7))
  const courant = bornesDuMois(premierDuMois(annee, mois - 1))
  const precedent = bornesDuMois(premierDuMois(annee, mois - 2))
  return { courant, precedent }
}

const NOMS_MOIS = ['janvier', 'février', 'mars', 'avril', 'mai', 'juin', 'juillet', 'août', 'septembre', 'octobre', 'novembre', 'décembre']

/** 'novembre' (sans l'annee) ou 'novembre 2026'. */
export function nomMois(mois: string, avecAnnee = false): string {
  const nom = NOMS_MOIS[Number(mois.slice(5, 7)) - 1] ?? mois
  return avecAnnee ? `${nom} ${mois.slice(0, 4)}` : nom
}

/** '30 novembre'. */
export function jourEnClair(jour: string): string {
  const n = Number(jour.slice(8, 10))
  return `${n === 1 ? '1er' : n} ${nomMois(jour.slice(0, 7))}`
}

// ---------------------------------------------------------------------------
// Les chiffres d'un mois (null = non mesure)
// ---------------------------------------------------------------------------

export type Montant = { centimes: number; devise: string }

export type ChiffresMois = {
  membres: { entres: number; sortis: number; fin: number } | null
  argent: {
    /** Une ligne par offre et par devise (les allers-retours PayPal du meme jour deja retires). */
    ventes: { offre: string; centimes: number; devise: string }[]
    rembourses: Montant[]
    /** Derniere vente PayPal lue en base ('2026-11-21'), ou null. */
    paypalJusquau: string | null
  } | null
  portes: {
    parrainages: number
    commissionsParrains: Montant[]
    accesBroker: number
    commissionsBroker: Montant[]
    depotsPerdus: number
    montantPerdu: Montant[]
  } | null
  // Lecons : null avant SUIVI_LECONS_DEPUIS (non mesure, pas 0). Acces : en PERSONNES, pas en lignes
  // (un eleve repris de Skool a une ligne par cours). « vendus » = acces rattaches a un paiement ;
  // « rouverts » = acces poses sans paiement du mois (reprise Skool, promo d'ete 2025 payee en 2025...).
  academie: { leconsTerminees: number | null; eleves: number | null; vendus: number; rouverts: number } | null
  // total : audience_cumul corrige (Instagram lu en base, TikTok ajoute). ecart : null si un
  // compte du total n'a pas de point de depart comparable. tiktok : compte dans le total ;
  // tiktokHorsEcart : present ce mois mais pas au releve d'avant, donc hors de l'ecart.
  // skool : abonnes Skool au releve, HORS du total (decision de Brice du 30/11/2026), lu a part.
  audience: { total: number; ecart: number | null; releve: string; tiktok: boolean; tiktokHorsEcart: boolean; skool: number | null } | null
  // Comptes AOK (30/11/2026) : comptes du site (auth.users), un compte ouvre toutes les apps.
  // fin : comptes existants a la fin du mois ; crees : crees dans le mois ; connectes30j :
  // derniere connexion dans les 30 jours, mesurable seulement juste apres la fin du mois
  // (la base ne garde que la derniere connexion), sinon null (« non mesuré »).
  comptes: { fin: number; crees: number; connectes30j: number | null } | null
  support: { fils: number } | null
}

export const CHIFFRES_VIDES: ChiffresMois = { membres: null, argent: null, portes: null, academie: null, audience: null, comptes: null, support: null }

export const NON_MESURE = 'non mesuré'

/** Premier mois ou les lecons terminees sont suivies (Academie ouverte aux eleves le 08/11/2026). Avant : non mesure. */
export const SUIVI_LECONS_DEPUIS = '2026-11'

/**
 * Instagram dans audience_cumul : chiffre saisi a la main le 10/07/2026 dans
 * audience_history.csv (Pilotage), jamais remis a jour. Le resume le retire
 * et prend a la place le releve en base (cockpit_social_jour). Si la ligne
 * Instagram du CSV change un jour, cette constante doit suivre.
 */
export const INSTAGRAM_SAISIE_CSV = 1562

/** De quoi est fait le total d'audience, en une ligne. */
export function compositionAudience(tiktok: boolean): string {
  const c = ['YouTube (Brice, Mélanie, Yes Indeed)', 'Instagram', ...(tiktok ? ['TikTok'] : []), 'Kit']
  return `${tiktok ? 6 : 5} comptes : ${c.join(', ')}`
}

/** '+5', '0', '-2'. */
function signe(n: number): string {
  return n > 0 ? `+${nombreResume(n)}` : nombreResume(n)
}

function signeMontant(centimes: number, devise: string): string {
  return centimes > 0 ? `+${montantResume(centimes, devise)}` : montantResume(centimes, devise)
}

/** Somme par devise, devises triees (EUR d'abord). Les montants nuls ne comptent pas. */
export function sommeParDevise(lignes: readonly Montant[]): Montant[] {
  const parDevise = new Map<string, number>()
  for (const l of lignes) {
    const d = (l.devise || 'EUR').toUpperCase()
    parDevise.set(d, (parDevise.get(d) ?? 0) + Math.round(l.centimes))
  }
  return [...parDevise.entries()]
    .filter(([, c]) => c !== 0)
    .sort(([a], [b]) => (a === 'EUR' ? -1 : b === 'EUR' ? 1 : a.localeCompare(b)))
    .map(([devise, centimes]) => ({ devise, centimes }))
}

/** '7 573,68 €', '1 824 € et 1 235 USD', '0 €'. */
export function montantsEnClair(lignes: readonly Montant[]): string {
  const s = sommeParDevise(lignes)
  return s.length === 0 ? montantResume(0) : s.map(m => montantResume(m.centimes, m.devise)).join(' et ')
}

/** « 31 (octobre : 22, +9) » ; mois d'avant non mesure : « 31 (octobre : non mesuré) ». */
export function compare(n: number, avant: number | null, moisAvant: string, o: { ecart?: boolean } = {}): string {
  if (avant === null) return `${nombreResume(n)} (${moisAvant} : ${NON_MESURE})`
  const e = o.ecart === false ? '' : `, ${signe(n - avant)}`
  return `${nombreResume(n)} (${moisAvant} : ${nombreResume(avant)}${e})`
}

/** Meme chose en argent. L'ecart n'est donne que si les deux mois tiennent dans une seule et meme devise. */
export function compareMontants(m: readonly Montant[], avant: readonly Montant[] | null, moisAvant: string): string {
  if (avant === null) return `${montantsEnClair(m)} (${moisAvant} : ${NON_MESURE})`
  const a = sommeParDevise(m)
  const b = sommeParDevise(avant)
  const devises = new Set([...a, ...b].map(x => x.devise))
  if (devises.size <= 1) {
    const devise = [...devises][0] ?? 'EUR'
    const diff = (a[0]?.centimes ?? 0) - (b[0]?.centimes ?? 0)
    return `${montantsEnClair(m)} (${moisAvant} : ${montantsEnClair(avant)}, ${signeMontant(diff, devise)})`
  }
  return `${montantsEnClair(m)} (${moisAvant} : ${montantsEnClair(avant)})`
}

// ---------------------------------------------------------------------------
// Le texte
// ---------------------------------------------------------------------------

export function titreResumeMensuel(mois: string): string {
  return `Le mois de ${nomMois(mois, true)}`
}

function blocMembres(c: ChiffresMois, p: ChiffresMois, b: { courant: BornesMois; precedent: BornesMois }): string[] {
  const t = ['Live Club, membres du groupe (hors équipe)']
  const m = c.membres
  if (!m) return [...t, `- ${NON_MESURE}`]
  const a = p.membres
  const av = nomMois(b.precedent.mois)
  const solde = m.entres - m.sortis
  t.push(`- Entrés : ${compare(m.entres, a?.entres ?? null, av)}`)
  t.push(`- Sortis : ${compare(m.sortis, a?.sortis ?? null, av)}`)
  t.push(`- Solde : ${signe(solde)} (${av} : ${a ? signe(a.entres - a.sortis) : NON_MESURE})`)
  t.push(`- Total au ${jourEnClair(b.courant.dernier)} : ${compare(m.fin, a?.fin ?? null, jourEnClair(b.precedent.dernier))}`)
  return t
}

function blocArgent(c: ChiffresMois, p: ChiffresMois, b: { courant: BornesMois; precedent: BornesMois }): string[] {
  const t = ['Argent encaissé']
  const g = c.argent
  if (!g) return [...t, `- ${NON_MESURE}`]
  const a = p.argent
  const av = nomMois(b.precedent.mois)
  // Une ligne par offre vue l'un ou l'autre mois, la plus grosse d'abord ; le total seulement s'il y a plusieurs offres.
  const offres = new Set([...g.ventes, ...(a?.ventes ?? [])].map(v => v.offre))
  if (offres.size !== 1) t.push(`- Total : ${compareMontants(g.ventes, a ? a.ventes : null, av)}`)
  const total = (o: string, l: readonly { offre: string; centimes: number; devise: string }[]) =>
    l.filter(v => v.offre === o).reduce((s, v) => s + (v.devise.toUpperCase() === 'EUR' ? v.centimes : 0), 0)
  const ordre = [...offres].sort((x, y) => total(y, g.ventes) - total(x, g.ventes) || x.localeCompare(y))
  for (const o of ordre) {
    t.push(`- ${o} : ${compareMontants(g.ventes.filter(v => v.offre === o), a ? a.ventes.filter(v => v.offre === o) : null, av)}`)
  }
  t.push(`- Remboursé : ${compareMontants(g.rembourses, a ? a.rembourses : null, av)}`)
  if (g.paypalJusquau && g.paypalJusquau < b.courant.dernier) {
    t.push(`- PayPal lu jusqu'au ${jourEnClair(g.paypalJusquau)} seulement (synchro une fois par semaine).`)
  }
  return t
}

function blocPortes(c: ChiffresMois, p: ChiffresMois, b: { precedent: BornesMois }): string[] {
  const t = ["Portes d'entrée"]
  const g = c.portes
  if (!g) return [...t, `- ${NON_MESURE}`]
  const a = p.portes
  const av = nomMois(b.precedent.mois)
  t.push(`- Par code de parrainage : ${compare(g.parrainages, a?.parrainages ?? null, av)}`)
  t.push(`- Commissions de parrainage dues : ${compareMontants(g.commissionsParrains, a ? a.commissionsParrains : null, av)}`)
  t.push(`- Par dépôt broker : ${compare(g.accesBroker, a?.accesBroker ?? null, av)}`)
  t.push(`- Commissions broker dues : ${compareMontants(g.commissionsBroker, a ? a.commissionsBroker : null, av)}`)
  const perdu = g.depotsPerdus > 0 ? `, ${montantsEnClair(g.montantPerdu)}` : ''
  t.push(`- Dépôts perdus : ${nombreResume(g.depotsPerdus)}${perdu} (${av} : ${a ? nombreResume(a.depotsPerdus) : NON_MESURE})`)
  return t
}

function blocAcademie(c: ChiffresMois, p: ChiffresMois, b: { precedent: BornesMois }): string[] {
  const t = ['Académie']
  const g = c.academie
  if (!g) return [...t, `- ${NON_MESURE}`]
  const a = p.academie
  const av = nomMois(b.precedent.mois)
  const mesure = (n: number | null, avant: number | null) => (n === null ? NON_MESURE : compare(n, avant, av))
  t.push(`- Leçons terminées : ${mesure(g.leconsTerminees, a?.leconsTerminees ?? null)}`)
  t.push(`- Élèves qui en ont terminé une : ${mesure(g.eleves, a?.eleves ?? null)}`)
  t.push(`- Accès vendus (personnes) : ${compare(g.vendus, a?.vendus ?? null, av)}`)
  t.push(`- Accès rouverts ou repris, sans vente du mois (personnes) : ${compare(g.rouverts, a?.rouverts ?? null, av)}`)
  return t
}

function blocAudience(c: ChiffresMois, p: ChiffresMois, b: { precedent: BornesMois }): string[] {
  const t = ['Audience, tous réseaux']
  const g = c.audience
  if (!g) return [...t, `- ${NON_MESURE}`]
  const a = p.audience
  const av = nomMois(b.precedent.mois)
  t.push(`- Abonnés au ${jourEnClair(g.releve)} : ${nombreResume(g.total)}`)
  t.push(`- ${compositionAudience(g.tiktok)}`)
  if (g.skool !== null) t.push(`- Skool, hors du total (communauté fermée le 08/11) : ${nombreResume(g.skool)}`)
  const avant = a && a.ecart !== null ? signe(a.ecart) : NON_MESURE
  const libelle = g.tiktokHorsEcart ? 'Sur le mois, hors TikTok (suivi depuis peu)' : 'Sur le mois'
  t.push(`- ${libelle} : ${g.ecart === null ? NON_MESURE : `${signe(g.ecart)} (${av} : ${avant})`}`)
  return t
}

function blocComptes(c: ChiffresMois, p: ChiffresMois, b: { courant: BornesMois; precedent: BornesMois }): string[] {
  const t = ['Comptes AOK (un compte ouvre toutes les apps)']
  const g = c.comptes
  if (!g) return [...t, `- ${NON_MESURE}`]
  const a = p.comptes
  const av = nomMois(b.precedent.mois)
  t.push(`- Comptes au ${jourEnClair(b.courant.dernier)} : ${compare(g.fin, a?.fin ?? null, jourEnClair(b.precedent.dernier))}`)
  t.push(`- Créés dans le mois : ${compare(g.crees, a?.crees ?? null, av)}`)
  t.push(`- Connectés sur les 30 derniers jours : ${g.connectes30j === null ? NON_MESURE : compare(g.connectes30j, a?.connectes30j ?? null, av)}`)
  return t
}

function blocSupport(c: ChiffresMois, p: ChiffresMois, b: { precedent: BornesMois }): string[] {
  const t = ['Support et bot']
  const g = c.support
  const av = nomMois(b.precedent.mois)
  t.push(g ? `- Fils ouverts : ${compare(g.fils, p.support?.fils ?? null, av)}` : `- Fils ouverts : ${NON_MESURE}`)
  t.push(`- Passés à l'équipe, restés sans réponse : ${NON_MESURE}`)
  return t
}

/** Le texte entier du resume du mois. Blocs separes par une ligne vide (decouperResume les garde entiers). */
export function composerResumeMensuel(o: {
  courant: ChiffresMois
  precedent: ChiffresMois
  bornes: { courant: BornesMois; precedent: BornesMois }
}): string {
  const { courant: c, precedent: p, bornes: b } = o
  const blocs = [
    [titreResumeMensuel(b.courant.mois), `Chaque ligne : ${nomMois(b.courant.mois)} (${nomMois(b.precedent.mois)}, écart).`],
    blocMembres(c, p, b),
    blocArgent(c, p, b),
    blocPortes(c, p, b),
    blocAcademie(c, p, b),
    blocAudience(c, p, b),
    blocComptes(c, p, b),
    blocSupport(c, p, b),
  ]
  return nettoyerTirets(blocs.map(l => l.join('\n')).join('\n\n'))
}

/** Filet : jamais de tiret long ni demi-cadratin (un libelle d'offre en base pourrait en porter). */
export function nettoyerTirets(texte: string): string {
  return texte.replace(/[–—]/g, '-')
}

/** Les deux lignes de l'historique de l'agent (identifiant par mois : jamais ajoutees deux fois). */
export const MARQUEUR_RESUME_MENSUEL_HISTORIQUE = "[système] Résumé du mois, envoyé automatiquement par Agent AOK le 1er (ce n'est pas une question de l'équipe)."

export function entreesHistoriqueMensuel(texte: string, mois: string): { role: 'user' | 'assistant'; content: string; id: string }[] {
  return [
    { role: 'user', content: MARQUEUR_RESUME_MENSUEL_HISTORIQUE, id: `resume-mensuel-${mois}` },
    { role: 'assistant', content: texte, id: `resume-mensuel-${mois}-texte` },
  ]
}
