// Tests du tri de l'écran /cours/liens (04/12/2026) :
// - cours-liens-tri.ts : une carte par terme du glossaire (nom, synonyme, anglais)
//   et par paire singulier / pluriel ; titre = le nom le plus employé ; un même
//   cours venu de deux noms montré une fois avec tous ses ids ; bloc « Mots trop
//   généraux ? » = cartes hors glossaire avec des liens à voir, mots courants
//   cochés d'office, vrais concepts non cochés ;
// - le câblage : glossaire lu en parallèle, envoi par paquets de 200, contrôle
//   équipe de la route inchangé, écarté remis à voir possible.
// Aucune base, aucun réseau.
// node scripts/verifier-cours-liens-tri.mjs
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import './resoudre-ts.mjs'

const T = await import('../src/lib/cours-liens-tri.ts')

let n = 0
const bloc = (nom, f) => { f(); n++; console.log(`ok  ${nom}`) }
const lire = (chemin) => readFileSync(new URL(`../${chemin}`, import.meta.url), 'utf8')

const terme = (id, nom, synonymes = [], anglais = null) => ({ id, terme: nom, synonymes, anglais })
const TERMES = [
  terme('t-fvg', 'FVG', ['fair value gap', 'imbalance']),
  terme('t-mss', 'MSS', [], 'market structure shift'),
  terme('t-ob', 'Order block', ['ob']),
  terme('t-macro1', 'Macro (fenêtre horaire)', ['macro']),
  terme('t-macro2', 'Macroéconomie', ['macro']),
]
let k = 0
const lien = (leconId, statut = 'propose', genre = 'lecon') => ({ id: `id-${++k}`, leconId, titre: `Leçon ${leconId}`, formation: 'F', url: '#', trouve: 'texte', score: 0.5, statut, genre })
const brut = (nom, membres, liens) => ({ nom, membres, liens })

bloc('fvg et fair value gap : une seule carte, titre = le plus employé', () => {
  const c = T.fusionnerConcepts([brut('fair value gap', 2, [lien('a')]), brut('fvg', 9, [lien('b')])], TERMES)
  assert.equal(c.length, 1)
  assert.equal(c[0].nom, 'fvg')
  assert.deepEqual(c[0].aussi, ['fair value gap'])
  assert.equal(c[0].auGlossaire, true)
  assert.equal(c[0].liens.length, 2)
})

bloc('nom anglais du glossaire : mss et market structure shift réunis', () => {
  const c = T.fusionnerConcepts([brut('mss', 3, [lien('a')]), brut('market structure shift', 1, [lien('b')])], TERMES)
  assert.equal(c.length, 1)
  assert.deepEqual([c[0].nom, ...c[0].aussi], ['mss', 'market structure shift'])
})

bloc('compte et comptes (hors glossaire) : réunis par le pluriel simple', () => {
  const c = T.fusionnerConcepts([brut('comptes', 1, [lien('a')]), brut('compte', 4, [lien('b')]), brut('fvg', 1, [lien('c')])], TERMES)
  assert.equal(c.length, 2)
  const compte = c.find(x => x.nom === 'compte')
  assert.deepEqual(compte.aussi, ['comptes'])
  assert.equal(compte.auGlossaire, false)
})

bloc('accents : leçon et lecon réunis', () => {
  const c = T.fusionnerConcepts([brut('leçon', 1, [lien('a')]), brut('lecon', 1, [lien('b')])], [])
  assert.equal(c.length, 1)
})

bloc('même leçon venue de deux noms : montrée une fois, ids des deux gardés', () => {
  const a = lien('L1', 'valide'), b = lien('L1', 'propose')
  const c = T.fusionnerConcepts([brut('fvg', 5, [a]), brut('fair value gap', 1, [b, lien('L2')])], TERMES)[0]
  assert.equal(c.liens.length, 2)
  const l1 = c.liens.find(l => l.leconId === 'L1')
  assert.deepEqual(l1.ids.sort(), [a.id, b.id].sort())
  assert.equal(l1.statut, 'propose') // encore à voir tant que l un l est
  assert.equal(c.proposes, 2)
  assert.equal(c.valides, 0)
})

bloc('formation et leçon de même id ne se confondent pas ; formations en tête', () => {
  const c = T.fusionnerConcepts([brut('fvg', 1, [lien('X'), lien('X', 'propose', 'formation')])], TERMES)[0]
  assert.equal(c.liens.length, 2)
  assert.equal(c.liens[0].genre, 'formation')
})

bloc('mot à double sens (macro) : ne sert pas de pont entre deux termes', () => {
  const c = T.fusionnerConcepts([brut('macro', 3, [lien('a')]), brut('macroéconomie', 1, [lien('b')]), brut('macro (fenêtre horaire)', 1, [lien('c')])], TERMES)
  assert.equal(c.length, 3)
  assert.ok(c.every(x => x.auGlossaire))
})

bloc('mots courants : jours, leçon, vidéo, « 15 minutes » ; pas smart money ni « 15m »', () => {
  for (const m of ['lundi', 'Vendredi', 'leçon', 'lecons', 'vidéo', 'exemple', 'image', 'test', 'formation', 'groupe', 'graphiques', 'plateformes', 'sessions', 'positions', 'comptes', 'niveaux', 'ouverture', 'quadrants', 'habitudes', '15 minutes', '5 min', 'analysis', 'execution'])
    assert.equal(T.estMotCourant(m), true, m)
  for (const m of ['smart money', 'discipline', 'psychologie', 'structure', 'rth gap', 'live trading', 'daily', 'weekly', 'london', 'timing', 'macro', 'nasdaq', '15m', '1h', 'fvg'])
    assert.equal(T.estMotCourant(m), false, m)
})

bloc('bloc « Mots trop généraux ? » : lundi coché, smart money non coché, terme du glossaire absent', () => {
  const cartes = T.fusionnerConcepts([
    brut('lundi', 2, [lien('a'), lien('b')]),
    brut('smart money', 5, [lien('c')]),
    brut('fvg', 9, [lien('d')]),
    brut('mardi', 1, [lien('e', 'rejete')]), // plus rien à voir : hors du bloc
  ], TERMES)
  const g = T.motsTropGeneraux(cartes)
  assert.deepEqual(g.map(x => x.nom).sort(), ['lundi', 'smart money'])
  assert.equal(g.find(x => x.nom === 'lundi').coche, true)
  assert.equal(g.find(x => x.nom === 'lundi').proposes, 2)
  assert.equal(g.find(x => x.nom === 'smart money').coche, false)
})

bloc('écarter : seulement les liens à voir des cartes cochées, ids de tous les noms', () => {
  const a = lien('a'), b = lien('b', 'valide'), c1 = lien('c'), c2 = lien('c')
  const cartes = T.fusionnerConcepts([brut('compte', 3, [a, b, c1]), brut('comptes', 1, [c2]), brut('lundi', 1, [lien('z')])], [])
  const ids = T.idsAEcarter(cartes, new Set(['compte']))
  assert.deepEqual(ids.sort(), [a.id, c1.id, c2.id].sort())
})

bloc('câblage serveur : glossaire validé lu en parallèle, fusion par la fonction pure', () => {
  const s = lire('src/lib/cours-liens.ts')
  assert.match(s, /Promise\.all\(\[/)
  assert.match(s, /glossaireTerme\.findMany\(\{ where: \{ statut: 'valide' \}/)
  assert.match(s, /return fusionnerConcepts\(/)
})

bloc('câblage écran et route : paquets de 200, contrôle équipe, écarté remis à voir', () => {
  const e = lire('src/components/LiensEquipe.tsx')
  assert.match(e, /ids\.slice\(i, i \+ 200\)/)
  assert.match(e, /majStatut\(l\.ids, l\.statut === 'rejete' \? 'propose' : 'rejete'\)/)
  assert.match(e, /Remettre les écartés à voir/)
  assert.match(e, /Oui, écarter/)
  const r = lire('src/app/api/cours/liens/route.ts')
  assert.match(r, /estEquipe\(userId\)/)
  assert.match(r, /slice\(0, 200\)/)
})

console.log(`\n${n} blocs ok`)
