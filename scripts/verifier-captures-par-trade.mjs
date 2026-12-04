// Verification HORS LIGNE (03/12/2026) : la capture de chaque trade lu sur une
// image (Carnet 1.13.5, captureRef), src/lib/captures-par-trade-pur.ts, et le
// branchement des routes a-classer et synthese.
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import './resoudre-ts.mjs'

const C = await import('../src/lib/captures-par-trade-pur.ts')
let n = 0
const bloc = (nom, f) => { f(); n++; console.log('ok ', nom) }
const lire = p => readFileSync(new URL('../' + p, import.meta.url), 'utf8')

bloc('les liens viennent des seuls trades qui portent un captureRef', () => {
  const liens = C.liensCaptureRef([
    { id: 'n1', trades: [{ id: 'a', captureRef: 'img1' }, { id: 'b', captureRef: 'img1' }, { id: 'c' }, null, 'x'] },
    { id: 'n2', trades: null },
  ])
  assert.deepEqual(liens, [
    { noteId: 'n1', captureRef: 'img1', tradeId: 'a' },
    { noteId: 'n1', captureRef: 'img1', tradeId: 'b' },
  ])
})

bloc('trois trades sur une image : chacun retrouve la capture, sans doublon', () => {
  const liens = C.liensCaptureRef([{ id: 'n1', trades: [{ id: 'a', captureRef: 'img1' }, { id: 'b', captureRef: 'img1' }, { id: 'c', captureRef: 'img1' }] }])
  const sortie = C.capturesAvecCaptureRef(
    [{ messageId: 'M1', tradeRef: 'a', contenu: 'https://x/1.jpg' }],
    liens,
    [
      { id: 'M1', noteId: 'n1', extensionMessageId: 'img1', content: 'https://x/1.jpg' },
      { id: 'M9', noteId: 'n2', extensionMessageId: 'img1', content: 'https://x/autre.jpg' },
    ],
  )
  assert.deepEqual(sortie.map(c => [c.messageId, c.tradeRef]), [['M1', 'a'], ['M1', 'b'], ['M1', 'c']])
})

bloc('les routes a-classer et synthese passent par captureRef', () => {
  // Lectures sorties des routes le 04/12/2026 (partagees avec les pages /trades/a-classer et /journal).
  for (const p of ['src/lib/trades-a-classer-lecture.ts', 'src/lib/synthese-trades-lecture.ts']) {
    const s = lire(p)
    assert.match(s, /liensCaptureRef/)
    assert.match(s, /capturesAvecCaptureRef/)
    assert.match(s, /extensionMessageId/)
  }
})

console.log(n + ' blocs verifies')
