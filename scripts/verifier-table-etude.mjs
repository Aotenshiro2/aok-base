// Tests de la table d'étude du 0.2 (30/11/2026) :
// - rappels-pur.ts (brique A, « Ça te rappelle peut-être… ») : concepts d'une
//   note = tags hors catégories non-concept + Note.concepts, comparés après
//   normalisation ; au moins un concept en commun ; notes posées exclues ;
//   3 au plus, plus de concepts communs puis plus récente ; extrait court ;
// - le câblage : la route ne lit que les notes du membre, le tiroir se cache
//   sans proposition, rien n'est posé sans clic.
// Aucune base, aucun réseau, aucun appel au modèle.
// node scripts/verifier-table-etude.mjs
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import './resoudre-ts.mjs'

const R = await import('../src/lib/concepts/rappels-pur.ts')

let n = 0
const bloc = (nom, f) => { f(); n++; console.log(`ok  ${nom}`) }
const lire = (chemin) => readFileSync(new URL(`../${chemin}`, import.meta.url), 'utf8')

bloc('concepts d une note : tags et capture réunis, catégories hors concept écartées', () => {
  const c = R.conceptsDeNote(
    [{ name: 'FVG', category: 'concept' }, { name: 'London', category: 'moment' }, { name: 'Mss', category: null }, { name: 'NQ', category: 'instrument' }],
    ['fvg', 'Order Block', 'x'],
  )
  assert.deepEqual([...c.keys()], ['fvg', 'mss', 'order block'])
  assert.equal(c.get('fvg'), 'FVG') // le mot de l élève passe avant celui de la capture
})

const note = (id, jour, tags, concepts = []) => ({
  id, titre: `Note ${id}`, horodatage: Date.UTC(2026, 10, jour), concepts: R.conceptsDeNote(tags.map(name => ({ name })), concepts),
})

bloc('rappels : au moins un concept partagé, ancre et notes posées exclues', () => {
  const ancre = note('a', 25, ['fvg', 'amd'])
  const notes = [ancre, note('b', 4, ['fvg']), note('c', 10, ['ote']), note('d', 12, [], ['AMD']), note('e', 20, ['fvg'])]
  const r = R.suggererRappels(ancre, notes, new Set(['e']))
  assert.deepEqual(r.map(x => x.id), ['d', 'b'])
  assert.equal(r[0].concept, 'amd')
  assert.equal(r[1].concept, 'fvg')
})

bloc('rappels : plus de concepts communs d abord, puis la plus récente, 3 au plus', () => {
  const ancre = note('a', 25, ['fvg', 'amd', 'mss'])
  const notes = [note('b', 1, ['fvg', 'amd']), note('c', 20, ['fvg']), note('d', 22, ['mss']), note('e', 23, ['amd']), note('f', 2, ['fvg', 'amd', 'mss'])]
  const r = R.suggererRappels(ancre, notes, new Set())
  assert.equal(r.length, R.MAX_RAPPELS)
  assert.deepEqual(r.map(x => x.id), ['f', 'b', 'e'])
  assert.equal(r[0].communs, 3)
})

bloc('rappels : aucune proposition sans concept sur la note ouverte', () => {
  const ancre = note('a', 25, [])
  assert.deepEqual(R.suggererRappels(ancre, [note('b', 1, ['fvg'])], new Set()), [])
})

bloc('extrait court : espaces resserrés, coupé au mot', () => {
  assert.equal(R.extraitCourt('  un   texte\ncourt '), 'un texte court')
  const long = 'mot '.repeat(60)
  const e = R.extraitCourt(long, 30)
  assert.ok(e.endsWith('…') && e.length <= 31 && !e.includes('  '))
  assert.equal(R.extraitCourt(null), '')
})

bloc('câblage : la route ne lit que les notes du membre, le tiroir se cache vide', () => {
  const route = lire('src/app/api/canvas/[id]/rappels/route.ts')
  assert.ok(route.includes('where: { id, userId: user.id }'))
  assert.ok(route.includes('where: { userId: user.id, deletedAt: null }'))
  assert.ok(route.includes("userId: user.id }"))
  const tiroir = lire('src/components/canvas/RappelsTiroir.tsx')
  assert.ok(tiroir.includes('visibles.length === 0) return null'))
  assert.ok(tiroir.includes('Poser à côté'))
})

// ── Brique B : le lien qui dit ce qu'il est ──────────────────────────────────
const S = await import('../src/components/canvas/sensDuLien.ts')

bloc('sens du lien : la liste unique, dans l ordre voulu', () => {
  assert.deepEqual([...S.SENS_DU_LIEN], ["m'explique", "je l'ai appliqué", "je ne l'ai pas appliqué", 'me contredit'])
  assert.ok(S.estSensPropose('me contredit'))
  assert.ok(!S.estSensPropose('cause'))
  assert.ok(!S.estSensPropose(null))
})

bloc('autre : texte libre court, vide = sans libellé', () => {
  assert.equal(S.libelleAutre('   '), null)
  assert.equal(S.libelleAutre(null), null)
  assert.equal(S.libelleAutre('  même   setup  '), 'même setup')
  assert.equal(S.libelleAutre('x'.repeat(80)).length, S.LONGUEUR_MAX_AUTRE)
})

bloc('choix à la création : jamais sur un lien vers un concept', () => {
  assert.ok(S.demanderSensALaCreation('noteMap', 'noteMap'))
  assert.ok(S.demanderSensALaCreation('noteMap', 'group'))
  assert.ok(!S.demanderSensALaCreation('concept', 'noteMap'))
  assert.ok(!S.demanderSensALaCreation('noteMap', 'concept'))
})

bloc('habillage : libellé absent = rien affiché', () => {
  assert.equal(S.habillageLibelle(null).label, undefined)
  assert.equal(S.habillageLibelle('me contredit').label, 'me contredit')
})

bloc('câblage : le canvas d accueil ouvre le choix au tracé et au clic, enregistre dans label', () => {
  const c = lire('src/components/NoteMapCanvas.tsx')
  assert.ok(c.includes('onEdgeClick={onEdgeClick}'))
  assert.ok(c.includes('demanderSensALaCreation(srcNode.type, tgtNode.type)'))
  assert.ok(c.includes('body: JSON.stringify({ label })'))
  assert.ok(!c.includes('window.prompt('), 'le prompt du double-clic est remplacé par le choix rapide')
  const choix = lire('src/components/canvas/SensDuLienChoix.tsx')
  assert.ok(choix.includes("e.key === 'Escape'"), 'ignorer le choix = lien sans libellé')
  assert.ok(!/[—]/.test(choix + lire('src/components/canvas/sensDuLien.ts') + lire('src/components/canvas/RappelsTiroir.tsx')), 'pas de tiret long')
})

// --- Cours d'une note (champ `cours` du Carnet >= 1.12.0) ---
const C = await import('../src/lib/cours-pur.ts')

bloc('cours : champ absent ou incomplet = null (corps identique à avant)', () => {
  assert.equal(C.nettoyerCours(undefined), null)
  assert.equal(C.nettoyerCours({ plateforme: 'youtube', url: 'https://youtube.com/watch?v=x' }), null)
  assert.equal(C.nettoyerCours({ plateforme: 'youtube', lecon: 'x', url: 'javascript:alert(1)' }), null)
  assert.equal(C.nettoyerCours(['x']), null)
})

bloc('cours : bornes, plateforme inconnue en autre, uuid et position contrôlés', () => {
  const c = C.nettoyerCours({ plateforme: 'udemy', formation: '  ICT  2022 ', lecon: 'Les macros', url: 'https://x.com/l', leconId: 'pas-un-uuid', positionSec: 92.7 })
  assert.deepEqual(c, { plateforme: 'autre', formation: 'ICT 2022', lecon: 'Les macros', url: 'https://x.com/l', positionSec: 92 })
  const a = C.nettoyerCours({ plateforme: 'academie', lecon: 'L', url: 'https://aoknowledge.com/academie/m/l', leconId: 'A1B2C3D4-0000-4000-8000-000000000000' })
  assert.equal(a.leconId, 'a1b2c3d4-0000-4000-8000-000000000000')
  assert.equal(C.libelleCours(c), 'ICT 2022 · Les macros')
  assert.equal(C.libelleCours(a), 'L')
})

bloc('cours : slugs d une leçon de l Académie, rien ailleurs', () => {
  assert.deepEqual(C.slugsAcademie('https://aoknowledge.com/academie/les-macros/exo-4?x=1'), { module: 'les-macros', lecon: 'exo-4' })
  assert.deepEqual(C.slugsAcademie('https://www.aoknowledge.com/academie/m1/l1/'), { module: 'm1', lecon: 'l1' })
  assert.equal(C.slugsAcademie('https://aoknowledge.com/academie/m1'), null)
  assert.equal(C.slugsAcademie('https://evil.com/academie/m1/l1'), null)
  assert.equal(C.slugsAcademie('https://aoknowledge.com.evil.com/academie/m1/l1'), null)
  assert.equal(C.slugsAcademie('pas une url'), null)
})

bloc('cours : posé à la première capture seulement, rapproché par les slugs', () => {
  const route = lire('src/app/api/notes/route.ts')
  assert.match(route, /cleanCours && existing\.cours == null/)
  const serveur = lire('src/lib/cours-serveur.ts')
  assert.match(serveur, /m\.slug = \$\{slugs\.module\} and l\.slug = \$\{slugs\.lecon\}/)
  assert.doesNotMatch(serveur, /queryRawUnsafe/)
})

console.log(`\n${n} blocs verts`)
