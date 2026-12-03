// Verification HORS LIGNE (03/12/2026) du 0.7 : le cooldown du Rituel reprend
// les trades du jour (src/lib/rituel-trades-pur.ts) et le branchement de la page.
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import './resoudre-ts.mjs'

const R = await import('../src/lib/rituel-trades-pur.ts')
let n = 0
const bloc = (nom, f) => { f(); n++; console.log('ok ', nom) }
const lire = p => readFileSync(new URL('../' + p, import.meta.url), 'utf8')

bloc('compte les trades, ceux sans note et garde les C/D avec leur phrase', () => {
  const r = R.bilanTradesNote(
    [{ id: 't1' }, { id: 't2' }, { id: 't3' }, { id: 't3' }, { pas: 'd id' }, null],
    [
      { tradeRef: 't1', grade: 'A', phrase: 'propre' },
      { tradeRef: 't2', grade: 'C-', phrase: '  entree sans setup ' },
      { tradeRef: 'autre', grade: 'D', phrase: 'hors note' },
      { tradeRef: null, grade: 'D', phrase: 'note entiere' },
    ],
  )
  assert.equal(r.total, 3)
  assert.equal(r.sansNote, 1)
  assert.deepEqual(r.cd, [{ grade: 'C−', phrase: 'entree sans setup' }])
})

bloc('note sans trades : rien a classer', () => {
  assert.deepEqual(R.bilanTradesNote(null, []), { total: 0, sansNote: 0, cd: [] })
  const d = R.bilanTradesNote([{ id: 'x' }], [{ tradeRef: 'x', grade: 'D+', phrase: null }])
  assert.deepEqual(d, { total: 1, sansNote: 0, cd: [{ grade: 'D+', phrase: '' }] })
})

bloc('branchement : page bornee au membre, lecture seule, classement sur place', () => {
  const page = lire('src/app/session/page.tsx')
  assert.match(page, /annotation\.findMany\(\{\s*where: \{ userId, noteId: \{ in:/)
  assert.doesNotMatch(page, /\.(create|update|delete|upsert)\(/)
  assert.match(page, /bilanTradesNote\(n\.trades/)
  const board = lire('src/components/RitualBoard.tsx')
  assert.match(board, /<ClasserTrades noteId=\{n\.id\}/)
  assert.match(board, /trades C ou D du jour/)
})

console.log(`${n} blocs ok`)
