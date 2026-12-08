// La reprise (chantier « la reprise par Aoka », decisions de Brice du 07/12/2026,
// D:\7_Agents\chantiers\reprise-aoka\decisions-brice.md).
//
// Le bot de premier niveau (« bot ciel » : bot du Live Club et bouee du site,
// Haiku 5.5, Sonnet 5.5 sur image) a son PROPRE nom, pas encore choisi (D1 = B).
// Ce nom vit ICI et nulle part ailleurs : le jour ou Brice le choisit, on change
// cette constante. Seule la reprise s'appelle Aoka : quand elle prend le
// relais, elle se presente une fois (Brice, 08/12).
//
// Tout passe derriere REPRISE_ACTIVE=1, eteint par defaut (comme
// AGENT_ELEVES_ACTIF) : eteint, les bots font exactement ce qu'ils font
// aujourd'hui. Module PUR (aucune base, aucun reseau).

/** Le nom du bot de premier niveau : Bubble (Brice, 08/12/2026). Le @ Telegram reste @aok_liveclub_bot, plus simple a trouver. */
export const NOM_BOT_CIEL = 'Bubble'
/** Le meme nom dans une phrase (« Je suis Bubble. ») : un prenom, sans article. */
export const NOM_BOT_CIEL_DANS_UNE_PHRASE = NOM_BOT_CIEL

/** Le nom de la reprise, dit quand elle prend la main (D1 = B ; Brice, 08/12 : on garde Aoka). */
export const NOM_REPRISE = 'Aoka'
/** Alias (08/12) : le meme nom, pour le Cockpit et les lignes « [système] ». */
export const NOM_REPRISE_INTERNE = NOM_REPRISE

/** D4 : la reprise en Opus 5.5. */
export const MODELE_REPRISE = 'claude-opus-5-5'
/** D5 : au-dela du plafond du jour, Sonnet 5.5, puis l'humain seul. */
export const MODELE_REPRISE_SECOURS = 'claude-sonnet-5-5'

/** D5 : 2 $ par jour (jour de Paris), toutes reprises confondues. */
export const PLAFOND_REPRISE_JOUR_USD = 2
/** D5 : alerte dans le Cockpit a 80 % du plafond. */
export const SEUIL_ALERTE_PLAFOND = 0.8
/**
 * D5 : la part de secours (Sonnet) au-dela du plafond, en plus du plafond.
 * CHOIX REVERSIBLE (pas de reponse de Brice) : 50 % du plafond, soit 1 $ ;
 * au-dela, l'humain seul.
 */
export const PART_SECOURS_PLAFOND = 0.5

/** Deux incomprehensions de suite = la reprise prend la main (T2). */
export const INCOMPREHENSIONS_AVANT_REPRISE = 2

/** L'interrupteur : REPRISE_ACTIVE=1. Toute autre valeur = eteint. */
export function repriseActive(env: Record<string, string | undefined> = process.env): boolean {
  return env.REPRISE_ACTIVE === '1'
}
