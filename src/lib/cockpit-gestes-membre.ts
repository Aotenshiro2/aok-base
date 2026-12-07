// L'EXECUTEUR DE L'AGENT DU COCKPIT pour les gestes d'abonnement que le bot
// Live Club ne fait pas lui-meme (Brice, 05/12). La regle est dans
// cockpit-gestes-membre-pur.ts ; ici, seulement les lectures (base, Stripe)
// et les gestes EXISTANTS (actions-membre.ts, executerGesteMembre, qui passe
// par stripe.ts). Aucun prix cree, aucun remboursement : ce module n'ecrit
// chez Stripe qu'a travers executerGesteMembre.
//
// Appele dans la MEME requete que le clic du membre (executerActionMembre,
// action.voie = 'agent_cockpit') : le bot attend la reponse et ne dit
// « c'est fait » qu'apres elle. Aucune file d'attente, aucun aller-retour.

import { prisma } from '@/lib/db'
import { journaliserGesteLiveClub, stripeGet, type GesteJournal } from '@/lib/stripe-actions'
import { alerterEquipeTexte } from '@/lib/alerte-equipe-telegram'
import { cleStripeLecture } from '@/lib/liveclub/config'
import { produitsLiveClub } from '@/lib/liveclub/produits'
import { messageErreur, type AbonnementResume } from '@/lib/liveclub/pur'
import {
  ACTEUR_AGENT_COCKPIT, LOOKUP_KEY_FORFAIT_3_MOIS, PRIX_REFERENCE_PAR_DEFAUT, choisirPrixReference, choisirPrixReferenceAvecDefaut,
  decisionExecution, jourParisDe, signalerDemandeImpossible, traiterDemande, validerDemande,
  type DemandeGeste, type DependancesExecuteur, type EtatExecution, type IssueGeste, type LecturePrixReference,
  type MotifRefusCockpit, type PrixReference,
} from './cockpit-gestes-membre-pur'

export { ACTEUR_AGENT_COCKPIT }

const GESTE_JOURNAL: Record<string, GesteJournal> = {
  pause: 'pause',
  arret: 'arret',
  annuler_arret: 'arret_annule',
  changement_formule: 'changement_formule',
  annuler_changement: 'changement_formule',
}

/**
 * Le prix de reference du forfait de 3 mois, lu EN DIRECT chez Stripe : le
 * prix qui porte la cle de recherche (LOOKUP_KEY_FORFAIT_3_MOIS) s'il est
 * valable, sinon (07/12, Brice) le 267 EUR par son id
 * (PRIX_REFERENCE_PAR_DEFAUT), sinon null avec le motif. Cle de LECTURE.
 * Jette sur une panne de la lecture par cle ; le prix par defaut illisible
 * (404, panne) = null avec le motif, comme un prix archive.
 */
export async function lirePrixReferenceForfait3Mois(): Promise<LecturePrixReference> {
  const cle = cleStripeLecture()
  if (!cle) throw new Error('Cle Stripe de lecture du compte melanie absente.')
  const q = new URLSearchParams()
  q.append('lookup_keys[]', LOOKUP_KEY_FORFAIT_3_MOIS)
  q.set('limit', '10')
  const liste = await stripeGet(cle, `/v1/prices?${q}`)
  const prix = Array.isArray(liste.data) ? liste.data as Record<string, unknown>[] : []
  const produits = await produitsLiveClub()
  if (choisirPrixReference(prix, produits).prix) return choisirPrixReferenceAvecDefaut(prix, null, produits)
  let defaut: Record<string, unknown> | null = null
  try {
    defaut = await stripeGet(cle, `/v1/prices/${PRIX_REFERENCE_PAR_DEFAUT}`)
  } catch (err) {
    console.warn(`[cockpit/gestes-membre] prix 3 mois par defaut illisible : ${messageErreur(err).slice(0, 120)}`)
  }
  return choisirPrixReferenceAvecDefaut(prix, defaut, produits)
}

/** Le prix de reference seul (null sans lui). Jette sur une panne. */
export async function prixReferenceForfait3Mois(): Promise<PrixReference | null> {
  return (await lirePrixReferenceForfait3Mois()).prix
}

/** Une ligne 'fait' de l'agent du cockpit existe deja pour cette demande (rejeu). Base illisible = non. */
async function ligneDejaEcrite(demandeId: string, resultats: readonly string[]): Promise<boolean> {
  try {
    const lignes = await prisma.$queryRaw<{ n: number }[]>`
      select count(*)::int as n from public.cockpit_liveclub_gestes
      where acteur = ${ACTEUR_AGENT_COCKPIT} and details->>'demande_id' = ${demandeId}
        and resultat = any(${[...resultats]}::text[])`
    return (lignes[0]?.n ?? 0) > 0
  } catch (err) {
    console.warn(`[cockpit/gestes-membre] journal illisible pour le rejeu : ${messageErreur(err).slice(0, 120)}`)
    return false
  }
}

/** L'etat relu pour la demande : rattachement de CE compte, clients, abonnements, prix de reference. */
async function lireEtatPour(d: DemandeGeste): Promise<EtatExecution & { email: string | null; membreId: string | null }> {
  const { rattachementOuNull, abonnementsDuPayeurDetailles } = await import('@/lib/liveclub/actions-membre')
  const r = await rattachementOuNull(d.telegramId)
  if (r === 'illisible') throw new Error('rattachement illisible')
  if (!r) return { rattache: false, clients: [], abonnements: [], prixReference: null, email: null, membreId: null }
  const lu = await abonnementsDuPayeurDetailles(r)
  const sensMontant = d.action.type === 'changement_formule' && d.action.vers === 'forfait_3_mois'
  const ref = sensMontant ? await lirePrixReferenceForfait3Mois() : null
  return {
    rattache: true,
    clients: lu.clients,
    abonnements: lu.abonnements,
    prixReference: ref?.prix ?? null,
    absencePrixReference: ref?.absence ?? null,
    email: r.email,
    membreId: r.membre_id,
  }
}

function dependances(
  d: DemandeGeste & { updateId: number | null },
  connu: { email: string | null; membreId: string | null } = { email: null, membreId: null },
): DependancesExecuteur {
  const geste = GESTE_JOURNAL[d.action.type] ?? 'refus'
  return {
    dejaFait: id => ligneDejaEcrite(id, ['fait']),
    lireEtat: async () => {
      const e = await lireEtatPour(d)
      connu.email = e.email
      connu.membreId = e.membreId
      return e
    },
    agir: async ({ prixForfait, details }) => {
      const { executerGesteMembre } = await import('@/lib/liveclub/actions-membre')
      return executerGesteMembre(d.telegramId, d.action as Parameters<typeof executerGesteMembre>[1], d.updateId, {
        acteur: ACTEUR_AGENT_COCKPIT, details, prixForfait,
      })
    },
    journaliserRefus: async ({ regle, resultat, details, membreId }) => {
      await journaliserGesteLiveClub(
        { geste, resultat, regle, details },
        { telegramId: d.telegramId, membreId, acteur: ACTEUR_AGENT_COCKPIT, abonnementId: d.action.abonnementId || null, updateId: d.updateId },
      )
    },
    alerter: texte => alerterEquipeTexte(texte, { journal: '[cockpit/gestes-membre] alerte' }),
    // Meme chemin que « Contacter l'equipe » : une note [système] au fil
    // Support, qui passe en attente d'un humain (transmettreAEquipe).
    transmettre: async note => {
      const { transmettreAEquipe } = await import('@/lib/liveclub/actions-membre')
      return transmettreAEquipe(d.telegramId, { membre_id: connu.membreId, email: connu.email }, note)
    },
  }
}

/**
 * Execute la demande deposee par le bot (clic du membre sur une carte posee
 * par le serveur). Ne jette pas : le texte rendu part tel quel au membre.
 */
export async function executerDemandeGesteCockpit(d: DemandeGeste & { updateId: number | null }): Promise<IssueGeste> {
  try {
    return await traiterDemande(d, dependances(d))
  } catch (err) {
    console.warn(`[cockpit/gestes-membre] demande non traitee : ${messageErreur(err).slice(0, 160)}`)
    return {
      texte: `Ça n'a pas marché de notre côté, et rien n'a changé sur ton abonnement. Réessaie dans un moment, ou appuie sur « Contacter l'équipe » : elle te répond ici.`,
      equipe: true, fait: false,
    }
  }
}

/**
 * Une demande que le bot ne peut pas preparer (preparerAction) : journal,
 * alerte et fil Support, une fois par jour et par demande. Vrai si la
 * demande est transmise. Ne jette pas.
 */
export async function signalerAuCockpit(
  d: DemandeGeste & { motif: MotifRefusCockpit; nbDoublons?: number; precision?: string | null },
  o: { abonnements: readonly AbonnementResume[]; email: string | null; membreId: string | null },
): Promise<boolean> {
  try {
    const deps = dependances({ ...d, updateId: null }, { email: o.email, membreId: o.membreId })
    return await signalerDemandeImpossible(d, { ...o, jour: jourParisDe(Date.now()) }, {
      ...deps,
      dejaSignale: id => ligneDejaEcrite(id, ['refuse']),
    })
  } catch (err) {
    console.warn(`[cockpit/gestes-membre] signalement impossible : ${messageErreur(err).slice(0, 160)}`)
    return false
  }
}

/**
 * Lecture seule, pour l'essai a blanc : ce que l'executeur ferait de cette
 * demande, et pourquoi, sans rien ecrire (ni Stripe, ni base, ni alerte).
 */
export async function planifierGesteCockpit(d: DemandeGeste): Promise<{
  validation: ReturnType<typeof validerDemande>
  etat: Awaited<ReturnType<typeof lireEtatPour>>
  decision: ReturnType<typeof decisionExecution>
}> {
  const etat = await lireEtatPour(d)
  return { validation: validerDemande(d), etat, decision: decisionExecution(d, etat) }
}
