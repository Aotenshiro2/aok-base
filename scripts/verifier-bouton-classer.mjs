// Vérifie l'entrée « Classer mes trades » de Mes trades (choix du 04/12). node scripts/verifier-bouton-classer.mjs
import { readFileSync } from 'node:fs'
import assert from 'node:assert/strict'

let blocs = 0
const bloc = (nom, f) => { f(); blocs++; console.log('ok', nom) }

const pur = readFileSync('src/lib/bouton-classer-pur.ts', 'utf8')
const js = pur.replace(/export function/g, 'function').replace(/\(n: number \| null \| undefined\): string \| null/, '(n)')
const libelleClasser = new Function(js + '; return libelleClasser')()

bloc('rien quand il n y a rien a classer', () => {
  for (const v of [null, undefined, 0, -2, NaN, Infinity]) assert.equal(libelleClasser(v), null)
})
bloc('le nombre est dit', () => {
  assert.equal(libelleClasser(1), 'Classer mes trades · 1 sans note')
  assert.equal(libelleClasser(12), 'Classer mes trades · 12 sans note')
})
const comp = readFileSync('src/components/mes-trades/BoutonClasser.tsx', 'utf8')
bloc('le bouton mene a /trades/a-classer et lit la meme API', () => {
  assert.match(comp, /href="\/trades\/a-classer"/)
  assert.match(comp, /fetch\('\/api\/trades\/a-classer'\)/)
})
const mt = readFileSync('src/components/mes-trades/MesTrades.tsx', 'utf8')
bloc('Mes trades le montre hors fiche', () => {
  assert.match(mt, /import BoutonClasser from '\.\/BoutonClasser'/)
  assert.match(mt, /\{!tradeId && <BoutonClasser \/>\}/)
})
console.log(`${blocs} blocs verts`)
