// Verification HORS LIGNE de la Vue concepts du canvas d'accueil (06/12/2026).
// node scripts/verifier-graphe-canvas.mjs
// Les fonctions pures sont transpilees a la volee par TypeScript (deja
// installe) : on teste les vrais fichiers. Puis des controles de structure :
// la carte reste la vue par defaut, la vue se charge a part, rien n'ecrit.
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { createRequire } from 'node:module'

const require = createRequire(import.meta.url)
const ts = require('typescript')
let n = 0
const bloc = (nom, f) => { f(); n++; console.log('ok ', nom) }
const lire = p => readFileSync(new URL('../' + p, import.meta.url), 'utf8')
const charger = (p, deps = {}) => {
  const js = ts.transpileModule(lire(p), { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2020 } }).outputText
  const mod = { exports: {} }
  new Function('module', 'exports', 'require', js)(mod, mod.exports, x => deps[x] ?? require(x))
  return mod.exports
}

const graphe = charger('src/lib/graphe-concepts-pur.ts')
const { vueDepuisRecherche, rechercheAvecVue, notesQuiRelient, messageVide } = charger('src/lib/graphe-canvas-pur.ts', { './graphe-concepts-pur': graphe })

const c = (id, noteIds, blockCount = 0) => ({ id, name: 'concept ' + id, category: null, noteIds, blockCount })
const notes = [
  { id: 'n1', title: 'Cours FVG' },
  { id: 'n2', title: '  ' },
  { id: 'n3', title: 'Seance du 4' },
  { id: 'n4', title: 'Order block' },
]

bloc('la carte reste la vue par defaut ; ?vue=concepts ouvre les concepts', () => {
  assert.equal(vueDepuisRecherche(''), 'carte')
  assert.equal(vueDepuisRecherche('?welcome=1'), 'carte')
  assert.equal(vueDepuisRecherche('?vue=autre'), 'carte')
  assert.equal(vueDepuisRecherche('?vue=concepts'), 'concepts')
  assert.equal(vueDepuisRecherche('welcome=1&vue=concepts'), 'concepts')
  assert.equal(rechercheAvecVue('?welcome=1', 'concepts'), '?welcome=1&vue=concepts')
  assert.equal(rechercheAvecVue('?welcome=1&vue=concepts', 'carte'), '?welcome=1')
  assert.equal(rechercheAvecVue('?vue=concepts', 'carte'), '', 'la carte ne laisse aucune trace')
})

bloc('notes qui relient : au moins deux concepts, les plus reliees d abord, ordre de la liste a egalite', () => {
  const concepts = [c('a', ['n1', 'n2', 'n3'], 5), c('b', ['n1', 'n3']), c('d', ['n1', 'n4']), c('e', ['n4', 'n4'])]
  const r = notesQuiRelient(concepts, notes)
  assert.deepEqual(r.lignes.map(l => l.id), ['n1', 'n3', 'n4'])
  assert.equal(r.total, 3)
  assert.deepEqual(r.lignes[0].concepts.map(x => x.id), ['a', 'b', 'd'], 'concept le plus utilise en tete')
  assert.ok(!r.lignes.some(l => l.id === 'n2'), 'une note a un seul concept ne relie rien')
  assert.equal(r.lignes.find(l => l.id === 'n4').concepts.length, 2, 'un noteId en double ne compte qu une fois')
})

bloc('un concept choisi : toutes ses notes, titre vide remplace, limite et total', () => {
  const concepts = [c('a', ['n1', 'n2', 'n3']), c('b', ['n1'])]
  const r = notesQuiRelient(concepts, notes, 'a')
  assert.deepEqual(r.lignes.map(l => l.id), ['n1', 'n2', 'n3'])
  assert.equal(r.lignes[1].titre, 'Note sans titre')
  const coupe = notesQuiRelient(concepts, notes, 'a', 2)
  assert.equal(coupe.total, 3)
  assert.equal(coupe.lignes.length, 2)
})

bloc('une note absente de la liste (supprimee, autre membre) n apparait jamais', () => {
  const r = notesQuiRelient([c('a', ['nX', 'n1']), c('b', ['nX', 'n1'])], [{ id: 'n1', title: 'ok' }])
  assert.deepEqual(r.lignes.map(l => l.id), ['n1'])
})

bloc('peu de concepts : un message utile, jamais vide, qui dit quoi faire', () => {
  for (const [m, k] of [['trop-peu-de-concepts', 0], ['trop-peu-de-concepts', 1], ['trop-peu-de-concepts', 2], ['aucun-lien', 5]]) {
    const v = messageVide(m, k)
    assert.ok(v.titre.length > 5 && v.texte.length > 40, `${m} ${k}`)
    assert.ok(!v.texte.includes('—'), 'jamais de tiret cadratin')
  }
  assert.match(messageVide('trop-peu-de-concepts', 1).texte, /1 concept sur/)
  assert.match(messageVide('trop-peu-de-concepts', 2).texte, /2 concepts/)
  assert.match(messageVide('aucun-lien', 5).texte, /5 concepts/)
  // Le seuil de messageVide suit celui de peuDeMatiere (3 concepts)
  assert.equal(graphe.peuDeMatiere(graphe.construireGraphe([c('a', ['n1']), c('b', ['n1'])])), 'trop-peu-de-concepts')
})

bloc('structure : carte par defaut, vue chargee a part, bascule branchee', () => {
  const carte = lire('src/components/NoteMapCanvas.tsx')
  assert.match(carte, /useState<VueAccueil>\('carte'\)/, 'la carte est l etat initial')
  assert.match(carte, /dynamic\(\(\) => import\('\.\/canvas\/VueConcepts'\)/, 'VueConcepts en next/dynamic')
  assert.ok(!/from '\.\/canvas\/VueConcepts'/.test(carte), 'jamais importee en dur')
  assert.match(carte, /<BasculeVue /)
  assert.match(carte, /vueAccueil === 'concepts' &&/, 'la vue ne se monte que si on la demande')
  const accueil = lire('src/app/page.tsx')
  assert.ok(!/graphe/i.test(accueil), 'l accueil ne lit rien de plus au chargement')
  assert.match(lire('src/components/NoteMapCanvasDiffere.tsx'), /dynamic\(\(\) => import\('\.\/NoteMapCanvas'\)/)
})

bloc('lecture seule : la route ne fait qu un GET borne au membre, aucune ecriture', () => {
  const route = lire('src/app/api/concepts/graphe/route.ts')
  assert.match(route, /export async function GET/)
  assert.ok(!/export async function (POST|PUT|PATCH|DELETE)/.test(route))
  assert.ok(!/\.(create|update|upsert|delete|createMany|updateMany|deleteMany)\(/.test(route))
  assert.match(route, /getUserId\(req\)/)
  assert.match(route, /status: 401/)
  const vue = lire('src/components/canvas/VueConcepts.tsx')
  assert.ok(!/method:\s*'(POST|PUT|PATCH|DELETE)'/.test(vue), 'la vue n envoie rien')
  assert.match(vue, /import\('\.\.\/GrapheConceptsFlow'\)/, 'le dessin est celui de /concepts/graphe')
})

console.log(`\n${n} blocs ok`)
