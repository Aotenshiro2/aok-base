// Verification de l'incident du 08/12/2026 a 19 h 48 (bot Bubble) : une
// suggestion a remonter a Brice prise pour une demande d'humain, l'IA
// presentee deux fois de suite. Regles PURES puis un controle
// statique des branchements. Aucune base, aucun reseau, aucun appel de modele.
// Lancement : node scripts/verifier-bubble-suggestion.mjs

import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { register } from 'node:module'
import { fileURLToPath, pathToFileURL } from 'node:url'
import path from 'node:path'

const RACINE = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const SRC = pathToFileURL(path.join(RACINE, 'src') + path.sep).href
register('data:text/javascript,' + encodeURIComponent(`
const SRC = ${JSON.stringify(SRC)};
export async function resolve(spec, ctx, next) {
  try { return await next(spec, ctx) } catch (err) {
    let base = null
    if (spec.startsWith('@/')) base = new URL(spec.slice(2), SRC).href
    else if ((spec.startsWith('./') || spec.startsWith('../')) && ctx.parentURL) base = new URL(spec, ctx.parentURL).href
    if (!base) throw err
    for (const c of [base + '.ts', base + '/index.ts']) { try { return await next(c, ctx) } catch {} }
    throw err
  }
}`))

const sug = await import('../src/lib/liveclub/suggestion-pur.ts')
const dec = await import('../src/lib/reprise/declencheur-pur.ts')
const textes = await import('../src/lib/reprise/textes-pur.ts')
const cp = await import('../src/lib/reprise/consigne-pur.ts')
const config = await import('../src/lib/reprise/config.ts')
const mentions = await import('../src/lib/liveclub/mentions-pur.ts')

let n = 0
function test(nom, f) {
  f()
  n++
  console.log(`ok  ${nom}`)
}
const lire = (rel) => readFileSync(path.join(RACINE, rel), 'utf8')
const U = (content) => ({ role: 'user', content })
const A = (content, x = {}) => ({ role: 'assistant', content, ...x })

const INCIDENT = "Tu pourrais remonter à Brice qu'un peu de réparti humoristique ça n'a jamais fait de mal"

test('incident du 08/12 : suggestion, sans escalade, reponse courte, nature fonction', () => {
  assert.equal(sug.estSuggestionATransmettre(INCIDENT), true)
  // Aucun declencheur de la reprise sur ses mots (la cause etait l'outil du modele).
  assert.equal(dec.demandeHumainTexte(INCIDENT), false)
  assert.equal(dec.declencheurAvant({ messages: [], texte: INCIDENT }), null)
  const rep = sug.texteReponseSuggestion(INCIDENT)
  assert.equal(rep, "C'est noté, je fais remonter à l'équipe.")
  assert.ok(!/humain|aoka|IA/i.test(rep), rep)
  assert.equal(sug.NATURE_SUGGESTION, 'fonction')
})

test('autres suggestions reconnues (Brice ou l equipe)', () => {
  for (const t of [
    "Ce serait bien d'avoir un mode sombre dans le journal",
    'Petite suggestion : des replays plus courts',
    'Dis à Brice que ses lives sont top, continuez comme ça',
    "Tu peux transmettre à l'équipe que les visuels sont super",
    "Fais remonter à l'équipe qu'un récap hebdo serait cool",
    'Dis à Mélanie que son live de ce matin était top',
    "Transmets à Adrien que j'adore ses posts mindset",
    'Tu peux dire à Adil que le site est beaucoup plus clair',
    'Dis-le à Mel, ses analyses sont géniales',
    "Il faudrait ajouter un récap des lives chaque semaine",
    'Vous devriez organiser un live le week-end',
    "Ce serait mieux d'avoir les replays dans l'ordre",
    'Pourquoi pas ajouter un quiz après chaque module',
  ]) assert.equal(sug.estSuggestionATransmettre(t), true, t)
  assert.equal(sug.texteReponseSuggestion('Dis à Mélanie que son live était top'), "C'est noté, je fais remonter à l'équipe.")
  assert.equal(sug.texteReponseSuggestion('Dis-le à Mel'), "C'est noté, je fais remonter à l'équipe.")
  assert.equal(sug.texteReponseSuggestion("Transmets à Adrien que j'adore ses posts"), "C'est noté, je fais remonter à l'équipe.")
  assert.equal(sug.texteReponseSuggestion('Tu peux dire à Adil que le site est clair'), "C'est noté, je fais remonter à l'équipe.")
  assert.equal(sug.texteReponseSuggestion('Vous devriez organiser un live le week-end'), "C'est noté, je fais remonter à l'équipe.")
  assert.equal(sug.texteReponseSuggestion("Tu peux transmettre à l'équipe que les visuels sont super"), "C'est noté, je fais remonter à l'équipe.")
})

test('vraies demandes d humain : jamais une suggestion, la reprise prend la main', () => {
  for (const t of [
    'Je veux parler à un humain',
    "Remonte à Brice que je veux être remboursé, je veux parler à quelqu'un de l'équipe",
    "Suggestion : j'ai un problème d'accès, je veux parler avec un conseiller",
    "Dis à Brice que je veux discuter avec une vraie personne, c'est pour un remboursement",
  ]) {
    assert.equal(sug.estSuggestionATransmettre(t), false, t)
    assert.equal(dec.declencheurAvant({ messages: [], texte: t }), 'humain', t)
  }
})

test('transmettre un probleme, une reclamation ou un remboursement : pas une suggestion (chemin d avant)', () => {
  for (const t of [
    "Transmets à l'équipe que je n'arrive pas à me connecter",
    'Remonte à Brice que le paiement a été débité deux fois',
    "Dis à Brice que j'ai un bug sur le journal",
    "Fais remonter à l'équipe ma réclamation",
    'Dis à Brice de me rappeler',
    'Ce serait bien que vous me remboursiez',
    "Il faudrait que je me connecte comment ?",
    "Dis à Mélanie de me rappeler",
    "Il faudrait que tu m'expliques le breaker",
    'Vous devriez me rembourser',
  ]) assert.equal(sug.estSuggestionATransmettre(t), false, t)
  assert.equal(sug.estSuggestionATransmettre(''), false)
  assert.equal(sug.estSuggestionATransmettre(null), false)
  assert.equal(sug.estSuggestionATransmettre('Comment je fais pour voir les replays ?'), false)
})

test('Aoka se presente une fois quand elle prend le relais, jamais deux fois de suite', () => {
  // L'annonce de Bubble ne compte pas : Aoka est un autre assistant, elle se presente en prenant le relais.
  const avecAnnonce = [A(`${mentions.ANNONCE_IA}\n\nRègles...`), U('Je veux parler à un humain')]
  assert.equal(mentions.annonceDejaFaite(avecAnnonce), true)
  assert.equal(textes.reprisePresentee(avecAnnonce), false)
  const prise = textes.textePriseDeMain('humain', textes.reprisePresentee(avecAnnonce))
  assert.ok(prise.startsWith("Salut, moi c'est Aoka, je me permets de prendre rapidement le relais. Je suis le grand frère de Bubble, une IA d'AOKnowledge moi aussi, et je peux traiter des demandes plus avancées. Ton message reste"), prise)
  // Deja presentee dans le fil : T1 seul.
  assert.equal(textes.textePriseDeMain('humain', textes.reprisePresentee([...avecAnnonce, A(prise, { auteur: 'reprise' })])), textes.T1_HUMAIN)
  // Le fil de l'incident : l'ancienne presentation « Moi c'est Aoka » compte aussi.
  const incident = [U(INCIDENT), A("Moi c'est Aoka, l'IA d'AOKnowledge. C'est noté...", { auteur: 'reprise' })]
  assert.equal(textes.reprisePresentee(incident), true)
  // La presentation de la reprise compte.
  assert.equal(textes.reprisePresentee([A(textes.textePriseDeMain('incomprehension', false), { auteur: 'reprise' })]), true)
  // Le filet retire toute auto-presentation du modele de la reprise (second message de l'incident).
  const f = cp.filetReprise("Bien vu… Je suis Aoka, l'IA d'AOKnowledge. Ton idée est transmise à Brice.")
  assert.equal(f.texte, 'Ton idée est transmise à Brice.')
  assert.equal(cp.filetReprise('Je suis Bubble. Je regarde ton accès.').texte, 'Je regarde ton accès.')
  assert.equal(cp.filetReprise("Moi c'est Bubble, l'IA d'AOKnowledge. Je regarde ton accès.").texte, 'Je regarde ton accès.')
  // « Aoka » seul reste permis (l'app de bureau du meme nom).
  assert.equal(cp.filetReprise("L'app Aoka lit ton MT5.").texte, "L'app Aoka lit ton MT5.")
  // La consigne le dit explicitement.
  assert.match(cp.CONSIGNE_REPRISE, /Ne te présente JAMAIS/)
  assert.match(cp.CONSIGNE_REPRISE, /si l'historique montre déjà une présentation/)
})

test('fil neuf : une seule presentation, sous le nom Aoka', () => {
  const neuf = [U('Je veux parler à un humain')]
  assert.equal(textes.reprisePresentee(neuf), false)
  const prise = textes.textePriseDeMain('humain', textes.reprisePresentee(neuf))
  assert.ok(prise.startsWith("Salut, moi c'est Aoka, je me permets de prendre rapidement le relais. Je suis le grand frère de Bubble, une IA d'AOKnowledge moi aussi, et je peux traiter des demandes plus avancées. Ton message reste bien transmis à l'équipe"), prise)
  assert.equal(prise.split('Aoka').length - 1, 1)
  // Les mots de la personne et les lignes « [système] » ne comptent jamais comme une presentation.
  assert.equal(textes.reprisePresentee([U("Moi c'est Bubble, l'IA d'AOKnowledge ?"), { role: 'membre', content: "je suis une IA conversationnelle" }, { role: 'system', content: "[système] Moi c'est Aoka" }]), false)
})

test('textes : Bubble ne dit jamais Aoka, la reprise dit Aoka une seule fois', () => {
  assert.equal(config.NOM_REPRISE, 'Aoka')
  for (const t of [sug.TEXTE_SUGGESTION_BRICE, sug.TEXTE_SUGGESTION_EQUIPE, mentions.ANNONCE_IA]) assert.ok(!/aoka/i.test(t), t)
  const membres = [
    textes.T1_HUMAIN, textes.T2_INCOMPRIS, textes.T3_REFORMULATION, textes.T4_PROPOSITION, textes.T5_GESTE,
    textes.T6_BOUTON_REGLE, textes.T7_PRESENTATION, cp.CONSIGNE_REPRISE,
    textes.textePriseDeMain('humain', false), textes.textePriseDeMain('incomprehension', false),
  ]
  for (const t of membres) assert.ok(!/[—–]/.test(t), t)
  assert.equal(textes.textePriseDeMain('humain', false).split('Aoka').length - 1, 1)
  assert.equal(textes.textePriseDeMain('humain', true).includes('Aoka'), false)
  assert.ok(dec.ligneReprise('humain').startsWith('Reprise par Aoka'))
})

test('branchements : la suggestion passe avant le modele et la reprise, besoin de nature fonction', () => {
  const bot = lire('src/lib/liveclub/bot-membre.ts')
  const debut = bot.indexOf('async function converserAvecAgent(')
  const iSug = bot.indexOf('estSuggestionATransmettre(texte)', debut)
  const iDec = bot.indexOf('declencheurAvant(', debut)
  const iAgent = bot.indexOf('repondreAuMembre(', debut)
  assert.ok(debut > 0 && iSug > debut && iSug < iDec && iSug < iAgent, 'la suggestion avant la reprise et le modele')
  const bloc = bot.slice(iSug, iDec)
  assert.match(bloc, /enregistrerSuggestionDuBot\(/)
  assert.match(bloc, /repondre\(texteReponse, undefined, false, undefined, \{ auteur: 'bot' \}\)/)
  assert.ok(!/veutHumain: true|prendreLaMain/.test(bloc), 'pas d escalade')
  assert.match(bot, /annonceDejaFaite\(etat\?\.messages \?\? \[\]\) \? TEXTE_REGLES/)
  const etape = lire('src/lib/liveclub/besoin-etape.ts')
  assert.match(etape, /signalerDepuisBot\(\{[^}]*nature: NATURE_SUGGESTION \}\)/)
  const membres = lire('src/lib/besoins/membres.ts')
  assert.match(membres, /\.\.\.\(o\.nature \? \{ fixe: \{ nature: o\.nature \} \} : \{\}\)/)
})

// L'avant / apres du message de l'incident (texte fixe du serveur).
console.log('\nAPRES, message de l incident :')
console.log(`  membre : ${INCIDENT}`)
console.log(`  Bubble : ${sug.texteReponseSuggestion(INCIDENT)}`)
console.log(`\n${n} tests ok`)
