// Verification HORS LIGNE (11/12/2026) du 0.3 : les relectures orphelines
// sortent de la file (src/lib/relire-orphelins-pur.ts) et son branchement.
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import './resoudre-ts.mjs'

const R = await import('../src/lib/relire-orphelins-pur.ts')
let n = 0
const bloc = (nom, f) => { f(); n++; console.log('ok ', nom) }
const lire = p => readFileSync(new URL('../' + p, import.meta.url), 'utf8')

bloc('note vivante : presente et non retiree', () => {
  assert.equal(R.noteVivante({ deletedAt: null }), true)
  assert.equal(R.noteVivante({}), true)
  assert.equal(R.noteVivante({ deletedAt: '2026-12-01' }), false)
  assert.equal(R.noteVivante(null), false)
})

bloc('jugements : celui d un trade disparu sort, les autres restent', () => {
  const v = [{ id: 1, tradeRef: 't1' }, { id: 2, tradeRef: 't2' }, { id: 3, tradeRef: null }, { id: 4 }]
  assert.deepEqual(R.verdictsVivants(v, [{ id: 't1' }]).map(x => x.id), [1, 3, 4])
  assert.deepEqual(R.verdictsVivants(v, null).map(x => x.id), [3, 4])
  assert.deepEqual(R.idsDesTrades([{ id: 'a' }, null, { id: 3 }, 'x']), ['a'])
})

bloc('branchement : /review, API ?due et brief du mentor', () => {
  const page = lire('src/app/review/page.tsx')
  assert.match(page, /noteVivante\(c\.note\)/)
  assert.match(page, /verdictsVivants\(/)
  assert.match(page, /deletedAt: true/)
  assert.match(lire('src/app/api/annotations/route.ts'), /FILTRE_NOTE_VIVANTE/)
  assert.match(lire('src/lib/mentorat-brief.ts'), /FILTRE_NOTE_VIVANTE/)
})

console.log(`\n${n} blocs ok`)
