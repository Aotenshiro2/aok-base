// Une suggestion d'amelioration a transmettre (08/12/2026, incident de 19 h 48).
// Module PUR : scripts/verifier-bubble-suggestion.mjs.
//
// Le membre ecrit « Tu pourrais remonter a Brice qu'un peu de reparti
// humoristique ca n'a jamais fait de mal ». Ce n'etait pas une demande
// d'humain : aucun mot de RE_HUMAIN (reprise/declencheur-pur.ts) ne la prend,
// c'est le modele du bot (agent-membre) qui a appele demander_un_humain. Le
// drapeau veutHumain a fait prendre la main a la reprise (declencheurApres),
// et le tri de fin d'echange (triLimites) a range le message en « Question
// sans reponse du bot ».
//
// Brice : « Pour une simple demande de remonter, Bubble peut le faire. C'est
// pas une demande non reussie, c'est l'user qui veut une amelioration. » Le
// SERVEUR reconnait donc la suggestion AVANT le modele : reponse fixe courte,
// pas d'escalade, et le texte entier du membre devient un besoin de nature
// 'fonction'. Une vraie demande d'humain (remboursement, probleme, « parler a
// quelqu'un ») n'est JAMAIS une suggestion, meme formulee « remonte a Brice ».

import { demandeHumainTexte } from '../reprise/declencheur-pur'

function normaliser(t: string): string {
  return t.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[’`]/g, "'").replace(/\s+/g, ' ').trim()
}

/** A qui l'on transmet : Brice, l'equipe, les createurs... */
const DESTINATAIRE = "(brice|l'?equipe|l ?equipe|equipe|vous|eux|les (createurs|admins?|responsables|formateurs)|l'?admin|aok|aoknowledge|tes createurs|ton createur|tes developpeurs|les devs?)"

// Le geste de transmettre une idee (texte normalise : minuscules, sans accents).
const RE_SUGGESTION: RegExp[] = [
  new RegExp(`\\b(remonte[rsz]?|fais remonter|faire remonter|faites remonter)\\b.{0,40}\\b(a|au|aux) ${DESTINATAIRE}`),
  new RegExp(`\\b(transmet(s|tre|tez|te)?|fais passer|faire passer|faites passer|passe[rz]? le message)\\b.{0,40}\\b(a|au|aux) ${DESTINATAIRE}`),
  new RegExp(`\\b(dis|dites|dire|signale[rz]?|previen[st]?|prevenir) (le )?(a|au|aux) ${DESTINATAIRE}\\b`),
  /\bsuggestions?\b/,
  /\bje (te |vous )?(suggere|propose)\b/,
  /\b(une |petite |mon |un )?(idee|remarque|retour|feedback) (d'amelioration |pour (brice|l'?equipe|vous|aok))/,
  /\bidee d'amelioration\b/,
  /\b(ce|ca) serait (bien|cool|top|sympa|chouette|genial|super) (que|de|d'|si)\b/,
  /\bfeedback\b/,
]

// Ce qui fait une vraie demande (jamais une simple suggestion) : un humain
// demande, de l'argent, un probleme a regler, un acces, un rappel.
const RE_PAS_SUGGESTION: RegExp[] = [
  /rembours|reclam|plainte|litige|arnaque|factur|resili|desabonn|desinscri|annul|preleve|prelevement|paiement|payer|paye |debit|argent/,
  /\b(probleme|souci|bug|bugge|beug|bloque|bloquee|erreur|plante|panne|urgent|urgence)\b/,
  /\b(marche|fonctionne|fonctionnent|marchent) (pas|plus)\b/,
  /\b(n'arrive|arrive) (pas|plus)\b/,
  /\b(pas|plus) (d'|d )?acces\b/, /\bacceder\b/, /\b(me )?connecter\b/, /\bmot de passe\b/, /\bcompte\b/, /\babonnement\b/,
  /\b(parler|discuter|appeler|telephoner|contacter|joindre|rappeler|recontacter)\b/,
  /\b(me|m') ?(repond|rappel|recontact|ecri|appel)/,
  /\bhumain|quelqu'?un|vraie personne|conseill/,
  /\b(supprim|effac)/, /\brgpd\b/,
]

/**
 * Le message est-il une simple suggestion d'amelioration a transmettre ?
 * Vrai seulement s'il dit transmettre une idee ET ne porte aucune vraie
 * demande (humain, argent, probleme, acces, rappel). Pur.
 */
export function estSuggestionATransmettre(texte: string | null | undefined): boolean {
  if (typeof texte !== 'string' || !texte.trim()) return false
  if (demandeHumainTexte(texte)) return false
  const t = normaliser(texte)
  if (t.length > 1500) return false
  if (RE_PAS_SUGGESTION.some(re => re.test(t))) return false
  return RE_SUGGESTION.some(re => re.test(t))
}

/** La reponse fixe du bot a une suggestion : courte, sans « un humain lira », sans detail. */
export const TEXTE_SUGGESTION_BRICE = "C'est noté, je transmets à Brice."
export const TEXTE_SUGGESTION_EQUIPE = "C'est noté, je transmets à l'équipe."

/** Brice nomme, on transmet a Brice ; sinon a l'equipe. Pur. */
export function texteReponseSuggestion(texte: string): string {
  return /\bbrice\b/.test(normaliser(texte ?? '')) ? TEXTE_SUGGESTION_BRICE : TEXTE_SUGGESTION_EQUIPE
}

/** La nature du besoin enregistre : une fonction (amelioration souhaitee), jamais un blocage. */
export const NATURE_SUGGESTION = 'fonction' as const
