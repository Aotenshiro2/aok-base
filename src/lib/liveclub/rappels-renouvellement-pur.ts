// RAPPELS AVANT LE RENOUVELLEMENT DU FORFAIT 3 MOIS (decide par Brice le
// 24/11/2026, premier rappel vers le 23/01/2027 ; go de chantier du 11/12).
//
// Deux messages par echeance d'un forfait 3 mois (periodicite 'quarter') :
//   - 'j35' : 5 semaines avant l'echeance (fenetre de 35 a 32 jours) : l'avis
//     de reconduction (date limite, lien pour ne pas renouveler), et A PART le
//     message qui demande le retour du membre (regle renouvellement_retour) ;
//   - 'j7'  : 1 semaine avant (fenetre de 7 a 1 jour) : le second avis.
// L'avis part TOUJOURS par email (ecrit dedie, L215-1) et en plus en prive.
// Les fenetres font une semaine : un passage manque (cron en panne, Stripe
// illisible) se rattrape le lendemain, et le journal des gestes (une fois par
// abonnement, moment et fin de periode) empeche tout doublon.
//
// INTERRUPTEUR ETEINT par defaut : LIVECLUB_RAPPELS_RENOUVELLEMENT === '1'
// (config.ts, rappelsRenouvellementActifs). Eteint, le passage quotidien trace
// une ligne 'simule' par personne qui recevrait un rappel et la compte dans la
// synthese (mode a blanc) : rien ne part.
//
// Fonctions PURES : aucune base, aucun reseau, aucun import (testees par
// scripts/verifier-rappels-renouvellement.mjs avec Node seul).
// Textes en brouillon pour Brice : D:\6_Societe\Pilotage\Data-Performance\
// liveclub\rappels-renouvellement-brouillon.md (a garder identiques).

export type MomentRappel = 'j35' | 'j7'
export type CanalRappel = 'telegram' | 'email'

export const REGLE_RAPPEL: Record<MomentRappel, string> = {
  j35: 'renouvellement_j35',
  j7: 'renouvellement_j7',
}

/** Le retour du membre, message A PART de l'avis (L215-1 : avis par ecrit dedie). */
export const REGLE_RETOUR = 'renouvellement_retour'

/**
 * Fenetres en jours avant l'echeance (bornes incluses). L215-1 (relu par
 * l'agent avocat le 11/12) : l'avis part au plus tard UN MOIS avant le terme.
 * 32 jours depassent un mois calendaire plus un jour quel que soit le mois :
 * j35 s'arrete donc a 32 (4 jours de rattrapage).
 */
export const FENETRES_RAPPEL: Record<MomentRappel, { de: number; a: number }> = {
  j35: { de: 35, a: 32 },
  j7: { de: 7, a: 1 },
}

/** La veille de l'echeance, derniere date pour arreter le renouvellement. */
export function dateLimite(finPeriode: string): string {
  const d = Date.parse(finPeriode)
  if (!Number.isFinite(d)) return finPeriode
  return dateRappel(new Date(d - JOUR_MS).toISOString())
}

const JOUR_MS = 86_400_000

/** Jours entiers restants avant l'echeance (arrondi au-dessus), null si la date est illisible. */
export function joursAvantEcheance(finPeriode: string | null, maintenantMs: number): number | null {
  if (!finPeriode) return null
  const fin = Date.parse(finPeriode)
  if (!Number.isFinite(fin)) return null
  return Math.ceil((fin - maintenantMs) / JOUR_MS)
}

/** Le rappel du jour pour cette echeance, ou null. */
export function momentRappel(finPeriode: string | null, maintenantMs: number): MomentRappel | null {
  const j = joursAvantEcheance(finPeriode, maintenantMs)
  if (j === null) return null
  for (const m of ['j35', 'j7'] as const) {
    const f = FENETRES_RAPPEL[m]
    if (j <= f.de && j >= f.a) return m
  }
  return null
}

export type AbonnementRappel = {
  statut: string
  arretPrevu: boolean
  pauseActive: boolean
  finPeriode: string | null
}

/**
 * Qui recoit un rappel : abonnement vivant (active), qui se renouvellera
 * (pas d'arret prevu), sans pause posee, et forfait 3 mois. Un forfait inconnu
 * (null) ne recoit rien : 'inconnu' est compte a part, jamais devine.
 */
export function decisionRappel(
  a: AbonnementRappel,
  periodicite: string | null,
  maintenantMs: number,
): { issue: 'rappel'; moment: MomentRappel } | { issue: 'hors_fenetre' | 'pas_concerne' | 'forfait_inconnu' } {
  const moment = momentRappel(a.finPeriode, maintenantMs)
  if (!moment) return { issue: 'hors_fenetre' }
  if (a.statut !== 'active' || a.arretPrevu || a.pauseActive) return { issue: 'pas_concerne' }
  if (periodicite === null || periodicite === undefined || periodicite === '') return { issue: 'forfait_inconnu' }
  if (periodicite !== 'quarter') return { issue: 'pas_concerne' }
  return { issue: 'rappel', moment }
}

/** Date en clair, heure de Paris : « 23 janvier 2027 ». */
export function dateRappel(iso: string): string {
  const d = new Date(iso)
  if (!Number.isFinite(d.getTime())) return iso
  return d.toLocaleDateString('fr-FR', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'Europe/Paris' })
}

const t = (canal: CanalRappel, tu: string, vous: string) => (canal === 'email' ? vous : tu)

/** Meme forme que ModeleMessage (emails.ts), sans l'importer. */
export type ModeleRappel = { sujet: string; paragraphes: string[]; bouton: { texte: string; url: string } }

/**
 * Le message. `urlGerer` : la page ou le membre arrete le renouvellement
 * (portail client Stripe du compte Live Club, URL_PORTAIL_CARTE).
 * L'avis de reconduction est A FAIRE RELIRE (agent avocat) avant d'allumer.
 */
export function modeleRappelRenouvellement(
  moment: MomentRappel,
  finPeriode: string,
  urlGerer: string,
  canal: CanalRappel = 'telegram',
): ModeleRappel {
  // Avis DEDIE (L215-1, relu par l'agent avocat le 11/12) : rien d'autre que
  // la reconduction, la date limite et le moyen de l'arreter.
  const date = dateRappel(finPeriode)
  const limite = dateLimite(finPeriode)
  const bouton = { texte: 'Gérer mon forfait', url: urlGerer }
  return {
    sujet: t(canal, 'Renouvellement de ton forfait Live Club', 'Renouvellement de votre forfait Live Club'),
    paragraphes: [
      t(canal, 'Salut !', 'Bonjour,'),
      t(canal,
        `Ton forfait 3 mois du Live Club se renouvelle tout seul le ${date}, pour 3 nouveaux mois.`,
        `Votre forfait 3 mois du Live Club se renouvelle automatiquement le ${date}, pour une nouvelle période de 3 mois.`),
      t(canal,
        `Date limite pour l'arrêter : le ${limite} inclus.`,
        `Date limite pour ne pas renouveler votre forfait : le ${limite} inclus.`),
      t(canal,
        `Tu peux l'arrêter sans frais avec le bouton ci-dessous, et tu gardes ton accès jusqu'au ${date}. Si tu restes, tu n'as rien à faire.`,
        `Vous pouvez l'arrêter sans frais avec le bouton ci-dessous, et vous gardez votre accès jusqu'au ${date}. Si vous restez, vous n'avez rien à faire.`),
      ...(moment === 'j35'
        ? [t(canal, 'Je te le rappelle une semaine avant.', 'Nous vous le rappellerons une semaine avant.')]
        : []),
    ],
    bouton,
  }
}

/** Le retour du membre, envoye A PART le jour du premier avis (jamais dans l'avis). */
export function modeleRetourMembre(canal: CanalRappel = 'telegram'): { sujet: string; paragraphes: string[] } {
  return {
    sujet: t(canal, 'Tes 3 mois dans le Live Club', 'Vos 3 mois dans le Live Club'),
    paragraphes: [
      t(canal, 'Salut !', 'Bonjour,'),
      t(canal,
        "Ça fait bientôt 3 mois que tu es dans le Live Club. J'aimerais savoir ce que tu en retiens : ce qui t'aide, ce qui te manque, ce que tu changerais. Réponds simplement à ce message, on lit tout.",
        "Cela fait bientôt 3 mois que vous êtes dans le Live Club. Nous aimerions savoir ce que vous en retenez : ce qui vous aide, ce qui vous manque, ce que vous changeriez. Répondez simplement à cet email, nous lisons tout."),
    ],
  }
}
