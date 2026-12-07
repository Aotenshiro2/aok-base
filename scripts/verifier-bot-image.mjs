// Verification HORS LIGNE de la bascule de modele du bot du Live Club sur une
// image (decision B3 de Brice, 07/12/2026) : Haiku 5.5 pour tout, Sonnet 5.5
// pour un message qui porte une image, et le cout trace au modele REELLEMENT
// appele (le plafond du mois de l'agent eleves somme AiUsage.costMicros).
// Aucune base, aucun reseau, aucun modele.
//
//   node scripts/verifier-bot-image.mjs
//
// Sort en code 1 au premier ecart.

import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import './resoudre-ts.mjs'

delete process.env.AI_MODEL_LIVECLUB
delete process.env.AI_MODEL_LIVECLUB_IMAGE
const P = await import('../src/lib/liveclub/prompt-membre.ts')
const C = await import('../src/lib/ia-prix.ts')

let n = 0
const bloc = (nom, f) => { f(); n++; console.log(`ok  ${nom}`) }
const lire = (chemin) => readFileSync(new URL(`../${chemin}`, import.meta.url), 'utf8')

bloc('modele par defaut : Haiku 5.5 sans image, Sonnet 5.5 avec image', () => {
  assert.equal(P.MODELE_LIVECLUB, 'claude-haiku-5-5')
  assert.equal(P.MODELE_LIVECLUB_IMAGE, 'claude-sonnet-5-5')
  assert.equal(P.modeleAgentMembre(false), 'claude-haiku-5-5')
  assert.equal(P.modeleAgentMembre(true), 'claude-sonnet-5-5')
  assert.equal(P.modeleAgentMembre(true, 'a', 'b'), 'b')
  assert.equal(P.modeleAgentMembre(false, 'a', 'b'), 'a')
})

bloc('requete : modele du message et effort bas, Haiku par defaut', () => {
  const m = [{ role: 'user', content: 'bonjour' }]
  const sans = P.requeteAgentMembre(m)
  assert.equal(sans.model, 'claude-haiku-5-5')
  assert.deepEqual(sans.output_config, { effort: 'low' })
  const avec = P.requeteAgentMembre(m, undefined, { modele: 'claude-sonnet-5-5' })
  assert.equal(avec.model, 'claude-sonnet-5-5')
  assert.deepEqual(avec.output_config, { effort: 'low' })
  assert.equal(avec.tool_choice, undefined, 'pas de tool_choice force (400 sur Sonnet 5.5)')
  assert.equal(avec.thinking, undefined, 'pas de thinking disabled (400 sur Sonnet 5.5)')
  assert.deepEqual(avec.tools, sans.tools, 'memes outils')
  assert.deepEqual(avec.system, sans.system, 'meme consigne')
})

bloc('image jointe au dernier message du membre seulement, avant son texte', () => {
  const img = { base64: 'QUJD', mediaType: 'image/png' }
  const m = [
    { role: 'user', content: 'avant' },
    { role: 'assistant', content: 'reponse' },
    { role: 'user', content: 'mon trade' },
  ]
  const j = P.joindreImage(m, img)
  assert.equal(j.length, 3)
  assert.deepEqual(j[0], m[0]); assert.deepEqual(j[1], m[1])
  assert.deepEqual(j[2], { role: 'user', content: [
    { type: 'image', source: { type: 'base64', media_type: 'image/png', data: 'QUJD' } },
    { type: 'text', text: 'mon trade' },
  ] })
  assert.equal(m[2].content, 'mon trade', 'le tableau recu n est pas modifie')
  assert.equal(P.joindreImage(m, null), m)
  assert.equal(P.joindreImage([], img).length, 0)
  const vide = P.joindreImage([{ role: 'user', content: '  ' }], img)
  assert.equal(vide[0].content.length, 1)
})

bloc('prix Sonnet 5.5 connu (pas le tarif par defaut le plus cher)', () => {
  const u = { input_tokens: 1_000_000 }
  assert.equal(C.coutMicroEuros('claude-sonnet-5-5', u), Math.round(2 * C.USD_VERS_EUR * 1e6))
  assert.equal(C.coutMicroEuros('claude-sonnet-5-5', { output_tokens: 1_000_000 }), Math.round(10 * C.USD_VERS_EUR * 1e6))
  assert.equal(C.coutMicroEuros('claude-sonnet-5-5', { cache_read_input_tokens: 1_000_000 }), Math.round(0.1 * C.USD_VERS_EUR * 1e6))
  assert.equal(C.coutMicroEuros('claude-sonnet-5-5', { cache_creation_input_tokens: 1_000_000 }), Math.round(2.5 * C.USD_VERS_EUR * 1e6))
  assert.equal(C.coutMicroEuros('claude-haiku-5-5', u), Math.round(0.1 * C.USD_VERS_EUR * 1e6))
})

bloc('agent-membre : le modele du message pour la requete ET pour AiUsage', () => {
  const src = lire('src/lib/liveclub/agent-membre.ts')
  assert.ok(src.includes('const modele = modeleAgentMembre(!!o.image)'))
  assert.ok(src.includes('requeteAgentMembre(messages, contexte, { relais, lots, pauseDepot, modele })'))
  assert.ok(src.includes('await tracerUsage(telegramId, response.usage, echange, modele)'))
  assert.ok(src.includes('model: modele,'))
  assert.ok(src.includes('costMicros: coutMicroEuros(modeleGrille(modele), usage)'))
  assert.ok(!src.includes('coutMicroEuros(modeleGrille(MODELE_LIVECLUB)'), 'plus de cout au modele fixe')
})

bloc('bot-membre : image a l agent seulement interrupteur allume, avant le parcours equipe', () => {
  const src = lire('src/lib/liveclub/bot-membre.ts')
  const debut = src.indexOf('async function imageVersAgentEleve(')
  assert.ok(debut > 0)
  const corps = src.slice(debut, src.indexOf('\n}\n', debut))
  const lignes = corps.split('\n').map(l => l.trim())
  assert.equal(lignes[1], 'if (!agentElevesActif()) return false', 'premiere ligne : l interrupteur')
  assert.ok(corps.includes("if (!r || r === 'illisible') return false"), 'membre rattache seulement')
  assert.ok(corps.includes('versEquipeSiElleALaMain('), 'l equipe qui a la main garde la main')
  assert.ok(corps.includes('converserAvecAgent(chat, u, texteFil, r, clavierMenu(), recuLe, undefined, telechargement.image)'))
  const i = src.indexOf('if (await imageVersAgentEleve(chat, u, message)) return')
  const j = src.indexOf('if (await recevoirImageMembre(chat, u, message)) return')
  assert.ok(i > 0 && j > i, 'agent avant equipe, equipe en repli')
  assert.ok(src.includes('      image,\n    })'), 'converserAvecAgent passe l image a repondreAuMembre')
})

console.log(`\n${n} tests OK`)
