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
  { id: 'a', auteur: 'melanie', titre: 'Macro et style de breaker', type: 'video', sujet: 'Macro Breaker strat', date: '2026-09-15', duree: '37 min', lien: 'https://t.me/c/1/2/3', mots: ['macro', 'breaker', 'stop loss'], resume: 'Placement du stop.', points: ['[01:00] un point'] },
  { id: 'b', auteur: 'brice', titre: 'Théorie des order blocks', type: 'pdf', sujet: 'PDF', date: '2026-05-26', pages: 58, lien: 'https://t.me/c/1/2/4', mots: ['order block'], resume: 'Les order blocks.', points: ['(p. 3) un point'] },
  { id: 'c', auteur: 'adrien', titre: 'La discipline en trading', type: 'pdf', sujet: 'PDF', date: '2026-05-26', pages: 114, lien: 'https://t.me/c/1/2/5', mots: ['discipline', 'psychologie'], resume: 'Tenir ses règles.', points: ['(p. 1) un point'] },
]

const FAUX_SUJETS = [
  { nom: 'Order block', mots: ['order block', 'OB'], sources: ['b', 'a'], academie: [{ titre: 'Leçon OB', module: 'Smart Money Technique', lien: 'https://aoknowledge.com/academie/m/l' }] },
  { nom: 'Discipline', mots: ['discipline', 'psychologie'], sources: ['c'], note: 'Deux sources disent autre chose.' },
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

await bloc('table des sujets : renvois aussi_ailleurs, academie, a_signaler, auteur', () => {
  assert.deepEqual(P.trouverSujets('les order blocks', FAUX_SUJETS).map(s => s.nom), ['Order block'])
  assert.deepEqual(P.trouverSujets('OB', FAUX_SUJETS).map(s => s.nom), ['Order block'])
  assert.deepEqual(P.trouverSujets('cryptomonnaies', FAUX_SUJETS), [])
  const r = P.resultatContenusMelanie({ notion: 'order block' }, FAUSSE_BASE, FAUX_SUJETS)
  assert.deepEqual(r.contenus.map(c => c.lien), ['https://t.me/c/1/2/4'])
  assert.equal(r.contenus[0].de, P.DE_AUTEUR.brice)
  assert.deepEqual(r.aussi_ailleurs.map(x => x.lien), ['https://t.me/c/1/2/3', 'https://aoknowledge.com/academie/m/l'])
  assert.equal(r.aussi_ailleurs[0].de, P.DE_AUTEUR.melanie)
  assert.match(r.aussi_ailleurs[1].de, /académie AOKnowledge, module « Smart Money Technique »/)
  assert.equal(r.a_signaler, undefined)
  assert.equal(r.a_recopier_a_la_fin, "C'est aussi traité ici : Mélanie, vidéo dans « Macro Breaker strat » : https://t.me/c/1/2/3 ; l'académie, « Leçon OB » : https://aoknowledge.com/academie/m/l")
  const d = P.resultatContenusMelanie({ notion: 'discipline' }, FAUSSE_BASE, FAUX_SUJETS)
  assert.equal(d.contenus[0].de, P.DE_AUTEUR.adrien)
  assert.deepEqual(d.a_signaler, ['Deux sources disent autre chose.'])
  assert.equal(d.aussi_ailleurs, undefined)
  assert.match(P.CONSIGNE_CONTENUS_MELANIE, /a_recopier_a_la_fin/)
  assert.match(P.CONSIGNE_CONTENUS_MELANIE, /sans trancher/)
})

await bloc('vraie table des sujets : sources existantes, liens academie, renvois reels', () => {
  const ids = new Set(G.CONTENUS_MELANIE.map(c => c.id))
  assert.ok(G.SUJETS_CONTENUS.length >= 30, `${G.SUJETS_CONTENUS.length} sujets`)
  for (const s of G.SUJETS_CONTENUS) {
    assert.ok(s.sources.length >= 1, s.nom)
    for (const id of s.sources) assert.ok(ids.has(id), `${s.nom} : ${id}`)
    for (const l of s.academie ?? []) assert.match(l.lien, /^https:\/\/aoknowledge\.com\/academie\/[^/]+\/[^/]+$/, s.nom)
  }
  const ob = P.resultatContenusMelanie({ notion: 'order block' })
  assert.ok(ob.aussi_ailleurs?.length >= 2, 'order block : autres sources')
  const ts = P.resultatContenusMelanie({ notion: 'turtle soup' })
  assert.ok(ts.a_signaler?.length >= 1, 'turtle soup : deux sources a signaler')
  // Les renvois varient les coachs : sur les timeframes, Melanie repond et Adrien est cite aussi.
  const tf = P.resultatContenusMelanie({ notion: 'timeframes' })
  assert.ok(tf.aussi_ailleurs?.some(x => /\/1930901866\/12\/\d+$/.test(x.lien)), 'timeframes : un replay d Adrien en renvoi')
  assert.equal(new Set(tf.aussi_ailleurs.filter(x => x.lien.includes('t.me')).map(x => x.court.split(',')[0])).size, 2, 'timeframes : deux coachs differents')
  const cpi = P.resultatContenusMelanie({ notion: 'CPI' })
  assert.equal(cpi.contenus[0].de, P.DE_AUTEUR.adrien, 'CPI : le replay d Adrien d abord')
})

await bloc('fiches generees : champs, liens du groupe, au moins une par sujet', () => {
  const C = G.CONTENUS_MELANIE
  assert.ok(C.length >= 20, `${C.length} fiches`)
  for (const c of C) {
    assert.match(c.lien, c.auteur === 'adrien' ? /^https:\/\/t\.me\/c\/1930901866\/12\/\d+$/ : /^https:\/\/t\.me\/c\/1930901866\/(22809|24392|34|12|16372)\/\d+$/, c.id)
    assert.ok(['melanie', 'adrien', 'brice'].includes(c.auteur), c.id)
    assert.ok(c.resume.length > 40 && c.points.length >= 1, c.id)
    assert.ok(!/[—*]/.test(c.resume + c.points.join(' ')), c.id)
  }
  for (const s of ['Core content by MELMOM', 'Macro Breaker strat', 'PDF', 'Explication charts.']) assert.ok(C.some(c => c.sujet === s), s)
  assert.ok(C.some(c => c.auteur === 'brice'), 'cours de Brice')
})

await bloc('vraie base : les notions phares sortent', () => {
  for (const n of ['macro breaker', 'turtle soup', 'order block', 'timeframes', 'discipline']) {
    assert.ok(P.trouverContenus(n).length >= 1, n)
  }
})

await bloc('cablage : outil du bot, consigne du prompt, boucle de l agent', async () => {
  const noms = M.OUTILS_MEMBRE.map(o => o.name)
  assert.ok(noms.includes('contenus_melanie'))
  assert.ok(noms.indexOf('contenus_melanie') < noms.indexOf('demander_un_humain'))
  assert.ok(M.SYSTEM_PROMPT_MEMBRE.includes('- contenus_melanie : '))
  assert.ok(M.SYSTEM_PROMPT_MEMBRE.includes('Seule exception : ce que Mélanie en dit dans ses contenus du groupe'))
  assert.match(lire('../src/lib/liveclub/agent-membre.ts'), /bloc\.name === NOM_OUTIL_CONTENUS_MELANIE\)[\s\S]{0,80}resultatContenusMelanie\(bloc\.input\)/)
  // Le filet de sortie laisse passer Adrien dans le bot du Live Club (ses replays), pas ailleurs.
  const Pol = await import('../src/lib/politique-information.ts')
  assert.equal(Pol.filtrerSortie('Adrien en parle dans son replay', [], Pol.PRENOMS_PUBLICS_LIVE_CLUB).retraits, 0)
  assert.equal(Pol.filtrerSortie('Adrien en parle dans son replay', []).retraits, 1)
  assert.equal(Pol.filtrerSortie('Adil et Geoffrey', [], Pol.PRENOMS_PUBLICS_LIVE_CLUB).retraits, 2)
  assert.match(lire('../src/lib/liveclub/agent-membre.ts'), /filtrerSortie\([^)]*\), textesDuMembre, PRENOMS_PUBLICS_LIVE_CLUB\)/)
})

console.log(`\n${ok} blocs ok`)
