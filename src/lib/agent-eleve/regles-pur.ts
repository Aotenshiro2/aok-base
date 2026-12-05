/**
 * Les regles de l'agent eleves, a valider une fois par l'eleve avant d'aller
 * plus loin (decision de Brice du 05/12) : un accueil court au /start, puis le
 * texte des regles avec un bouton « J'ai lu et j'accepte » en bas, comme a
 * l'installation d'un logiciel. L'eleve lit ou non, on garde la trace du clic.
 *
 * Fond repris des decisions deja prises : page des limites (6 clauses
 * conformes, 05/12), page « Bot du Live Club : 5 textes » de l'Orchestre
 * Academie (donnees gardees tant qu'il est membre puis un an, risque de perte
 * une fois par mois au plus, aiguiller sans conseiller).
 *
 * La phrase « je suis une IA » ne sert qu'a l'ouverture de l'agent evolue
 * (nouveau nom et nouveau design avec le Marketing) : le bot du Live Club
 * actuel ne l'annonce pas (Brice, 05/12).
 */

/** Change quand le texte change : l'eleve revalide alors une fois. */
export const VERSION_REGLES = '2026-12-05'

export const BOUTON_ACCEPTER = "J'ai lu et j'accepte"

/** Le nom de l'agent, en cours de choix avec le Marketing. */
export const NOM_AGENT = "l'assistant d'AOKnowledge"

/** Le premier message au /start : court, sans pave. */
export function accueilCourt(prenom: string | null): string {
  const salut = prenom ? `Salut ${prenom} !` : 'Salut !'
  return `${salut} Je suis ${NOM_AGENT}. Avant qu'on commence, lis les règles juste en dessous et valide-les avec le bouton « ${BOUTON_ACCEPTER} » en bas.`
}

export const PHRASE_RISQUE_PERTE =
  'Le trading comporte un risque de perte en capital : ne trade jamais une somme que tu ne peux pas perdre.'

export const TEXTE_REGLES = [
  `Merci de valider ce texte avant d'aller plus loin, avec le bouton « ${BOUTON_ACCEPTER} » en bas des règles.`,
  '',
  'Les règles de l\'assistant',
  '',
  "1. Je suis une intelligence artificielle. Je peux me tromper : pour tout ce qui compte, demande un humain, l'équipe te répond ici.",
  `2. Je t'aide à suivre ta formation et à te poser les bonnes questions. Je ne donne ni conseil en investissement, ni avis sur un trade, ni signal, ni montant : tes décisions restent les tiennes. ${PHRASE_RISQUE_PERTE}`,
  "3. Pour te suivre, je lis ton accès, ta progression dans l'académie et nos échanges ici, jamais tes moyens de paiement. Tes messages sont traités par notre prestataire d'IA, Anthropic, aux États-Unis, et gardés par AOKnowledge tant que tu es membre, puis un an. Tu peux demander leur suppression à l'équipe. Le détail et tes droits : aoknowledge.com/politique-de-confidentialite",
  "4. Mon usage est limité par jour et par mois selon ton accès. Quand la limite est atteinte, l'équipe reste joignable ici.",
  "5. Si ta question est traitée dans un contenu payant que tu n'as pas, je te le dis et je te demande si tu veux en savoir plus. Je ne te propose rien sans ton accord.",
  "6. Je ne promets aucun résultat, je ne donne aucune information sur les autres membres, et je ne touche ni à tes paiements ni à ton accès : tout cela passe par l'équipe.",
].join('\n')

/** Faut-il (re)montrer les regles ? Oui tant que la version courante n'est pas acceptee. */
export function reglesAAccepter(versionAcceptee: string | null | undefined): boolean {
  return versionAcceptee !== VERSION_REGLES
}

const JOUR_MS = 24 * 60 * 60 * 1000

/** Rappel du risque de perte : une fois par mois au plus (Brice : « le membre est majeur, il sait »). */
export function rappelRisqueAFaire(dernierRappel: Date | null, maintenant: Date): boolean {
  if (!dernierRappel) return true
  return maintenant.getTime() - dernierRappel.getTime() >= 30 * JOUR_MS
}
