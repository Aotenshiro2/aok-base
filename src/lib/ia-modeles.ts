// Catalogue des modèles proposés pour l'ÉTUDE, et ce que chaque palier
// débloque (demande Brice, 30/08/2026).
//
// La CAPTURE n'est pas concernée : elle tourne sur Haiku pour tout le monde,
// parce que c'est le bon outil pour extraire et trier, pas un modèle au rabais.
// Il n'y a rien à y choisir.
//
// Le sélecteur a deux fonctions, et la seconde est la plus importante :
//  1. montrer d'un coup d'œil ce que débloque le palier supérieur (les modèles
//     hors palier restent visibles, avec un cadenas) ;
//  2. permettre de DESCENDRE volontairement. C'est ce qui rend le sélecteur
//     honnête plutôt que décoratif : l'écart de qualité entre Opus et Sonnet
//     sur une étude est mince (mesuré au banc du 30/08, chacun a trouvé ce que
//     l'autre a raté), alors que l'écart de COÛT est d'un facteur trois. Un
//     membre du Club qui préfère Sonnet triple le nombre d'études qui tiennent
//     dans son budget. C'est un arbitrage réel, pas une punition.
import type { NiveauIA } from './ia-niveau'

export interface ModeleEtude {
  id: string
  nom: string
  /** ce que le modèle apporte, en une phrase, sans superlatif */
  detail: string
  /** palier minimum qui le débloque */
  requis: Exclude<NiveauIA, 'aucun'>
  /** coût observé d'une étude, en micro-euros — sert à afficher « ≈ N études
   *  restantes ». Relevés au banc du 30/08 ; approximatif par construction,
   *  une page avec capture d'écran coûte plus qu'un article court. */
  coutEtudeMicros: number
}

// (07/12/2026, décision Brice) Le Max passe à Opus 5.5 pour l'étude ET le
// mentor, le Premium à Sonnet 5.5 au plus. Les coûts sont recalculés au
// tarif : Opus 5.5 coûte 4/20 $ contre 5/25 pour Opus 5, soit 34 000 x 0,8 ;
// Sonnet 5.5 garde le tarif de Sonnet 5 (2/10), seule la lecture de cache
// baisse. Estimations, pas un nouveau relevé de banc.
export const MODELES_ETUDE: ModeleEtude[] = [
  {
    id: 'claude-opus-5-5',
    nom: 'Opus 5.5',
    detail: 'Le plus fin sur un graphique : il lit tes niveaux et tes outils, et repère ce qui manque au raisonnement.',
    requis: 'club',
    coutEtudeMicros: 27_000,
  },
  {
    id: 'claude-sonnet-5-5',
    nom: 'Sonnet 5.5',
    detail: 'Presque aussi juste sur du texte, trois fois moins cher : trois fois plus d’études dans le même budget.',
    requis: 'premium',
    coutEtudeMicros: 12_000,
  },
  {
    // (04/12/2026) Haiku 5.5 remplace Haiku 4.5 : dix fois moins cher.
    // Estimation, pas un relevé de banc : 4.5 coûtait 7 000, la réflexion
    // (effort low) s'ajoute à un dixième du prix.
    id: 'claude-haiku-5-5',
    nom: 'Haiku 5.5',
    detail: 'Le plus rapide et le plus économique. Fiable pour résumer, moins à l’aise pour lire un graphique.',
    requis: 'premium',
    coutEtudeMicros: 1_000,
  },
]

const RANG: Record<Exclude<NiveauIA, 'aucun'>, number> = { libre: 0, premium: 1, club: 2 }

/** Les anciens identifiants encore enregistrés comme préférence dans les
 *  Carnets : lus comme leur successeur, sans réécrire le stockage du membre. */
const REMPLACES: Record<string, string> = {
  'claude-opus-5': 'claude-opus-5-5',
  'claude-sonnet-5': 'claude-sonnet-5-5',
}

export function modeleAutorise(id: string, niveau: NiveauIA): boolean {
  if (niveau === 'aucun') return false
  const m = MODELES_ETUDE.find(x => x.id === id)
  return Boolean(m && RANG[niveau] >= RANG[m.requis])
}

/** Le modèle par défaut d'un palier : le meilleur qu'il débloque. */
export function modeleParDefaut(niveau: NiveauIA): string {
  if (niveau === 'aucun') return MODELES_ETUDE[MODELES_ETUDE.length - 1].id
  const debloques = MODELES_ETUDE.filter(m => RANG[niveau] >= RANG[m.requis])
  return (debloques[0] ?? MODELES_ETUDE[MODELES_ETUDE.length - 1]).id
}

/**
 * Le modèle réellement employé : la préférence de l'élève si son palier la
 * couvre, le défaut du palier sinon. Le client PROPOSE, le serveur DISPOSE —
 * une préférence bidouillée ne débloque rien.
 */
export function resoudreModeleEtude(prefere: string | null | undefined, niveau: NiveauIA): string {
  // (04/12/2026) Un membre qui avait choisi Haiku 4.5 passe sur Haiku 5.5 à la
  // lecture, sans réécrire sa préférence en base.
  if (prefere && /^claude-haiku-4-5/.test(prefere)) prefere = 'claude-haiku-5-5'
  // (07/12/2026) Même chose pour Opus 5 et Sonnet 5, remplacés par les 5.5.
  if (prefere) prefere = REMPLACES[prefere] ?? prefere
  if (prefere && modeleAutorise(prefere, niveau)) return prefere
  return modeleParDefaut(niveau)
}

export interface ModeleAffiche extends Omit<ModeleEtude, 'coutEtudeMicros'> {
  debloque: boolean
  /** ordre de grandeur d'études restantes dans le budget ; null si sans plafond */
  etudesRestantes: number | null
}

/** Le catalogue tel que l'interface doit le montrer, pour un palier et un
 *  reste de budget donnés. */
export function catalogueAffiche(
  niveau: NiveauIA,
  restantMicros: number,
  sansPlafond: boolean
): ModeleAffiche[] {
  return MODELES_ETUDE.map(({ coutEtudeMicros, ...m }) => ({
    ...m,
    debloque: modeleAutorise(m.id, niveau),
    etudesRestantes: sansPlafond || !Number.isFinite(restantMicros)
      ? null
      : Math.max(0, Math.floor(restantMicros / coutEtudeMicros)),
  }))
}

/**
 * Le modèle du MENTOR (07/12/2026, décision Brice) : il suit les paliers comme
 * l'étude, avec le même choix. Max : Opus 5.5 ; Premium : Sonnet 5.5 au plus,
 * Opus restant réservé au Max. Le membre qui descend en gamme pour l'étude
 * descend aussi pour le mentor : c'est le même budget et le même sélecteur.
 * Un Carnet qui n'envoie pas sa préférence reçoit le défaut de son palier.
 */
export function resoudreModeleMentor(prefere: string | null | undefined, niveau: NiveauIA): string {
  return resoudreModeleEtude(prefere, niveau)
}

/** Le nom affichable d'un modèle du catalogue (« Opus 5.5 »), ou l'id brut. */
export function nomModele(id: string): string {
  return MODELES_ETUDE.find(m => m.id === id)?.nom ?? id
}
