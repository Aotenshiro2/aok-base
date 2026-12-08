// La reprise (chantier « la reprise par Aoka », decisions de Brice du 07/12/2026,
// D:\7_Agents\chantiers\reprise-aoka\decisions-brice.md).
//
// Le bot de premier niveau (« bot ciel » : bot du Live Club et bouee du site,
// Haiku 5.5, Sonnet 5.5 sur image) a son PROPRE nom, pas encore choisi (D1 = B).
// Ce nom vit ICI et nulle part ailleurs : le jour ou Brice le choisit, on change
// cette constante. (08/12) La reprise parle sous le meme nom ; « Aoka » ne
// reste qu'en interne (NOM_REPRISE_INTERNE).
//
// Tout passe derriere REPRISE_ACTIVE=1, eteint par defaut (comme
// AGENT_ELEVES_ACTIF) : eteint, les bots font exactement ce qu'ils font
// aujourd'hui. Module PUR (aucune base, aucun reseau).

/** Le nom du bot de premier niveau : Bubble (Brice, 08/12/2026). Le @ Telegram reste @aok_liveclub_bot, plus simple a trouver. */
export const NOM_BOT_CIEL = 'Bubble'
/** Le meme nom dans une phrase (« Je suis Bubble. ») : un prenom, sans article. */
export const NOM_BOT_CIEL_DANS_UNE_PHRASE = NOM_BOT_CIEL

/**
 * Le nom que la reprise DIT a la personne. (08/12/2026, Brice, incident de
 * 19 h 48 : le membre a vu deux noms et deux presentations) Un seul nom cote
 * membre : la reprise parle sous le nom du bot, Bubble. Les textes T1 a T7 et
 * la consigne s'en servent.
 */
export const NOM_REPRISE = NOM_BOT_CIEL
/**
 * Le nom INTERNE de la reprise (Cockpit, lignes « [système] », synthese pour
 * l'equipe) : jamais dit a la personne. Les lignes deja ecrites au fil
 * (« Reprise par Aoka : ... ») restent reconnues (LIGNE_REPRISE_PREFIXE).
 */
export const NOM_REPRISE_INTERNE = 'Aoka'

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
