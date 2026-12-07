// Verification de la reprise par Aoka (07/12/2026), regles PURES de
// src/lib/reprise/ puis un controle statique des branchements (bot du Live
// Club, chat support du site). Aucune base, aucun reseau.
// Lancement : node scripts/verifier-reprise-aoka.mjs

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

const config = await import('../src/lib/reprise/config.ts')
const dec = await import('../src/lib/reprise/declencheur-pur.ts')
const textes = await import('../src/lib/reprise/textes-pur.ts')
const mentions = await import('../src/lib/liveclub/mentions-pur.ts')

let n = 0
function test(nom, f) {
  f()
  n++
  console.log(`ok  ${nom}`)
}
const lire = (rel) => readFileSync(path.join(RACINE, rel), 'utf8')
const SANS_TIRET_LONG = (s) => !/[—–]/.test(s)

// ---------- Lot 1 : interrupteur, nom, compteur, declencheur

test('interrupteur eteint par defaut, allume seulement a 1', () => {
  assert.equal(config.repriseActive({}), false)
  assert.equal(config.repriseActive({ REPRISE_ACTIVE: 'true' }), false)
  assert.equal(config.repriseActive({ REPRISE_ACTIVE: '1' }), true)
})

test('le nom du bot ciel vit dans UNE constante, l accueil s en sert (texte inchange)', () => {
  assert.equal(config.NOM_BOT_CIEL, 'Bot Live Club')
  assert.equal(mentions.ligneIdentiteAccueil('Nelly'), 'Salut Nelly ! Je suis le Bot Live Club.')
  assert.match(lire('src/lib/liveclub/mentions-pur.ts'), /NOM_BOT_CIEL_DANS_UNE_PHRASE/)
  assert.equal(config.NOM_REPRISE, 'Aoka')
  assert.equal(config.MODELE_REPRISE, 'claude-opus-5-5')
})

test('marqueur : retire en tete (compte), retire ailleurs (ne compte pas), texte intact sans marqueur', () => {
  assert.deepEqual(dec.lireMarqueur('[incompris] Tu parles du Live Club ou de la formation ?'), { texte: 'Tu parles du Live Club ou de la formation ?', incompris: true })
  assert.deepEqual(dec.lireMarqueur('  [INCOMPRIS]\nQuoi ?'), { texte: 'Quoi ?', incompris: true })
  assert.equal(dec.lireMarqueur('Oui. [incompris] fin').incompris, false)
  assert.ok(!dec.lireMarqueur('Oui. [incompris] fin').texte.includes('[incompris]'))
  const t = 'Bonjour  toi,\n\nvoici  la suite'
  assert.deepEqual(dec.lireMarqueur(t), { texte: t, incompris: false })
})

test('plainte d incomprehension de la personne', () => {
  for (const t of ["Tu comprends rien", "c'est pas ma question", 'Non c est pas ça', "t'as pas compris", 'aucun rapport', 'je viens de te dire que non', 'relis mon message'])
    assert.ok(dec.plainteIncompris(t), t)
  for (const t of ['merci, c est clair', 'je comprends pas comment payer', "ça marche"])
    assert.ok(!dec.plainteIncompris(t), t)
})

test('demande d humain dans les mots', () => {
  for (const t of ['Je veux parler à un humain', 'je peux parler avec quelqu un de l équipe ?', 'une vraie personne svp', 'parler à l équipe'])
    assert.ok(dec.demandeHumainTexte(t), t)
  for (const t of ['parler à mes amis du trading', 'je suis humain moi aussi ?'.replace('humain', 'perdu')])
    assert.ok(!dec.demandeHumainTexte(t), t)
})

const U = (c) => ({ role: 'user', content: c })
const A = (c, x = {}) => ({ role: 'assistant', content: c, ...x })

test('compteur : marqueurs de suite, remise a zero par une reponse comprise, par l equipe, par la reprise', () => {
  const fil = [U('a'), A('?', { incompris: true }), U('b'), A('?', { incompris: true })]
  assert.equal(dec.compterIncomprehensions(fil), 2)
  assert.equal(dec.compterIncomprehensions([U('a'), A('?', { incompris: true }), U('b'), A('ok')]), 0)
  assert.equal(dec.compterIncomprehensions([U('a'), A('?', { incompris: true }), { role: 'human', content: 'equipe' }, U('b'), A('?', { incompris: true })]), 1)
  assert.equal(dec.compterIncomprehensions([U('a'), A('?', { incompris: true }), A('Moi c est Aoka', { auteur: 'reprise' }), U('b'), A('?', { incompris: true })]), 1)
  assert.equal(dec.compterIncomprehensions([U('a'), A('?', { incompris: true }), { role: 'system', content: '[système] Reprise par Aoka : demande d un humain.' }, U('b'), A('?', { incompris: true })]), 1)
})

test('compteur : la plainte de la personne rend incomprise la reponse d avant ; les textes fixes du bot sont sautes', () => {
  assert.equal(dec.compterIncomprehensions([U('a'), A('reponse')], "c'est pas ma question"), 1)
  assert.equal(dec.compterIncomprehensions([U('a'), A('?', { incompris: true }), U('b'), A('reponse')], 'tu comprends rien'), 2)
  assert.equal(dec.compterIncomprehensions([U('a'), A('?', { incompris: true }), U('b'), A('menu', { auteur: 'bot' })]), 1)
})

test('declencheur avant : humain, deux incomprehensions, sinon rien', () => {
  assert.equal(dec.declencheurAvant({ messages: [], texte: 'je veux un humain' }), 'humain')
  assert.equal(dec.declencheurAvant({ messages: [], texte: 'bonjour', veutHumain: true }), 'humain')
  assert.equal(dec.declencheurAvant({ messages: [U('a'), A('?', { incompris: true }), U('b'), A('reponse')], texte: 'non c est pas ça' }), 'incomprehension')
  // Une reponse deja marquee puis une plainte : UNE seule reponse incomprise.
  assert.equal(dec.declencheurAvant({ messages: [U('a'), A('?', { incompris: true })], texte: 'non c est pas ça' }), null)
  assert.equal(dec.declencheurAvant({ messages: [U('a'), A('?', { incompris: true })], texte: 'le Live Club' }), null)
})

test('declencheur apres : la deuxieme reponse incomprise de suite ne part pas', () => {
  assert.equal(dec.declencheurApres({ messages: [U('a'), A('?', { incompris: true })], texte: 'b', reponseIncomprise: true }), 'incomprehension')
  assert.equal(dec.declencheurApres({ messages: [U('a'), A('ok')], texte: 'b', reponseIncomprise: true }), null)
  assert.equal(dec.declencheurApres({ messages: [], texte: 'b', reponseIncomprise: false, veutHumain: true }), 'humain')
})

test('textes T1 a T7 : presentation une fois par fil, sans tiret long', () => {
  const premier = textes.textePriseDeMain('humain', false)
  assert.ok(premier.startsWith("Moi c'est Aoka, l'IA d'AOKnowledge. C'est noté, l'équipe est prévenue"))
  assert.ok(textes.textePriseDeMain('incomprehension', true).startsWith("Je crois que je t'ai mal compris."))
  assert.ok(textes.reprisePresentee([A(premier, { auteur: 'reprise' })]))
  assert.ok(!textes.reprisePresentee([A('autre')]))
  for (const t of [textes.T1_HUMAIN, textes.T2_INCOMPRIS, textes.T3_REFORMULATION, textes.T4_PROPOSITION, textes.T5_GESTE, textes.T6_BOUTON_REGLE, textes.T7_PRESENTATION])
    assert.ok(SANS_TIRET_LONG(t), t)
  assert.ok(!/délai|minutes|heures|rapidement/i.test(textes.T1_HUMAIN + textes.T5_GESTE), 'jamais un delai')
})

test('branchements : bot du Live Club et chat du site, derriere l interrupteur', () => {
  const bot = lire('src/lib/liveclub/bot-membre.ts')
  assert.match(bot, /const reprise = repriseActive\(\)/)
  assert.match(bot, /declencheurAvant\(/)
  assert.match(bot, /declencheurApres\(/)
  assert.match(bot, /reprise \? CONSIGNE_INCOMPRIS : null/)
  const site = lire('src/app/api/support/chat/route.ts')
  assert.match(site, /const reprise = repriseActive\(\)/)
  assert.match(site, /reprise \? declencheurAvant\(/)
  assert.match(site, /reprise \? CONSIGNE_INCOMPRIS : null/)
  assert.match(lire('src/lib/liveclub/support-pont.ts'), /incompris: true as const/)
})

console.log(`\n${n} blocs ok`)
