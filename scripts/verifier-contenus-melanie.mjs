#!/usr/bin/env node
// Verifie l'outil contenus_melanie (06/12/2026) : module pur, fiches generees,
// cablage dans le bot du Live Club. Sans base ni reseau.
//   node scripts/verifier-contenus-melanie.mjs

import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import './resoudre-ts.mjs'

const P = await import('../src/lib/contenus-melanie-pur.ts')
const G = await import('../src/lib/contenus-melanie.generated.ts')
const M = await import('../src/lib/liveclub/prompt-membre.ts')
const lire = chemin => readFileSync(new URL(chemin, import.meta.url), 'utf8')

let ok = 0
async function bloc(nom, f) {
  await f()
  ok++
  console.log(`ok  ${nom}`)
}

const FAUSSE_BASE = [
  { id: 'a', titre: 'Macro et style de breaker', type: 'video', sujet: 'Macro Breaker strat', date: '2026-09-15', duree: '37 min', lien: 'https://t.me/c/1/2/3', mots: ['macro', 'breaker', 'stop loss'], resume: 'Placement du stop.', points: ['[01:00] un point'] },
  { id: 'b', titre: 'Théorie des order blocks', type: 'pdf', sujet: 'PDF', date: '2026-05-26', pages: 58, lien: 'https://t.me/c/1/2/4', mots: ['order block'], resume: 'Les order blocks.', points: ['(p. 3) un point'] },
  { id: 'c', titre: 'La discipline en trading', type: 'pdf', sujet: 'PDF', date: '2026-05-26', pages: 114, lien: 'https://t.me/c/1/2/5', mots: ['discipline', 'psychologie'], resume: 'Tenir ses règles.', points: ['(p. 1) un point'] },
]

await bloc('recherche : abreviations, accents, mots de la demande ignores', () => {
  assert.deepEqual(P.trouverContenus('OB', 3, FAUSSE_BASE).map(c => c.id), ['b'])
  assert.deepEqual(P.trouverContenus('ce que Mélanie explique sur le breaker', 3, FAUSSE_BASE).map(c => c.id), ['a'])
  assert.deepEqual(P.trouverContenus('discipline', 3, FAUSSE_BASE).map(c => c.id), ['c'])
  assert.deepEqual(P.trouverContenus('cryptomonnaies', 3, FAUSSE_BASE), [])
  assert.deepEqual(P.trouverContenus('video', 3, FAUSSE_BASE), [])
})

await bloc('resultat : lien, sujet, consigne ; entree invalide ; rien trouve', () => {
  const r = P.resultatContenusMelanie({ notion: 'macro breaker' }, FAUSSE_BASE)
  assert.equal(r.contenus.length, 1)
  assert.equal(r.contenus[0].lien, 'https://t.me/c/1/2/3')
  assert.match(r.contenus[0].ou, /Macro Breaker strat/)
  assert.equal(r.consigne, P.CONSIGNE_CONTENUS_MELANIE)
  assert.match(P.CONSIGNE_CONTENUS_MELANIE, /tu ne l'as pas et tu ne le déduis pas/)
  assert.match(P.CONSIGNE_CONTENUS_MELANIE, /Aucun avis sur un trade/)
  assert.ok(P.resultatContenusMelanie({}, FAUSSE_BASE).erreur)
  const vide = P.resultatContenusMelanie({ notion: 'cryptomonnaies' }, FAUSSE_BASE)
  assert.deepEqual(vide.contenus, [])
  assert.match(vide.consigne, /sans rien inventer/)
})

await bloc('fiches generees : champs, liens du groupe, au moins une par sujet', () => {
  const C = G.CONTENUS_MELANIE
  assert.ok(C.length >= 20, `${C.length} fiches`)
  for (const c of C) {
    assert.match(c.lien, /^https:\/\/t\.me\/c\/1930901866\/(22809|24392|34)\/\d+$/, c.id)
    assert.ok(c.resume.length > 40 && c.points.length >= 1, c.id)
    assert.ok(!/[—*]/.test(c.resume + c.points.join(' ')), c.id)
  }
  for (const s of ['Core content by MELMOM', 'Macro Breaker strat', 'PDF']) assert.ok(C.some(c => c.sujet === s), s)
})

await bloc('vraie base : les notions phares sortent', () => {
  for (const n of ['macro breaker', 'turtle soup', 'order block', 'timeframes', 'discipline']) {
    assert.ok(P.trouverContenus(n).length >= 1, n)
  }
})

await bloc('cablage : outil du bot, consigne du prompt, boucle de l agent', () => {
  const noms = M.OUTILS_MEMBRE.map(o => o.name)
  assert.ok(noms.includes('contenus_melanie'))
  assert.ok(noms.indexOf('contenus_melanie') < noms.indexOf('demander_un_humain'))
  assert.ok(M.SYSTEM_PROMPT_MEMBRE.includes('- contenus_melanie : '))
  assert.ok(M.SYSTEM_PROMPT_MEMBRE.includes('Seule exception : ce que Mélanie en dit dans ses contenus du groupe'))
  assert.match(lire('../src/lib/liveclub/agent-membre.ts'), /bloc\.name === NOM_OUTIL_CONTENUS_MELANIE\)[\s\S]{0,80}resultatContenusMelanie\(bloc\.input\)/)
})

console.log(`\n${ok} blocs ok`)
