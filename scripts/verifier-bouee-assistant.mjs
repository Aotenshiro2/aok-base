// Verifie la bouee du 07/12/2026 (decisions de Brice) : B2, le support passe
// en Haiku 5.5 par defaut (effort accepte), memes outils ; B7, la photo du bot
// ciel et le nom en une constante ; l'annonce de l'IA a la premiere reponse
// d'un fil (hors interrupteur) ; le lien PERSONNEL vers l'agent (jeton a
// l'email du compte) quand l'agent est allume. Aucune base, aucun reseau.
//
//   node scripts/verifier-bouee-assistant.mjs

import assert from 'node:assert/strict'
import { existsSync, readFileSync } from 'node:fs'
import './resoudre-ts.mjs'

const lire = p => readFileSync(new URL(`../${p}`, import.meta.url), 'utf8')
let n = 0
const bloc = (nom, f) => { f(); n++; console.log(`ok  ${nom}`) }

const A = await import('../src/lib/assistant.ts')
const S = await import('../src/lib/support-prompt.ts')

bloc('B2 : Haiku 5.5 par defaut, effort low, memes outils et meme prompt', () => {
  assert.ok(lire('src/lib/ai.ts').includes("support: process.env.AI_MODEL_SUPPORT ?? 'claude-haiku-5-5',"))
  const r = S.requeteSupport('claude-haiku-5-5', 'site', [{ role: 'user', content: 'salut' }], null, {})
  assert.equal(r.model, 'claude-haiku-5-5')
  assert.deepEqual(r.output_config, { effort: 'low' })
  const o = S.requeteSupport('claude-opus-5', 'site', [{ role: 'user', content: 'salut' }], null, {})
  assert.deepEqual(r.tools, o.tools, 'memes droits : memes outils')
  assert.deepEqual(r.system, o.system, 'meme prompt')
  assert.equal('output_config' in S.requeteSupport('claude-haiku-4-5', 'site', [], null, {}), false, 'ancien Haiku : pas d effort')
  for (const f of ['scripts/eval-fuites.mjs', 'scripts/eval-besoins.mjs']) {
    assert.ok(lire(f).includes("process.env.AI_MODEL_SUPPORT ?? 'claude-haiku-5-5'"), f)
  }
})

bloc('B7 : la photo du bot ciel et le nom, une constante', () => {
  assert.equal(A.NOM_ASSISTANT, 'Bubble')
  assert.ok(existsSync(new URL(`../public${A.AVATAR_ASSISTANT}`, import.meta.url)), 'image servie')
  const b = lire('src/components/SupportBubble.tsx')
  assert.ok(!b.includes('LifeBuoy'), 'plus d icone de bouee')
  assert.ok(b.includes('{NOM_ASSISTANT}</span>'))
  assert.ok(b.includes("'Équipe' : NOM_ASSISTANT}"))
  assert.equal((b.match(/<Avatar taille=/g) ?? []).length, 3, 'bouton rond, pill et en-tete')
})

bloc('annonce IA : premiere reponse d un fil, une fois, hors interrupteur', () => {
  assert.ok(A.ANNONCE_BOUEE.includes('je suis une IA conversationnelle'))
  assert.ok(A.ANNONCE_BOUEE.startsWith("Moi c'est Bubble, l'IA d'AOKnowledge. "), 'ouverture fixee par Brice le 08/12')
  const premiere = A.avecAnnonceBouee('Bonjour.', [])
  assert.ok(premiere.startsWith(A.ANNONCE_BOUEE) && premiere.endsWith('\n\nBonjour.'))
  const fil = [{ role: 'user', content: 'x' }, { role: 'assistant', content: premiere }]
  assert.equal(A.avecAnnonceBouee('Suite.', fil), 'Suite.')
  // un message du membre qui recopie la phrase ne compte pas
  assert.ok(A.avecAnnonceBouee('R.', [{ role: 'user', content: 'je suis une IA conversationnelle' }]).startsWith(A.ANNONCE_BOUEE))
  assert.equal(A.annonceBoueeFaite([null, 3, { role: 'assistant' }]), false)
  const route = lire('src/app/api/support/chat/route.ts')
  // (07/12, reprise) Prise de main d'Aoka : sa presentation (T7) remplace l'annonce, sinon l'annonce comme avant.
  assert.ok(route.includes('const reply = priseDeMain ? textePriseDeMain(priseDeMain, reprisePresentee(history)) : avecAnnonceBouee('))
  assert.ok(!/AGENT_ELEVES_ACTIF|agentElevesActif/.test(route.slice(route.indexOf('const reply = '), route.indexOf('const reply = ') + 400)))
})

bloc('renvoi vers l agent : lien personnel si allume, rien si eteint', () => {
  const perso = 'https://t.me/aok_liveclub_bot?start=ABCDEFGHIJKLMNOPQRSTUVWX'
  assert.equal(S.consigneRenvoiAgent({}, perso), null, 'eteint : rien')
  assert.ok(S.consigneRenvoiAgent({ AGENT_ELEVES_ACTIF: '1' }, perso).includes(perso))
  assert.ok(S.consigneRenvoiAgent({ AGENT_ELEVES_ACTIF: '1' }, null).includes('https://t.me/'), 'repli : lien d accueil')
  const eteinte = S.requeteSupport('m', 'site', [], null, {}, perso)
  assert.equal(eteinte.system.length, 1, 'eteint : la requete d avant')
  const allumee = S.requeteSupport('m', 'site', [], null, { AGENT_ELEVES_ACTIF: '1' }, perso)
  assert.ok(allumee.system[1].text.includes(perso) && !('cache_control' in allumee.system[1]))
  const l = lire('src/lib/liveclub/lien-agent.ts')
  assert.ok(l.includes('if (!agentElevesActif(env)) return null'), 'aucune lecture ni jeton interrupteur eteint')
  assert.ok(l.includes('return lienBot(await jetonDuCompte(email))'))
  const j = lire('src/lib/liveclub/jetons.ts')
  assert.ok(j.includes("return creerJeton({ usage: 'retour', email: e }, dureeJours)"))
  assert.ok(j.includes('and utilise_le is null and expire_le > now() + interval \'1 day\''), 'reutilise un jeton libre')
  const route = lire('src/app/api/support/chat/route.ts')
  assert.ok(route.includes('const lienAgent = await lienAgentDuCompte(userId)'))
  assert.ok(route.includes('requeteSupport(model, app, messages, note, process.env, lienAgent)'))
})

console.log(`\n${n} blocs OK`)
