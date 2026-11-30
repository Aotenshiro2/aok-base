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

// ── Brique C : « ton 1 + 1 = 3 » (synthese-pur.ts) ────────────────────────
const Y = await import("../src/lib/concepts/synthese-pur.ts")

bloc('1+1=3 : phrase obligatoire, 10 caractères au moins, nettoyée et bornée', () => {
  assert.equal(Y.nettoyerSynthese('  court  '), null)
  assert.equal(Y.nettoyerSynthese(''), null)
  assert.equal(Y.nettoyerSynthese(42), null)
  assert.equal(Y.nettoyerSynthese('Quand   le FVG\r\n\n\n\ntient,  je  rentre'), 'Quand le FVG\n\ntient, je rentre')
  assert.equal(Y.nettoyerSynthese('x'.repeat(900)).length, Y.LONGUEUR_MAX_SYNTHESE)
  assert.equal(Y.nettoyerSynthese('0123456789'), '0123456789')
})

bloc('1+1=3 : concepts proposés, communs d abord, puis la première note, puis la seconde', () => {
  const a = R.conceptsDeNote([{ name: 'OTE' }, { name: 'FVG' }, { name: 'London', category: 'moment' }], ['amd'])
  const b = R.conceptsDeNote([{ name: 'fvg' }, { name: 'Killzone' }], ['AMD'])
  const tags = new Map([['fvg', { id: 't-fvg', name: 'FVG' }], ['killzone', { id: 't-kz', name: 'Killzone' }]])
  const p = Y.conceptsProposes(a, b, tags)
  assert.deepEqual(p.map(c => c.cle), ['fvg', 'amd', 'ote', 'killzone'])
  assert.deepEqual(p.filter(c => c.commun).map(c => c.cle), ['fvg', 'amd'])
  assert.equal(p[0].tagId, 't-fvg')
  assert.equal(p[1].tagId, null) // concept de la capture sans tag : créé à l enregistrement
  assert.equal(p[1].nom, 'amd')
  assert.deepEqual(Y.conceptsProposes(new Map(), new Map(), tags), [])
})

bloc('1+1=3 : l ordre de l élève, monter et descendre, places à écrire', () => {
  const items = [{ id: 'c', orderInParent: 2 }, { id: 'x', orderInParent: null }, { id: 'a', orderInParent: 0 }, { id: 'b', orderInParent: 1 }]
  const tri = Y.trierSyntheses(items).map(i => i.id)
  assert.deepEqual(tri, ['a', 'b', 'c', 'x'])
  assert.deepEqual(Y.deplacer(tri, 'c', -1), ['a', 'c', 'b', 'x'])
  assert.deepEqual(Y.deplacer(tri, 'a', -1), tri) // déjà en tête
  assert.deepEqual(Y.deplacer(tri, 'x', 1), tri)  // déjà en bas
  assert.deepEqual(Y.deplacer(tri, 'inconnu', 1), tri)
  assert.deepEqual(Y.ordresAEcrire(items, ['a', 'c', 'b', 'x']), [{ id: 'c', orderInParent: 1 }, { id: 'b', orderInParent: 2 }, { id: 'x', orderInParent: 3 }])
  assert.equal(Y.placeSuivante(items), 3)
  assert.equal(Y.placeSuivante([]), 0)
  const p = Y.positionSynthese({ x: 0, y: 100 }, { x: 400, y: 0 })
  assert.deepEqual(p, { x: 200, y: 100 + 152 + 60 })
})

bloc('1+1=3 : câblage sans IA, borné au membre, sans groupe vivant ni confirm()', () => {
  const route = lire('src/app/api/canvas/[id]/synthese/route.ts')
  const parNoeud = lire('src/app/api/syntheses/[nodeId]/route.ts')
  const serveur = lire('src/lib/concepts/synthese-serveur.ts')
  for (const src of [route, parNoeud, serveur]) assert.doesNotMatch(src, /anthropic|openai|genererAvec|claude/i)
  assert.match(route, /where: \{ id, userId: user\.id \}/)
  assert.match(serveur, /kind: KIND_SYNTHESE, canvas: \{ userId \}/)
  // Le groupe vivant ne regarde que le PARENT, le nœud-concept que kind 'concept'
  const noeuds = lire('src/app/api/canvas/[id]/nodes/[nodeId]/route.ts')
  assert.match(noeuds, /target\??\.kind === 'concept'/)
  const liens = lire('src/app/api/canvas/[id]/edges/route.ts')
  assert.match(liens, /a\?\.kind === 'concept'/)
  for (const f of ['src/components/canvas/SyntheseEditeur.tsx', 'src/components/MesSyntheses.tsx']) {
    assert.doesNotMatch(lire(f), /confirm\(/)
  }
  assert.match(lire('src/components/NoteMapCanvas.tsx'), /synthese: SyntheseNode/)
})

bloc('canvas : nœuds et liens bornés au canvas du membre, jamais visés par leur seul id', () => {
  const noeud = lire('src/app/api/canvas/[id]/nodes/[nodeId]/route.ts')
  // PATCH et DELETE vérifient que le nœud est dans CE canvas avant d'y toucher
  assert.equal((noeud.match(/where: \{ id: nodeId, canvasId: id \}/g) ?? []).length, 2)
  assert.match(noeud, /where: \{ id: body\.parentId, canvasId: id \}/)
  assert.match(noeud, /where: \{ id: groupId, canvasId: id \}/)
  assert.match(noeud, /where: \{ parentId: nodeId, canvasId: id \}/)
  const pose = lire('src/app/api/canvas/[id]/nodes/route.ts')
  assert.match(pose, /prisma\.note\.findFirst\(\{ where: \{ id: body\.noteId, userId: user\.id \}/)
  assert.match(pose, /note: \{ userId: user\.id \}/)
  assert.match(pose, /where: \{ id: body\.parentId, canvasId: id \}/)
  const liens = lire('src/app/api/canvas/[id]/edges/route.ts')
  assert.match(liens, /id: \{ in: \[body\.fromId, body\.toId\] \}, canvasId: id/)
  const lien = lire('src/app/api/canvas/[id]/edges/[edgeId]/route.ts')
  assert.equal((lien.match(/where: \{ id: edgeId, canvasId: id \}/g) ?? []).length, 2)
})

bloc('cours : les deux portes de l Académie, repli serveur, badge sur la carte, menu du compte', () => {
  assert.deepEqual(C.slugsAcademie('https://academie.melaniechart.com/academie/m1/l1'), { module: 'm1', lecon: 'l1' })
  assert.equal(C.slugsAcademie('https://melaniechart.com.evil.com/academie/m1/l1'), null)
  const notes = lire('src/app/api/notes/route.ts')
  assert.match(notes, /\?\? \(await coursDepuisSource\(sourceUrl\)\)/)
  assert.match(lire('src/lib/cours-serveur.ts'), /export async function coursDepuisSource/)
  const carte = lire('src/components/NoteMapCanvas.tsx')
  assert.match(carte, /function coursDeNote/)
  assert.match(carte, /<BadgeCours \/>/)
  assert.match(lire('src/app/page.tsx'), /cours: true/)
  // Guide, Versions et Aide et idées : dans le menu du compte, plus en bas à droite
  const menu = lire('src/components/UserMenu.tsx')
  for (const m of ["aller('/guide')", "aller('/versions')", 'ouvrirAide()']) assert.ok(menu.includes(m), m)
  for (const f of ['src/components/NoteMapCanvas.tsx', 'src/components/CanvasShell.tsx']) {
    const src = lire(f)
    assert.match(src, /<SupportBubble variant="cache" \/>/)
    assert.doesNotMatch(src, /href: '\/guide', label/)
  }
})

bloc('base des cours, étape 1 : Mes cours, porte du membre, précédente et suivante', () => {
  assert.equal(C.porteDuMembre([]), 'https://aoknowledge.com')
  assert.equal(C.porteDuMembre(['https://youtube.com/watch?v=1', 'https://academie.melaniechart.com/academie/m1/l1', 'https://aoknowledge.com/academie/m1/l2']), 'https://academie.melaniechart.com')
  assert.equal(C.porteDuMembre(['https://melaniechart.com.evil.com/academie/m1/l1']), 'https://aoknowledge.com')
  assert.equal(C.urlLecon('https://aoknowledge.com', 'm1', 'l1'), 'https://aoknowledge.com/academie/m1/l1')
  const L = [{ id: 'a' }, { id: 'b' }, { id: 'c' }]
  assert.deepEqual(C.voisines(L, 'a'), { precedente: null, suivante: { id: 'b' }, rang: 1, total: 3 })
  assert.deepEqual(C.voisines(L, 'c'), { precedente: { id: 'b' }, suivante: null, rang: 3, total: 3 })
  assert.equal(C.voisines(L, 'z'), null)
  const cat = lire('src/lib/cours-catalogue.ts')
  assert.match(cat, /l\.statut = 'publie'/)
  assert.match(cat, /m\.statut = 'publie'/)
  assert.doesNotMatch(cat, /\b(insert|update|delete)\s+(into|public|from)/i)
  assert.match(lire('src/app/api/cours/voisines/route.ts'), /getUserId/)
  assert.match(lire('src/components/NoteMapCanvas.tsx'), /<CoursVoisines leconId=\{cours\.leconId\} \/>/)
  for (const f of ['src/components/NoteMapCanvas.tsx', 'src/components/CanvasShell.tsx']) assert.match(lire(f), /href: '\/cours'/)
})

bloc('base des cours, étapes 2 et 3 : liens concept vers leçon validés par l équipe, montrés après ses notes', () => {
  const liens = lire('src/lib/cours-liens.ts')
  // Un membre ne voit que les liens validés, de leçons et formations publiées
  assert.match(liens, /cl\."statut" = 'valide'/)
  assert.match(liens, /l\.statut = 'publie'/)
  // L'écran et la route de validation sont réservés à l'équipe
  assert.match(liens, /export async function estEquipe/)
  const route = lire('src/app/api/cours/liens/route.ts')
  assert.match(route, /estEquipe\(userId\)/)
  assert.match(route, /status: 403/)
  assert.match(lire('src/app/cours/liens/page.tsx'), /estEquipe\(user\.id\)/)
  // Ordre voulu par Brice : ses notes d'abord, puis les cours
  const etude = lire('src/components/ConceptStudy.tsx')
  assert.ok(etude.indexOf('<CoursDuConcept') > etude.indexOf('Ce que tu as écrit'), 'les cours après ses notes')
  assert.match(lire('prisma/schema.prisma'), /model ConceptLecon \{/)
  // Formations entières (30/11) : table, d'abord sur la page du concept, validables par l'équipe
  assert.match(lire('prisma/schema.prisma'), /model ConceptFormation \{/)
  assert.match(liens, /"ConceptFormation" cf[\s\S]*cf."statut" = 'valide'/)
  assert.ok(liens.indexOf('...formations.map') > 0 && liens.indexOf('...formations.map') < liens.indexOf('...rows.map'), 'formations avant les leçons')
  assert.match(liens, /conceptFormation\.updateMany/)
  assert.match(lire('src/components/LiensEquipe.tsx'), /Formation entière/)
  // Étape 1 bis : la navigation aussi sur l'écran d'étude d'une note
  assert.match(lire('src/components/StudyLayout.tsx'), /<CoursVoisines leconId=\{leconId\} pilule \/>/)
})

console.log(`\n${n} blocs verts`)
