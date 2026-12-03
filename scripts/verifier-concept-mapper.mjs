// Verification HORS LIGNE (03/12/2026) des retours de Brice du 30/11 sur la fiche
// d'un concept : « Mapper » au lieu de « Relier », section « Tes notes qui en
// parlent » remontee et mise en avant, ecran d'attente au clic sur une carte.
import assert from 'node:assert/strict'
import { readFileSync, existsSync } from 'node:fs'

let n = 0
const bloc = (nom, f) => { f(); n++; console.log('ok ', nom) }
const lire = p => readFileSync(new URL('../' + p, import.meta.url), 'utf8')

bloc('le bouton dit Mapper, plus Relier', () => {
  const s = lire('src/components/ConceptStudy.tsx')
  assert.match(s, /'Mapper'/)
  assert.match(s, /Mappée/)
  assert.doesNotMatch(s, /'Relier'/)
  assert.doesNotMatch(s, /<\/> Reliée/)
})

bloc('la section remonte juste apres « ce que tes notes t apportent ensemble »', () => {
  const s = lire('src/components/ConceptStudy.tsx')
  const iSyn = s.indexOf('<MesSyntheses initiales')
  const iSug = s.indexOf('<Suggestions tagId')
  const iChiffres = s.indexOf('Les chiffres ──')
  assert.ok(iSyn > 0 && iSug > iSyn && iSug < iChiffres, 'Suggestions doit suivre MesSyntheses et preceder les chiffres')
  assert.equal(s.split('<Suggestions tagId').length, 2, 'une seule Suggestions')
})

bloc('un ecran d attente existe pour /concepts/[tagId]', () => {
  const p = 'src/app/concepts/[tagId]/loading.tsx'
  assert.ok(existsSync(new URL('../' + p, import.meta.url)))
  assert.match(lire(p), /aria-busy="true"/)
})

console.log(`${n} blocs ok`)
