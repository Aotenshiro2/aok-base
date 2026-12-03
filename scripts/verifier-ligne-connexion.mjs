// Verification HORS LIGNE (03/12/2026) : le trait qu'on tire entre deux notes
// change de couleur selon la cible et porte une fleche (retour de Brice du 30/11).
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import './resoudre-ts.mjs'

const C = await import('../src/components/canvas/couleurDuTrait.ts')
let n = 0
const bloc = (nom, f) => { f(); n++; console.log('ok ', nom) }
const lire = p => readFileSync(new URL('../' + p, import.meta.url), 'utf8')

bloc('couleur : bleu en recherche, vert accepte, rouge refuse', () => {
  assert.equal(C.couleurDuTrait(null), C.COULEUR_TRAIT.cherche)
  assert.equal(C.couleurDuTrait(undefined), C.COULEUR_TRAIT.cherche)
  assert.equal(C.couleurDuTrait('valid'), C.COULEUR_TRAIT.valide)
  assert.equal(C.couleurDuTrait('invalid'), C.COULEUR_TRAIT.refuse)
})

bloc('le composant porte une fleche et suit le statut', () => {
  const l = lire('src/components/canvas/LigneDeConnexion.tsx')
  assert.match(l, /markerEnd=/)
  assert.match(l, /couleurDuTrait\(connectionStatus\)/)
})

bloc('branchement : les deux canvas recoivent le composant par ASSISTANCE_CONNEXION', () => {
  const v = lire('src/components/canvas/lienValide.ts')
  assert.match(v, /connectionLineComponent: LigneDeConnexion/)
  assert.match(v, /connectionRadius: 45/)
  assert.doesNotMatch(v, /connectionLineStyle/)
  for (const f of ['src/components/NoteMapCanvas.tsx', 'src/components/StudyCanvas.tsx']) {
    const s = lire(f)
    assert.match(s, /\{\.\.\.ASSISTANCE_CONNEXION\}/)
    assert.match(s, /isValidConnection=\{connexionAutorisee\}/)
  }
})

console.log(`${n} blocs ok`)
