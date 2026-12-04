// Verification HORS LIGNE du graphe des concepts (0.2, lot 4, 04/12/2026).
// node scripts/verifier-graphe-concepts.mjs
// La fonction pure est transpilee a la volee par TypeScript (deja installe) :
// pas de copie de la logique ici, on teste le vrai fichier.
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { createRequire } from 'node:module'

const require = createRequire(import.meta.url)
const ts = require('typescript')
let n = 0
const bloc = (nom, f) => { f(); n++; console.log('ok ', nom) }
const lire = p => readFileSync(new URL('../' + p, import.meta.url), 'utf8')

const src = lire('src/lib/graphe-concepts-pur.ts')
const js = ts.transpileModule(src, { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2020 } }).outputText
const mod = { exports: {} }
new Function('module', 'exports', js)(mod, mod.exports)
const { construireGraphe, vueGraphe, peuDeMatiere, simulerForces, rayonNoeud, epaisseurArete, voisinsDe, couleursDesCategories, SEUIL_DENSE, NEUTRE_CATEGORIE } = mod.exports

const c = (id, category, noteIds, blockCount = 0) => ({ id, name: 'concept ' + id, category, noteIds, blockCount })

bloc('co-occurrence : une paire par note partagee, comptee une fois', () => {
  const g = construireGraphe([
    c('a', 'concept', ['n1', 'n2', 'n3']),
    c('b', 'concept', ['n1', 'n2']),
    c('c', 'moment', ['n2', 'n9']),
    c('d', 'moment', ['n7']),
  ])
  const p = Object.fromEntries(g.aretes.map(a => [a.source + a.target, a.poids]))
  assert.deepEqual(p, { ab: 2, ac: 1, bc: 1 })
  assert.equal(g.aretes[0].poids, 2, 'les plus fortes en tete')
  assert.ok(g.aretes.every(a => a.source < a.target), 'paire ordonnee, jamais les deux sens')
})

bloc('une note en double dans noteIds (tag de note + tag de bloc) ne compte qu une fois', () => {
  const g = construireGraphe([c('a', null, ['n1', 'n1', 'n2'], 3), c('b', null, ['n1', 'n1'])])
  assert.equal(g.aretes.length, 1)
  assert.equal(g.aretes[0].poids, 1)
  const a = g.noeuds.find(x => x.id === 'a')
  assert.equal(a.noteCount, 2)
  assert.equal(a.usage, 5, 'usage = notes + blocs, comme la page concept')
})

bloc('tailles : croissantes avec l usage, plafonnees ; epaisseurs idem', () => {
  assert.ok(rayonNoeud(1) < rayonNoeud(4) && rayonNoeud(4) < rayonNoeud(30))
  assert.equal(rayonNoeud(10000), 34)
  assert.equal(epaisseurArete(1), 1)
  assert.ok(epaisseurArete(2) > 1 && epaisseurArete(8) > epaisseurArete(2))
  assert.equal(epaisseurArete(1e6), 7)
  const g = construireGraphe([c('a', null, ['n1'], 20), c('b', null, ['n1'])])
  assert.equal(g.noeuds[0].id, 'a', 'les plus utilises en tete')
  assert.ok(g.noeuds[0].rayon > g.noeuds[1].rayon)
})

bloc('un concept sans note (ou seulement sur des notes supprimees) n est pas un noeud', () => {
  const g = construireGraphe([c('a', null, ['n1']), c('vide', null, [], 0)])
  assert.deepEqual(g.noeuds.map(x => x.id), ['a'])
})

bloc('couleurs : une teinte par categorie, neutre sans categorie et pour a-trier, pas d ambre', () => {
  const g = construireGraphe([c('a', 'concept', ['n1']), c('b', 'concept', ['n1']), c('m', 'moment', ['n1']), c('x', null, ['n1']), c('t', 'a-trier', ['n1'])])
  const coul = Object.fromEntries(g.noeuds.map(x => [x.id, x.couleur]))
  assert.equal(coul.a, coul.b)
  assert.notEqual(coul.a, coul.m)
  assert.equal(coul.x, NEUTRE_CATEGORIE)
  assert.equal(coul.t, NEUTRE_CATEGORIE)
  const cc = couleursDesCategories(['un', 'deux', 'deux'])
  assert.equal(cc.deux, '#3b82f6', 'la plus frequente prend la premiere teinte')
  assert.ok(!Object.values(couleursDesCategories(Array.from({ length: 20 }, (_, i) => 'c' + i))).includes('#f59e0b'))
})

bloc('cas vides : moins de 3 concepts, ou aucun lien', () => {
  assert.equal(peuDeMatiere(construireGraphe([])), 'trop-peu-de-concepts')
  assert.equal(peuDeMatiere(construireGraphe([c('a', null, ['n1']), c('b', null, ['n1'])])), 'trop-peu-de-concepts')
  assert.equal(peuDeMatiere(construireGraphe([c('a', null, ['n1']), c('b', null, ['n2']), c('d', null, ['n3'])])), 'aucun-lien')
  assert.equal(peuDeMatiere(construireGraphe([c('a', null, ['n1']), c('b', null, ['n1']), c('d', null, ['n3'])])), null)
  assert.deepEqual(simulerForces([], []), {})
})

// Un graphe dense : 14 concepts tous sur une meme note (91 liens a 1), plus
// une paire qui se croise 3 fois.
const dense = construireGraphe([
  ...Array.from({ length: 14 }, (_, i) => c('k' + String(i).padStart(2, '0'), i < 7 ? 'concept' : 'moment', ['commune'])),
  c('p1', 'concept', ['x1', 'x2', 'x3']), c('p2', 'concept', ['x1', 'x2', 'x3']),
])

bloc('seuil : 1 note par defaut, liens a 1 masques au-dela de SEUIL_DENSE', () => {
  assert.equal(SEUIL_DENSE, 60)
  const toutes = dense.aretes.length
  assert.equal(toutes, 92)
  const v = vueGraphe(dense, null)
  assert.equal(v.seuil, 2)
  assert.equal(v.aretes.length, 1)
  assert.equal(v.masquees, 91)
  assert.equal(v.noeuds.length, 16, 'les noeuds restent, seuls les traits sont masques')
  const tout = vueGraphe(dense, null, true)
  assert.equal(tout.seuil, 1)
  assert.equal(tout.aretes.length, 92)
  assert.equal(tout.masquees, 0)
})

bloc('vue encore trop dense a 2 : le seuil monte d un cran a la fois', () => {
  // 13 concepts sur 3 notes communes (78 liens a 3) + 2 paires a 5 notes.
  const g = construireGraphe([
    ...Array.from({ length: 13 }, (_, i) => c('m' + String(i).padStart(2, '0'), null, ['a', 'b', 'c'])),
    c('q1', null, ['y1', 'y2', 'y3', 'y4', 'y5']), c('q2', null, ['y1', 'y2', 'y3', 'y4', 'y5']),
    c('q3', null, ['w1', 'w2', 'w3', 'w4', 'w5']), c('q4', null, ['w1', 'w2', 'w3', 'w4', 'w5']),
  ])
  const v = vueGraphe(g, null)
  assert.equal(v.seuil, 4, '78 traits a 3 notes : on passe a 4')
  assert.equal(v.aretes.length, 2)
  assert.equal(v.masquees, 78)
})

bloc('pas de masquage si aucun lien fort ne resterait', () => {
  const g = construireGraphe(Array.from({ length: 14 }, (_, i) => c('z' + i, null, ['commune'])))
  const v = vueGraphe(g, null)
  assert.equal(v.aretes.length, 91)
  assert.equal(v.seuil, 1)
})

bloc('filtre par categorie : noeuds et traits internes seulement, seuil recalcule', () => {
  const v = vueGraphe(dense, 'moment')
  assert.equal(v.noeuds.length, 7)
  assert.ok(v.noeuds.every(x => x.category === 'moment'))
  assert.equal(v.aretes.length, 21, '7 concepts sur une note = 21 paires, sous le seuil')
  assert.equal(v.seuil, 1)
  assert.equal(vueGraphe(dense, 'inconnue').noeuds.length, 0)
})

bloc('voisins du noeud survole', () => {
  const g = construireGraphe([c('a', null, ['n1']), c('b', null, ['n1']), c('d', null, ['n2']), c('e', null, ['n2'])])
  assert.deepEqual([...voisinsDe(g.aretes, 'a')], ['b'])
  assert.equal(voisinsDe(g.aretes, 'zz').size, 0)
})

bloc('placement : deterministe, fini, centre, sans chevauchement notable', () => {
  const v = vueGraphe(dense, null, true)
  const p1 = simulerForces(v.noeuds, v.aretes)
  const p2 = simulerForces(v.noeuds, v.aretes)
  assert.deepEqual(p1, p2)
  const pts = v.noeuds.map(x => ({ ...p1[x.id], r: x.rayon }))
  assert.ok(pts.every(p => Number.isFinite(p.x) && Number.isFinite(p.y)))
  const mx = pts.reduce((s, p) => s + p.x, 0) / pts.length
  assert.ok(Math.abs(mx) < 2, 'centre autour de 0')
  let pire = 0
  for (let i = 0; i < pts.length; i++) for (let j = i + 1; j < pts.length; j++) {
    const d = Math.hypot(pts[i].x - pts[j].x, pts[i].y - pts[j].y)
    pire = Math.max(pire, pts[i].r + pts[j].r - d)
  }
  assert.ok(pire < 4, 'chevauchement max ' + pire)
  // Les concepts lies se rapprochent : p1-p2 (3 notes) plus proches que la moyenne.
  const v2 = vueGraphe(dense, null)
  const q = simulerForces(v2.noeuds, v2.aretes)
  const dp = Math.hypot(q.p1.x - q.p2.x, q.p1.y - q.p2.y)
  const ds = v2.noeuds.filter(x => x.id !== 'p1').map(x => Math.hypot(q.p1.x - q[x.id].x, q.p1.y - q[x.id].y))
  assert.ok(dp <= Math.min(...ds) + 1, 'p2 est le plus proche voisin de p1')
})

bloc('performance : 150 concepts places en moins d une seconde', () => {
  const big = construireGraphe(Array.from({ length: 150 }, (_, i) => c('b' + i, null, ['n' + (i % 30), 'n' + ((i * 7) % 40)], i % 5)))
  const t = Date.now()
  simulerForces(big.noeuds, vueGraphe(big, null).aretes)
  assert.ok(Date.now() - t < 1000, (Date.now() - t) + ' ms')
})

bloc('lecture : bornee au userId de la session a chaque niveau, notes supprimees exclues', () => {
  const s = lire('src/lib/graphe-concepts-lecture.ts')
  assert.match(s, /prisma\.tag\.findMany\(\{\s*where: \{ userId \}/)
  assert.match(s, /notes: \{\s*where: \{ note: \{ userId, deletedAt: null \} \}/)
  assert.match(s, /messages: \{\s*where: \{ message: \{ note: \{ userId, deletedAt: null \} \} \}/)
  assert.doesNotMatch(s, /content: true/, 'aucun contenu lu')
})

bloc('page : meme controle d acces que /concepts, aucune ecriture', () => {
  const s = lire('src/app/concepts/graphe/page.tsx')
  assert.match(s, /await supabase\.auth\.getUser\(\)/)
  assert.match(s, /if \(!user\) redirect\('\/auth'\)/)
  assert.match(s, /lireConceptsDuGraphe\(user\.id\)/)
  for (const f of ['src/app/concepts/graphe/page.tsx', 'src/lib/graphe-concepts-lecture.ts', 'src/components/GrapheConcepts.tsx', 'src/components/GrapheConceptsFlow.tsx']) {
    assert.doesNotMatch(lire(f), /\.(create|update|upsert|delete)(Many)?\(|fetch\(/, f + ' ne doit rien ecrire')
  }
})

bloc('React Flow : charge en differe, jamais dans /concepts', () => {
  const g = lire('src/components/GrapheConcepts.tsx')
  assert.match(g, /dynamic\(\(\) => import\('\.\/GrapheConceptsFlow'\)/)
  assert.doesNotMatch(g, /from '@xyflow\/react'/)
  const e = lire('src/components/ConceptsEmergence.tsx')
  assert.match(e, /href="\/concepts\/graphe"/)
  assert.doesNotMatch(e, /xyflow|GrapheConcepts/)
  assert.doesNotMatch(lire('src/app/concepts/page.tsx'), /xyflow|Graphe/)
})

console.log(`\n${n} blocs ok`)
