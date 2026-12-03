// Verification HORS LIGNE (03/12/2026) de la liste du soir du rituel : les
// trades du jour sans note, Carnet et broker (src/lib/liste-du-soir-pur.ts),
// et le branchement de la route, du composant et du rituel.
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import './resoudre-ts.mjs'

const L = await import('../src/lib/liste-du-soir-pur.ts')
let n = 0
const bloc = (nom, f) => { f(); n++; console.log('ok ', nom) }
const lire = p => readFileSync(new URL('../' + p, import.meta.url), 'utf8')

const H = 3_600_000
const J0 = new Date(2026, 11, 3).getTime()
const trade = (id, instant, extra = {}) => ({
  noteId: 'n1', noteTitle: 'NY open', ordre: 1, tradeId: id, instant, sens: 'achat', instrument: 'NQ',
  entree: null, stop: null, tp: null, outcome: null, captures: [], ...extra,
})
const position = (positionId, heures, extra = {}) => ({
  positionId, symbole: 'NQ', direction: 'long', entreLe: new Date(J0 + heures * H).toISOString(), pnl: 100, devise: 'USD', segmentRef: null, ...extra,
})

bloc('le jour local va de minuit a minuit', () => {
  const { depuis, jusqu } = L.jourLocal(J0 + 15 * H)
  assert.equal(depuis, J0)
  assert.equal(jusqu, new Date(2026, 11, 4).getTime())
  assert.deepEqual([...L.LETTRES_DU_SOIR], ['A', 'B', 'C'])
})

bloc('Carnet et broker sur une liste, dans l ordre de la seance, sans les deja notes ni les autres jours', () => {
  const r = L.listeDuSoir({
    carnet: [trade('t1', J0 + 16 * H, { captures: ['https://x/1.png'] }), trade('t2', J0 + 10 * H), trade('hier', J0 - 2 * H), trade('note', J0 + 11 * H)],
    positions: [position('p1', 9), position('p2', 12, { pnl: -50 }), position('p3', 30)],
    dejaClasses: ['note', 'position:p2'],
    depuis: J0, jusqu: J0 + 24 * H,
  })
  assert.deepEqual(r.map(l => l.cle), ['broker-p1', 'carnet-t2', 'carnet-t1'])
  assert.equal(r[0].tradeRef, 'position:p1')
  assert.equal(r[0].noteId, null)
  assert.equal(r[0].pnl, 100)
  assert.equal(r[1].noteId, 'n1')
  assert.equal(r[1].pnl, null)
  assert.equal(r[2].capture, 'https://x/1.png')
})

bloc('une position liee au Carnet ne sort pas deux fois, elle prete son resultat', () => {
  const r = L.listeDuSoir({
    carnet: [trade('t1', J0 + 15 * H)],
    positions: [position('p1', 15, { segmentRef: 't1', pnl: 120 }), position('p2', 15, { segmentRef: 't1', pnl: 30 })],
    dejaClasses: [], depuis: J0, jusqu: J0 + 24 * H,
  })
  assert.equal(r.length, 1)
  assert.equal(r[0].origine, 'carnet')
  assert.equal(r[0].pnl, 150, 'les copies sur deux comptes s additionnent')
  assert.equal(r[0].devise, 'USD')
})

bloc('route, composant et rituel branches, sans toucher les fichiers de la branche captures par trade', () => {
  const route = lire('src/app/api/trades/du-soir/route.ts')
  assert.match(route, /getUserId\(req\)/)
  assert.match(route, /listeDuSoir\(/)
  assert.match(route, /1\.5 \* JOUR_MS/)
  assert.match(route, /capturesAvecCaptureRef\(/, 'memes captures que Classer mes trades (Carnet 1.13.5)')
  const comp = lire('src/components/ListeDuSoir.tsx')
  assert.match(comp, /\/api\/trades\/du-soir\?depuis=/)
  assert.match(comp, /\/api\/annotations/)
  const board = lire('src/components/RitualBoard.tsx')
  assert.match(board, /<ListeDuSoir jour=\{r\.createdAt\} \/>/)
})

console.log(`${n} blocs ok`)
