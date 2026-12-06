// Verification HORS LIGNE (06/12/2026) des cours libres, lot 1 : la logique
// pure (src/lib/cours-libre-pur.ts), le nettoyage du cours etendu
// (src/lib/cours-pur.ts), les regles d'upsert du dossier formation, la regle
// du cours manuel, la section d'une note, le panneau de « Mes cours », la
// migration (additive, fermee) et le branchement des routes. Aucune base touchee.
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import './resoudre-ts.mjs'

const L = await import('../src/lib/cours-libre-pur.ts')
const C = await import('../src/lib/cours-pur.ts')
let n = 0
const bloc = (nom, f) => { f(); n++; console.log('ok ', nom) }
const lire = p => readFileSync(new URL('../' + p, import.meta.url), 'utf8')

const U1 = '11111111-1111-4111-8111-111111111111'
const U2 = '22222222-2222-4222-8222-222222222222'
const E1 = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa'

bloc('nettoyerCours garde manuel, coursLibreId et episodeId valides', () => {
  const c = C.nettoyerCours({ plateforme: 'youtube', lecon: 'Ep 3', url: 'https://youtu.be/x', manuel: true, coursLibreId: U1.toUpperCase(), episodeId: E1 })
  assert.equal(c.manuel, true)
  assert.equal(c.coursLibreId, U1)
  assert.equal(c.episodeId, E1)
  const d = C.nettoyerCours({ plateforme: 'youtube', lecon: 'Ep 3', url: 'https://youtu.be/x', manuel: 'oui', coursLibreId: 'pas-un-uuid', episodeId: 42 })
  assert.equal(d.manuel, undefined)
  assert.equal(d.coursLibreId, undefined)
  assert.equal(d.episodeId, undefined)
  assert.equal(C.lireCours(c).coursLibreId, U1, 'relu depuis la base')
})

bloc('folderFormation : nettoyage tolerant, jamais d erreur', () => {
  assert.equal(L.nettoyerFolderFormation(undefined), null)
  assert.equal(L.nettoyerFolderFormation('x'), null)
  assert.equal(L.nettoyerFolderFormation([]), null)
  assert.equal(L.nettoyerFolderFormation({ folderId: 'f1' }), null, 'sans nom')
  assert.equal(L.nettoyerFolderFormation({ nom: 'ICT 2022' }), null, 'sans dossier')
  const ff = L.nettoyerFolderFormation({ folderId: 'f1', nom: '  ICT   2022 ', plateforme: 'tiktok', url: 'javascript:alert(1)' })
  assert.deepEqual(ff, { folderId: 'f1', nom: 'ICT 2022', plateforme: 'autre' })
  const yt = L.nettoyerFolderFormation({ folderId: 'f1', nom: 'ICT', plateforme: 'youtube', url: 'https://youtube.com/playlist?list=1' })
  assert.equal(yt.plateforme, 'youtube')
  assert.equal(yt.url, 'https://youtube.com/playlist?list=1')
})

bloc('regle d upsert : sans moduleSlug on cree, avec moduleSlug rien, absent rien', () => {
  assert.equal(L.actionFolderFormation(L.nettoyerFolderFormation({ folderId: 'f1', nom: 'ICT' })), 'upsert')
  assert.equal(L.actionFolderFormation(L.nettoyerFolderFormation({ folderId: 'f1', nom: 'Bootcamp', moduleSlug: 'bootcamp' })), 'rien')
  assert.equal(L.actionFolderFormation(null), 'rien')
})

bloc('cours manuel : remplace le cours stocke, sinon jamais reecrit', () => {
  assert.equal(L.coursAEcrire(null, { lecon: 'a' }), true, 'premiere pose')
  assert.equal(L.coursAEcrire({ lecon: 'a' }, { lecon: 'b' }), false, 'pas de reecriture')
  assert.equal(L.coursAEcrire({ lecon: 'a' }, { lecon: 'b', manuel: true }), true, 'manuel remplace')
  assert.equal(L.coursAEcrire({ lecon: 'a' }, null), false)
})

bloc('positionSec : entier >= 0, sinon ignore', () => {
  assert.equal(L.nettoyerPositionSec(12.9), 12)
  assert.equal(L.nettoyerPositionSec(0), 0)
  assert.equal(L.nettoyerPositionSec(-1), null)
  assert.equal(L.nettoyerPositionSec('12'), null)
  assert.equal(L.nettoyerPositionSec(NaN), null)
  assert.deepEqual(L.positionsDesBlocs([{ id: 'm1', positionSec: 75.4 }, { id: 'm2' }, { positionSec: 3 }, null, { id: 'm3', positionSec: -2 }]), [{ ext: 'm1', p: 75 }])
  assert.deepEqual(L.positionsDesBlocs('x'), [])
})

const folders = [
  { id: 'ict', name: 'ICT 2022', parentId: null },
  { id: 'ict-m1', name: 'Mois 1', parentId: 'ict' },
  { id: 'autre', name: 'Divers', parentId: null },
  { id: 'autre-sous', name: 'Sous divers', parentId: 'autre' },
]
const parId = new Map(folders.map(f => [f.id, f]))

bloc('section : racine = null, sous-dossier = son nom, ailleurs = hors formation', () => {
  assert.equal(L.sectionDeNote('ict', 'ict', parId), null)
  assert.equal(L.sectionDeNote('ict-m1', 'ict', parId), 'Mois 1')
  assert.equal(L.sectionDeNote('autre-sous', 'ict', parId), undefined)
  assert.equal(L.sectionDeNote(null, 'ict', parId), undefined)
  assert.equal(L.sectionDeNote('ict', null, parId), undefined)
})

bloc('geste de creation : titre requis, plateforme bornee, lien http seulement', () => {
  assert.equal(L.nettoyerNouvelleFormation({ titre: '  ' }), null)
  assert.deepEqual(L.nettoyerNouvelleFormation({ titre: 'Market Maker', plateforme: 'skool', url: 'ftp://x' }), { titre: 'Market Maker', plateforme: 'skool', url: null })
  assert.equal(L.nettoyerNouvelEpisode({}), null)
  assert.deepEqual(L.nettoyerNouvelEpisode({ titre: 'Ep 1', url: 'https://youtu.be/a' }), { titre: 'Ep 1', url: 'https://youtu.be/a', titreAnglais: null, section: null })
})

bloc('panneau : episodes prevus, notes rattachees, notes du dossier en episodes', () => {
  const cours = [
    { id: U1, titre: 'ICT 2022', plateforme: 'youtube', url: null, folderId: 'ict', origine: 'carnet', creeLe: '2026-12-01T00:00:00Z' },
    { id: U2, titre: 'Order flow', plateforme: 'skool', url: 'https://skool.com/x', folderId: null, origine: 'journal', creeLe: '2026-12-02T00:00:00Z' },
  ]
  const episodes = [
    { id: E1, coursId: U2, ordre: 2, titre: 'Footprint', titreAnglais: null, url: null, section: null },
    { id: 'e0', coursId: U2, ordre: 1, titre: 'Introduction', titreAnglais: null, url: 'https://skool.com/x/1', section: null },
  ]
  const yt = (lecon, extra = {}) => ({ plateforme: 'youtube', lecon, url: 'https://youtu.be/' + lecon, ...extra })
  const notes = [
    { id: 'n2', titre: 'Ep 2 : liquidite', date: '2026-12-03T10:00:00Z', folderId: 'ict', sourceUrl: null, cours: yt('ep2') },
    { id: 'n1', titre: 'Ep 1 : PD arrays', date: '2026-12-02T10:00:00Z', folderId: 'ict', sourceUrl: 'https://youtu.be/ep1', cours: null },
    { id: 'n3', titre: 'Semaine 1', date: '2026-12-04T10:00:00Z', folderId: 'ict-m1', sourceUrl: null, cours: null },
    { id: 'n4', titre: 'Footprint bis', date: '2026-12-05T10:00:00Z', folderId: 'ict', sourceUrl: null, cours: yt('fp', { manuel: true, coursLibreId: U2, episodeId: E1 }) },
    { id: 'n5', titre: 'Hors formation', date: '2026-12-05T10:00:00Z', folderId: 'autre', sourceUrl: null, cours: null },
    { id: 'n6', titre: 'Rattachee sans episode', date: '2026-12-06T10:00:00Z', folderId: null, sourceUrl: null, cours: yt('x', { coursLibreId: U2 }) },
  ]
  const [ict, of] = L.construireFormationsLibres(cours, episodes, notes, folders)

  assert.equal(ict.titre, 'ICT 2022')
  assert.equal(ict.dossier, true)
  assert.equal(ict.nbEpisodes, 3, 'n1, n2 a la racine, n3 en section ; n4 rattachee ailleurs')
  assert.equal(ict.nbNotes, 3)
  assert.deepEqual(ict.sections.map(s => s.titre), [null, 'Mois 1'])
  assert.deepEqual(ict.sections[0].episodes.map(e => e.noteId), ['n1', 'n2'], 'ordre des notes')
  assert.equal(ict.sections[0].episodes[0].url, 'https://youtu.be/ep1', 'lien repris de la source')
  assert.equal(ict.sections[0].episodes[1].url, 'https://youtu.be/ep2', 'lien repris du cours')
  assert.equal(ict.sections[1].episodes[0].noteId, 'n3')

  assert.equal(of.plateforme, 'skool')
  assert.equal(of.dossier, false)
  const titres = of.sections.flatMap(s => s.episodes.map(e => e.titre))
  assert.deepEqual(titres, ['Introduction', 'Footprint', 'Rattachee sans episode'])
  const fp = of.sections[0].episodes.find(e => e.id === E1)
  assert.deepEqual(fp.notes.map(x => x.id), ['n4'], 'la note manuelle va sous son episode')
  assert.equal(of.nbEpisodes, 3)
  assert.equal(of.nbNotes, 2)

  const toutes = [ict, of].flatMap(f => f.sections.flatMap(s => s.episodes.flatMap(e => [e.noteId, ...e.notes.map(x => x.id)]))).filter(Boolean)
  assert.equal(new Set(toutes).size, toutes.length, 'une note une seule fois')
  assert.ok(!toutes.includes('n5'))
})

bloc('formation vide : aucun episode, plateforme inconnue = autre', () => {
  const f = L.formationVide({ id: U1, titre: 'Neuve', plateforme: 'vimeo', url: null, folderId: null, origine: 'journal', creeLe: '2026-12-06T00:00:00Z' })
  assert.equal(f.nbEpisodes, 0)
  assert.equal(f.plateforme, 'autre')
  assert.deepEqual(f.sections, [])
})

bloc('migration additive et fermee', () => {
  const sql = lire('prisma/migrations-manual/20261206180000_cours_libre.sql')
  assert.match(sql, /CREATE TABLE IF NOT EXISTS "CoursLibre"/)
  assert.match(sql, /CREATE TABLE IF NOT EXISTS "CoursLibreEpisode"/)
  assert.match(sql, /ADD COLUMN IF NOT EXISTS "positionSec" INTEGER/)
  assert.match(sql, /ON "CoursLibre"\("userId", "folderId"\) WHERE "folderId" IS NOT NULL/)
  for (const t of ['CoursLibre', 'CoursLibreEpisode']) {
    assert.match(sql, new RegExp(`ALTER TABLE "${t}" ENABLE ROW LEVEL SECURITY`))
    assert.match(sql, new RegExp(`REVOKE ALL ON TABLE "${t}" FROM anon, authenticated`))
  }
  const code = sql.split('\n').filter(l => !l.trim().startsWith('--')).join('\n')
  assert.doesNotMatch(code, /\bDROP\b|DELETE\s+FROM|\bTRUNCATE\b|CREATE POLICY|\bGRANT\b|ALTER COLUMN/i)
})

bloc('branchement : notes, folders, page, routes du geste', () => {
  const notes = lire('src/app/api/notes/route.ts')
  assert.match(notes, /nettoyerFolderFormation\(body\.folderFormation\)/)
  assert.match(notes, /upsertDepuisCarnet\(userId, folderFormation\)/)
  assert.match(notes, /coursAEcrire\(existing\.cours, cleanCours\)/)
  assert.match(notes, /ecrirePositions\(note\.id, positionsDesBlocs\(messages\)\)/)
  assert.match(lire('src/app/api/folders/route.ts'), /formation: true/)
  assert.match(lire('src/app/cours/page.tsx'), /formationsLibres=\{libres\}/)
  assert.match(lire('src/app/api/cours/libres/route.ts'), /export async function POST/)
  assert.match(lire('src/app/api/cours/libres/[id]/route.ts'), /export async function DELETE/)
  assert.match(lire('src/app/api/cours/libres/[id]/episodes/route.ts'), /export async function POST/)
  const serveur = lire('src/lib/cours-libre-serveur.ts')
  assert.match(serveur, /where "CoursLibre"\."deletedAt" is null/, 'un cours retire n est pas ressuscite')
  assert.doesNotMatch(serveur, /delete from/i, 'jamais de suppression dure')
  assert.doesNotMatch(lire('prisma/schema.prisma').match(/model Message \{[\s\S]*?\n\}/)[0], /^\s+positionSec\s/m, 'positionSec hors du modele Message')
})

console.log(`\n${n} blocs verifies`)
