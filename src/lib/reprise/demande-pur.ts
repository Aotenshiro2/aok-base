// La reprise, lot 3 : la demande et sa fermeture (D7 de Brice, 07/12/2026).
//
// Seule la personne ferme sa demande (bouton T6 « Ma demande est réglée, je
// n'ai plus besoin d'un humain », sur le site et dans Telegram). La reponse de
// l'equipe ne ferme plus : la pastille passe a « humain passé » et la demande
// reste ouverte. L'equipe garde « Traité hors du bot » pour les cas abandonnes.
//
// CHOIX REVERSIBLE : « escalatedAt » garde son sens d'avant (« attend une
// reponse d'un humain » : la reponse de l'equipe le remet a null, le bot
// arrete de dire « l'equipe est prevenue »). L'etat de la DEMANDE se lit sur
// les lignes du fil, sans migration : ouverte par une ligne de prise de main,
// « Équipe prévenue » ou une reponse de l'equipe ; fermee par la personne
// (« Demande réglée par la personne. », « Demande annulée par le membre. »)
// ou par l'equipe (« Traité hors du bot »).
//
// Avant DEBUT_FERMETURE_PAR_LA_PERSONNE, la regle d'avant vaut : une reponse
// de l'equipe fermait la demande (sinon tous les anciens fils repondus
// paraitraient ouverts). Module PUR.

import { T6_BOUTON_REGLE } from './textes-pur'
import { LIGNE_REPRISE_PREFIXE } from './declencheur-pur'

/** La ligne « [système] » posee quand la personne ferme sa demande. */
export const LIGNE_DEMANDE_REGLEE = 'Demande réglée par la personne.'
/** Le bouton T6 dans Telegram (callback_data court, sans nonce : il ne fait que fermer). */
export const BOUTON_DEMANDE_REGLEE = { texte: T6_BOUTON_REGLE, data: 'r:regle' } as const
/** Dit a la personne apres son clic. */
export const TEXTE_DEMANDE_REGLEE = "C'est noté, ta demande est fermée. Si tu as encore besoin, écris-moi quand tu veux."
/** Clic sur une demande deja fermee (ou rien d'ouvert). */
export const TEXTE_DEMANDE_DEJA_FERMEE = "Ta demande est déjà fermée. Si tu as encore besoin, écris-moi quand tu veux."
/** La fermeture n'a pas pu s'ecrire (base). */
export const TEXTE_FERMETURE_ECHEC = "Je n'ai pas réussi à fermer ta demande. Réessaie dans un instant."

/**
 * CHOIX REVERSIBLE : le jour ou la regle de fermeture change. Une reponse de
 * l'equipe d'avant cette date fermait la demande (regle d'avant). A deplacer
 * au jour ou l'on allume REPRISE_ACTIVE.
 */
export const DEBUT_FERMETURE_PAR_LA_PERSONNE = '2026-12-08T00:00:00.000Z'

export type EtatDemande =
  /** Aucune demande d'humain dans ce fil. */
  | 'aucune'
  /** Ouverte, en attente d'une reponse d'un humain (escalatedAt pose). */
  | 'attend_humain'
  /** Ouverte, l'equipe a repondu : pastille « humain passé ». */
  | 'humain_passe'
  /** Ouverte, sans attente ni reponse de l'equipe (ex. main rendue au bot). */
  | 'ouverte'
  /** Fermee par la personne. */
  | 'reglee'
  /** Fermee par l'equipe (« Traité hors du bot », ou reponse sous la regle d'avant). */
  | 'traitee'

type MessageFil = { role?: unknown; content?: unknown; at?: unknown }

const PREFIXE = '[système] '

function ligne(m: MessageFil): string | null {
  return m.role === 'system' && typeof m.content === 'string' && m.content.startsWith(PREFIXE) ? m.content.slice(PREFIXE.length) : null
}

function avantLaRegle(m: MessageFil, debut: string): boolean {
  return typeof m.at === 'string' && /^\d{4}-\d{2}-\d{2}T/.test(m.at) && m.at < debut
}

/**
 * L'etat de la demande d'un fil. `escalatedAt` : la colonne du fil (non null =
 * attend un humain, la demande est ouverte quoi qu'en disent les lignes).
 */
export function etatDemande(
  messages: unknown,
  escalatedAt: Date | string | null | undefined,
  debut: string = DEBUT_FERMETURE_PAR_LA_PERSONNE,
): EtatDemande {
  if (escalatedAt) return 'attend_humain'
  const liste = (Array.isArray(messages) ? messages : []) as MessageFil[]
  let humainDepuis = false
  for (let i = liste.length - 1; i >= 0; i--) {
    const m = liste[i]
    if (!m || typeof m !== 'object') continue
    if (m.role === 'human') {
      // Regle d'avant : la reponse de l'equipe fermait la demande.
      if (avantLaRegle(m, debut)) return humainDepuis ? 'humain_passe' : 'traitee'
      humainDepuis = true
      continue
    }
    const l = ligne(m)
    if (l === null) continue
    if (l.startsWith(LIGNE_DEMANDE_REGLEE) || l.startsWith('Demande annulée par')) return humainDepuis ? 'humain_passe' : 'reglee'
    if (l.startsWith('Traité hors du bot')) return humainDepuis ? 'humain_passe' : 'traitee'
    if (l.startsWith(`${LIGNE_REPRISE_PREFIXE} :`) || l.startsWith('Équipe prévenue')) return humainDepuis ? 'humain_passe' : 'ouverte'
  }
  return humainDepuis ? 'humain_passe' : 'aucune'
}

/** La demande est-elle ouverte (la personne peut la fermer) ? */
export function demandeOuverte(etat: EtatDemande): boolean {
  return etat === 'attend_humain' || etat === 'humain_passe' || etat === 'ouverte'
}

/** La ligne « [système] » de fermeture par la personne, pour le fil. */
export function ligneDemandeReglee(atIso: string): { role: 'system'; content: string; at: string } {
  return { role: 'system', content: `${PREFIXE}${LIGNE_DEMANDE_REGLEE}`, at: atIso }
}
