// Verification HORS LIGNE (03/12/2026) de « Ou tu butes » cliquable et jugeable :
// separerPertinentes et dominanteDesLignes (src/lib/concepts/friction-pur.ts), et le branchement.
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import './resoudre-ts.mjs'

const F = await import('../src/lib/concepts/friction-pur.ts')
let n = 0
const bloc = (nom, f) => { f(); n++; console.log('ok ', nom) }
const lire = p => readFileSync(new URL('../' + p, import.meta.url), 'utf8')

bloc('les frictions ecartees passent sous la liste, ordre garde', () => {
  const l = [{ id: 'a' }, { id: 'b' }, { id: 'c' }]
  const r = F.separerPertinentes(l, ['b', 'zz'])
  assert.deepEqual(r.pertinentes.map(x => x.id), ['a', 'c'])
  assert.deepEqual(r.ecartees.map(x => x.id), ['b'])
})

bloc('la cause dominante se recalcule sans les ecartees', () => {
  const l = [{ id: '1', cause: 'emotionnel' }, { id: '2', cause: 'emotionnel' }, { id: '3', cause: 'technique' }]
  assert.equal(F.dominanteDesLignes(l), 'emotionnel')
  assert.equal(F.dominanteDesLignes(F.separerPertinentes(l, ['2']).pertinentes), null, 'une seule fois : on ne tranche pas')
  assert.equal(F.dominanteDesLignes([]), null)
})

bloc('branchement : la carte ouvre la seance, le choix reste dans le navigateur', () => {
  const c = lire('src/components/OuTuButes.tsx')
  assert.match(c, /href=\{`\/notes\/\$\{l\.seanceId\}`\}/)
  assert.match(c, /journal:frictions-ecartees:/)
  assert.doesNotMatch(c, /fetch\(/, 'aucune ecriture en base')
  assert.match(lire('src/components/ConceptStudy.tsx'), /<OuTuButes conceptId=\{tag\.id\} lignes=\{friction\.lignes\} \/>/)
})

console.log(`${n} blocs ok`)
