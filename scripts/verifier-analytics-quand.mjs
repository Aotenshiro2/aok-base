// Verification HORS LIGNE (03/12/2026) du 0.4 : la section « Quand et combien »
// de /analytics (src/lib/analytics-quand-pur.ts) et son branchement.
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import './resoudre-ts.mjs'

const Q = await import('../src/lib/analytics-quand-pur.ts')
let n = 0
const bloc = (nom, f) => { f(); n++; console.log('ok ', nom) }
const lire = p => readFileSync(new URL('../' + p, import.meta.url), 'utf8')

bloc('un R lisible : signe, virgule, une decimale', () => {
  assert.equal(Q.fmtR(1.54), '+1,5')
  assert.equal(Q.fmtR(-2), '−2')
  assert.equal(Q.fmtR(0.02), '0')
  assert.equal(Q.fmtR(3), '+3')
})

bloc('part de gagnants et lignes significatives', () => {
  assert.equal(Q.partGagnants({ gain: 1, perte: 2, be: 1 }), 25)
  assert.equal(Q.partGagnants({ gain: 0, perte: 0, be: 0 }), null)
  const l = [{ h: 9, gain: 1, perte: 0, be: 0 }, { h: 10, gain: 1, perte: 1, be: 0 }]
  assert.deepEqual(Q.lignesSignificatives(l).map(x => x.h), [10])
  assert.deepEqual(Q.lignesSignificatives(l, 1).map(x => x.h), [9, 10])
})

bloc('branchement : la page reprend le brief mentor, la vue affiche la 4e section', () => {
  const page = lire('src/app/analytics/page.tsx')
  assert.match(page, /buildMentoratBrief\(userId, periode\)/)
  assert.match(page, /parHeure: brief\.trades\.parHeure/)
  const vue = lire('src/components/AnalyticsView.tsx')
  assert.match(vue, /import type \{ MentoratBrief \}/, 'type seulement : rien du serveur dans le client')
  assert.match(vue, /title="Quand et combien"/)
  assert.doesNotMatch(lire('src/lib/mentorat-brief.ts'), /prisma\.\w+\.(create|update|delete|upsert)/, 'le brief ne fait que lire')
})

bloc('periode : 30, 90 ou 365, sinon 90 ; trois boutons dans la vue', () => {
  assert.equal(Q.lirePeriode(undefined), 90)
  assert.equal(Q.lirePeriode('30'), 30)
  assert.equal(Q.lirePeriode(['365', '30']), 365)
  assert.equal(Q.lirePeriode('7'), 90)
  assert.equal(Q.lirePeriode('abc'), 90)
  assert.match(lire('src/components/AnalyticsView.tsx'), /<ChoixPeriode actuelle=\{stats\.quand\.periode\} \/>/)
})

console.log(`${n} blocs ok`)
