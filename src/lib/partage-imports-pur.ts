// Pilotage : imports non reconnus confies a l'equipe, et file d'attente des
// fichiers (04/12/2026, go de Brice). Les regles pures : la validation du
// corps de POST /api/pilotage/documents/:id/partage, le fichier « non
// reconnu », le texte de la carte Cockpit, le mail « Ton fichier se lit
// maintenant ». Le serveur est dans partage-imports.ts. Contrat :
// pilotage-trader/docs/partage-imports-non-reconnus.md.

import type { Lecture } from '@/lib/documents-pilotage'

/** L'accord tombe au plus tard au bout de ces jours (reponse 3 A de Brice). */
export const DUREE_PARTAGE_JOURS = 90
/** Les mots du membre : 280 caracteres au plus (reponse 4 A). */
export const PRECISION_MAX = 280
/** Le lien que l'equipe recoit a chaque ouverture : une heure (Brice : pas de lien de 10 minutes). */
export const DUREE_LIEN_EQUIPE_S = 3600
/** La page de Pilotage ou le membre retrouve ses documents. */
export const LIEN_DOCUMENTS = 'https://pilotage.aoknowledge.com/documents'

export const NATURES = ['trades', 'releve', 'paiements', 'facture', 'ne-sait-pas'] as const
export type Nature = (typeof NATURES)[number]
export const ATTENTES = ['journal', 'resultat', 'comptes', 'depenses'] as const
export type Attente = (typeof ATTENTES)[number]

export const LIBELLES_NATURE: Record<Nature, string> = {
  trades: 'ses trades',
  releve: 'un relevé de compte',
  paiements: 'des paiements (achats, payouts)',
  facture: 'une facture',
  'ne-sait-pas': 'il ne sait pas',
}
export const LIBELLES_ATTENTE: Record<Attente, string> = {
  journal: 'voir ses trades dans le journal',
  resultat: 'son résultat du mois',
  comptes: 'ses comptes et leurs soldes',
  depenses: 'ses dépenses et ses gains',
}

export type CorpsPartage = { nature: Nature | null; attente: Attente[]; precision: string | null }

const RE_CONTROLE = /[\u0000-\u001f\u007f-\u009f]/

/**
 * Le corps de POST /partage : { nature?, attente?, precision? }, tout facultatif.
 * Une valeur hors liste, une precision trop longue ou avec un caractere de
 * controle : erreur (400). Une precision vide : null.
 */
export function lireCorpsPartage(brut: unknown): CorpsPartage | { erreur: string } {
  const c = brut === null || brut === undefined ? {} : brut
  if (typeof c !== 'object' || Array.isArray(c)) return { erreur: 'Corps JSON attendu : { nature?, attente?, precision? }.' }
  const o = c as Record<string, unknown>
  let nature: Nature | null = null
  if (o.nature !== undefined && o.nature !== null && o.nature !== '') {
    if (typeof o.nature !== 'string' || !(NATURES as readonly string[]).includes(o.nature)) return { erreur: `nature inconnue : ${NATURES.join(', ')}.` }
    nature = o.nature as Nature
  }
  const attente: Attente[] = []
  if (o.attente !== undefined && o.attente !== null) {
    if (!Array.isArray(o.attente) || o.attente.length > ATTENTES.length * 2) return { erreur: `attente : une liste parmi ${ATTENTES.join(', ')}.` }
    for (const a of o.attente) {
      if (typeof a !== 'string' || !(ATTENTES as readonly string[]).includes(a)) return { erreur: `attente inconnue : ${ATTENTES.join(', ')}.` }
      if (!attente.includes(a as Attente)) attente.push(a as Attente)
    }
  }
  let precision: string | null = null
  if (o.precision !== undefined && o.precision !== null) {
    if (typeof o.precision !== 'string') return { erreur: 'precision : un texte.' }
    if (RE_CONTROLE.test(o.precision)) return { erreur: 'precision : caractères de contrôle refusés.' }
    const t = o.precision.trim()
    if (Array.from(t).length > PRECISION_MAX) return { erreur: `precision : ${PRECISION_MAX} caractères au plus.` }
    precision = t || null
  }
  return { nature, attente, precision }
}

/** Le corps de PUT /partage/reglage : { toujours: booleen }. */
export function lireCorpsReglage(brut: unknown): { toujours: boolean } | { erreur: string } {
  const o = brut && typeof brut === 'object' && !Array.isArray(brut) ? (brut as Record<string, unknown>) : null
  if (!o || typeof o.toujours !== 'boolean') return { erreur: 'Corps JSON attendu : { toujours: true | false }.' }
  return { toujours: o.toujours }
}

/** La date ou l'accord tombe au plus tard. */
export function finDePartage(maintenant: Date): Date {
  return new Date(maintenant.getTime() + DUREE_PARTAGE_JOURS * 24 * 3600 * 1000)
}

/** Le compte recense par un export sans trades (Pilotage 0.4) : une lecture utile. */
export function recenseUnCompte(l: Pick<Lecture, 'type' | 'compteLu'>): boolean {
  return l.type === 'illisible' && Boolean(l.compteLu?.plateforme)
}

/** Un fichier que Pilotage ne sait pas lire : `autre`, ou `illisible` sans compte recense (comme Pilotage). */
export function estNonReconnu(l: Pick<Lecture, 'type' | 'compteLu'> | null | undefined): boolean {
  if (!l) return false
  return l.type === 'autre' || (l.type === 'illisible' && !recenseUnCompte(l))
}

/** L'extension du nom, en minuscules, sans le point ; '' sans extension. */
export function extensionDuNom(nom: string): string {
  const m = /\.([a-z0-9]{1,10})$/i.exec(nom.trim())
  return m ? m[1].toLowerCase() : ''
}

/**
 * Le texte d'une demande de la carte « Imports non reconnus confies » : le nom
 * du fichier, l'extension, les reponses du membre. Rien du contenu du fichier.
 */
export function texteDemandePartage(o: { documentId: string; nom: string; nature: Nature | null; attente: readonly Attente[]; precision: string | null; auto: boolean }): string {
  const ext = extensionDuNom(o.nom)
  const lignes = [
    `Fichier confié${o.auto ? ' (réglage « toujours confier »)' : ''} : ${o.nom}${ext ? ` (.${ext})` : ' (sans extension)'}`,
    `C'est : ${o.nature ? LIBELLES_NATURE[o.nature] : 'pas dit'}`,
    `Il en attendait : ${o.attente.length ? o.attente.map(a => LIBELLES_ATTENTE[a]).join(', ') : 'pas dit'}`,
  ]
  if (o.precision) lignes.push(`Son mot : ${o.precision}`)
  lignes.push(`Document : ${o.documentId}`)
  return lignes.join('\n')
}

/** L'empreinte de la demande d'un document : une seule demande par document sur la carte. */
export function empreinteDemandePartage(documentId: string): string {
  return `partage-import:${documentId}`
}

const echapper = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;')

/** Le mail court au membre : son fichier confie se lit maintenant. */
export function mailFichierLu(nom: string): { objet: string; texte: string; html: string } {
  const objet = 'Ton fichier se lit maintenant'
  const texte = [
    'Bonjour,',
    '',
    `Le fichier que tu nous as confié, « ${nom} », se lit maintenant dans Pilotage.`,
    `Ouvre Mes documents pour le ranger : ${LIEN_DOCUMENTS}`,
    '',
    "Merci de nous l'avoir confié. L'accord est tombé : l'équipe n'y a plus accès.",
    '',
    "L'équipe AO Knowledge",
  ].join('\n')
  const html = `<p>Bonjour,</p>
<p>Le fichier que tu nous as confié, « ${echapper(nom)} », se lit maintenant dans Pilotage.</p>
<p><a href="${LIEN_DOCUMENTS}">Ouvre Mes documents pour le ranger</a></p>
<p>Merci de nous l'avoir confié. L'accord est tombé : l'équipe n'y a plus accès.</p>
<p>L'équipe AO Knowledge</p>`
  return { objet, texte, html }
}
