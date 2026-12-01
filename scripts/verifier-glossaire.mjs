// Glossaire (01/12/2026) : vérifie les règles pures de src/lib/glossaire-pur.ts.
//   node scripts/verifier-glossaire.mjs   (Node 22 : le .ts est lu sans compilation)
import assert from 'node:assert/strict'
import { cles, libellePages, lettreDe, plier, rechercher, texteTerme, trouverTerme, trouverTermes } from '../src/lib/glossaire-pur.ts'

const T = (id, terme, synonymes = [], anglais = null, definition = 'déf') => ({ id, terme, synonymes, anglais, definition, nbPages: 0 })
const termes = [
  T('1', 'Fair Value Gap', ['FVG', 'Déséquilibre']),
  T('2', 'Order Block', ['OB'], 'Order Block'),
  T('3', 'Pips', [], null, 'Unité de mesure du mouvement des prix'),
  T('4', 'Équilibre', [], 'Equilibrium'),
]
let blocs = 0
const bloc = (nom, f) => { f(); blocs++; console.log('ok', nom) }

bloc('plier : accents, casse, ponctuation', () => {
  assert.equal(plier('  Équilibre  '), 'equilibre')
  assert.equal(plier('Market-Structure Shift'), 'market structure shift')
  assert.deepEqual(cles('Pips'), ['pips', 'pip'])
})
bloc('trouverTerme : nom, synonyme, anglais, pluriel', () => {
  assert.equal(trouverTerme('fvg', termes)?.id, '1')
  assert.equal(trouverTerme('desequilibre', termes)?.id, '1')
  assert.equal(trouverTerme('equilibrium', termes)?.id, '4')
  assert.equal(trouverTerme('Order Blocks', termes)?.id, '2')
  assert.equal(trouverTerme('pip', termes)?.id, '3')
  assert.equal(trouverTerme('order', termes), null)
  assert.equal(trouverTerme('o', termes), null)
})
bloc('rechercher : synonymes et définitions, pertinence', () => {
  assert.deepEqual(rechercher('ob', termes).map(t => t.id)[0], '2')
  assert.deepEqual(rechercher('mesure', termes).map(t => t.id), ['3'])
  assert.equal(rechercher('', termes).length, 4)
})
bloc('lettreDe', () => {
  assert.equal(lettreDe('Équilibre'), 'E')
  assert.equal(lettreDe('50 %'), '#')
})
bloc('libellePages', () => {
  assert.equal(libellePages([387, 384, 385, 386, 390]), 'p. 384 à 387, 390')
  assert.equal(libellePages([12]), 'p. 12')
  assert.equal(libellePages([]), '')
})
bloc('texteTerme : pas de tiret long', () => {
  assert.equal(texteTerme('A — B', 50), 'A, B')
  assert.equal(texteTerme('   ', 50), null)
  assert.equal(texteTerme(3, 50), null)
})
bloc('trouverTermes : un mot à double sens donne tous ses sens', () => {
  const avecMacro = [
    ...termes,
    T('5', 'Macro (macroéconomie)', ['Macro', 'Macroéconomie']),
    T('6', 'Macro (fenêtre horaire ICT)', ['Macro', 'Macros ICT']),
    T('7', 'Macro', ['Macros']),
  ]
  const ids = trouverTermes('macros', avecMacro).map(t => t.id)
  assert.equal(ids.length, 3)
  assert.equal(ids[0], '7')
  assert.deepEqual(trouverTermes('macroeconomie', avecMacro).map(t => t.id), ['5'])
  assert.deepEqual(trouverTermes('fvg', termes).map(t => t.id), ['1'])
  assert.deepEqual(trouverTermes('o', termes), [])
})
console.log(`${blocs} blocs ok`)
