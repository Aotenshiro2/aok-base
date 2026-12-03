// Verification HORS LIGNE (03/12/2026) du double-clic en panneau : la note
// s'ouvre a droite de la carte, Echap referme (src/lib/panneau-note-pur.ts),
// et le branchement de la carte et de la page note.
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import './resoudre-ts.mjs'

const P = await import('../src/lib/panneau-note-pur.ts')
let n = 0
const bloc = (nom, f) => { f(); n++; console.log('ok ', nom) }
const lire = p => readFileSync(new URL('../' + p, import.meta.url), 'utf8')

bloc('les adresses du panneau et du plein ecran', () => {
  assert.equal(P.urlPanneau('abc'), '/notes/abc?panneau=1')
  assert.equal(P.urlPleinEcran('a/b'), '/notes/a%2Fb')
})

bloc('Echap ferme, sauf quand on ecrit ou qu un autre geste l a pris', () => {
  const e = (key, cible = null, defaultPrevented = false) => P.echapFerme({ key, defaultPrevented, cible })
  assert.equal(e('Escape'), true)
  assert.equal(e('Escape', { tag: 'DIV', editable: false }), true)
  assert.equal(e('Enter'), false)
  assert.equal(e('Escape', { tag: 'TEXTAREA', editable: false }), false)
  assert.equal(e('Escape', { tag: 'INPUT', editable: false }), false)
  assert.equal(e('Escape', { tag: 'DIV', editable: true }), false)
  assert.equal(e('Escape', null, true), false)
})

bloc('le message de fermeture ne vaut que de la meme origine', () => {
  const o = 'https://journal.aoknowledge.com'
  assert.equal(P.demandeFermeture(o, o, { type: P.MESSAGE_FERMER }), true)
  assert.equal(P.demandeFermeture('https://ailleurs.example', o, { type: P.MESSAGE_FERMER }), false)
  assert.equal(P.demandeFermeture(o, o, { type: 'autre' }), false)
  assert.equal(P.demandeFermeture(o, o, null), false)
})

bloc('la carte ouvre le panneau au double-clic, la page note renvoie Echap', () => {
  const carte = lire('src/components/NoteMapCanvas.tsx')
  assert.match(carte, /setPanneau\(\{ id: node\.id/)
  assert.doesNotMatch(carte, /router\.push\(`\/notes\/\$\{node\.id\}`\)\n  \}, \[router\]\)/)
  assert.match(carte, /<PanneauNote noteId=\{panneau\.id\}/)
  assert.match(lire('src/app/notes/[noteId]/page.tsx'), /<EchapVersLaCarte \/>/)
  assert.match(lire('src/components/EchapVersLaCarte.tsx'), /window\.parent === window/)
})

console.log(`${n} blocs ok`)
