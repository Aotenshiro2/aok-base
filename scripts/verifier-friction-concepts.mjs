// Tests de la couche FRICTION et du lot 3 du 0.2 (28/11/2026) :
// - friction-pur.ts : lettres des notes nuancées, ses frictions sans seuil, la
//   cause dominante (jamais sur un ex aequo), la friction collective muette sous
//   3 membres distincts et faite de NOMBRES seulement ;
// - suggestions-pur.ts : mot entier, accents, mots courts écartés du texte,
//   capture devant texte, notes déjà liées exclues, repères de /concepts ;
// - le câblage : la synchro de l'extension ne remplace que ses propres liens,
//   POST /api/tags pose origine 'journal' et accepte tagId, la lecture
//   collective ne sélectionne jamais de phrase, la migration est additive.
// Aucune base, aucun réseau, aucun appel au modèle.
// node scripts/verifier-friction-concepts.mjs
import assert from 'node:assert/strict'
import { readFileSync, existsSync } from 'node:fs'
import { homedir } from 'node:os'
import './resoudre-ts.mjs'

const F = await import('../src/lib/concepts/friction-pur.ts')
const S = await import('../src/lib/concepts/suggestions-pur.ts')

let n = 0
const bloc = (nom, f) => { f(); n++; console.log(`ok  ${nom}`) }
const lire = (chemin) => readFileSync(new URL(`../${chemin}`, import.meta.url), 'utf8')
const d = (j) => new Date(Date.UTC(2026, 10, j))

bloc('lettres : nuances et D regroupés, inconnu ignoré', () => {
  assert.equal(F.lettreGrade('C-'), 'C')
  assert.equal(F.lettreGrade('b+'), 'B')
  assert.equal(F.lettreGrade('D'), 'D')
  assert.equal(F.lettreGrade('X'), null)
  assert.equal(F.lettreGrade(null), null)
  assert.deepEqual(F.compterLettres(['A+', 'A', 'B-', 'C', 'C+', 'D', '?']), { A: 2, B: 1, C: 2, D: 1 })
  assert.ok(F.estFriction('C+') && F.estFriction('D') && !F.estFriction('B-'))
})

bloc('ses frictions : C et D seulement, plus récentes d abord, sans seuil', () => {
  const r = F.frictionsDuMembre([
    { id: '1', noteId: 'n1', grade: 'A', phrase: 'propre', causeCategory: null, createdAt: d(1) },
    { id: '2', noteId: 'n1', grade: 'C-', phrase: ' entré trop tôt ', causeCategory: 'emotionnel', createdAt: d(2) },
    { id: '3', noteId: 'n2', grade: 'D', phrase: 'pas de plan', causeCategory: 'xyz', createdAt: d(5) },
  ])
  assert.deepEqual(r.frictions.map(f => f.id), ['3', '2'])
  assert.equal(r.frictions[1].phrase, 'entré trop tôt')
  assert.equal(r.frictions[0].cause, null, 'cause inconnue ignorée')
  assert.equal(r.causeDominante, null, 'une seule cause posée : on ne tranche pas')
})

bloc('cause dominante : au moins 2 et strictement devant', () => {
  const a = (id, c) => ({ id, noteId: null, grade: 'C', phrase: '', causeCategory: c, createdAt: d(1) })
  assert.equal(F.frictionsDuMembre([a('1', 'technique'), a('2', 'technique'), a('3', 'emotionnel')]).causeDominante, 'technique')
  assert.equal(F.frictionsDuMembre([a('1', 'technique'), a('2', 'technique'), a('3', 'emotionnel'), a('4', 'emotionnel')]).causeDominante, null)
  assert.equal(F.frictionsDuMembre([], 12).frictions.length, 0)
})

bloc('friction collective : muette sous 3 membres DISTINCTS qui ont noté C', () => {
  const l = (u, g, c = null) => ({ userId: u, grade: g, causeCategory: c })
  // 3 membres mais un seul a noté C : rien.
  assert.equal(F.frictionCollective([l('u1', 'C'), l('u2', 'A'), l('u3', 'B')]), null)
  // 2 membres, beaucoup de C : rien.
  assert.equal(F.frictionCollective([l('u1', 'C'), l('u1', 'C'), l('u2', 'D')]), null)
  const r = F.frictionCollective([l('u1', 'C', 'technique'), l('u2', 'C-', 'technique'), l('u3', 'D', 'emotionnel'), l('u4', 'A', 'technique')])
  assert.deepEqual(r, { membres: 3, jugements: 3, causes: { technique: 2, connaissance: 0, emotionnel: 1 }, causeDominante: 'technique' })
  assert.deepEqual(Object.keys(r).sort(), ['causeDominante', 'causes', 'jugements', 'membres'], 'aucun champ texte ne sort')
})

bloc('mention : mot entier, accents et casse, mots courts écartés', () => {
  assert.ok(S.mentionne('Le Macro Breaker a cassé', 'macro breaker'))
  assert.ok(S.mentionne('Prise sur le DÉPLACEMENT', 'deplacement'))
  assert.ok(!S.mentionne('lamda', 'amda'.slice(0, 3)), 'moins de 4 lettres : jamais par le texte')
  assert.ok(!S.mentionne('un ifvgx ici', 'ifvg'), 'pas dans un mot plus long')
  assert.ok(S.mentionne('ifvg, puis entrée', 'ifvg'))
  assert.ok(!S.mentionne('', 'ifvg'))
  assert.ok(S.mentionne('le (silver bullet) du jour', 'silver bullet'), 'caractères spéciaux autour')
  assert.ok(S.mentionne('a+b', 'a+b+c') === false)
})

bloc('suggestions : capture avant texte, déjà liées exclues, plafond', () => {
  const notes = [
    { id: 'a', titre: 'Séance lundi', concepts: ['Order Block'], textes: [], horodatage: 1 },
    { id: 'b', titre: 'Le order block de 10 h', concepts: [], textes: [], horodatage: 9 },
    { id: 'c', titre: 'Autre', concepts: [], textes: ['un order block propre'], horodatage: 5 },
    { id: 'd', titre: 'Déjà', concepts: ['order block'], textes: [], horodatage: 7 },
    { id: 'e', titre: 'Rien', concepts: ['fvg'], textes: ['blocks'], horodatage: 8 },
  ]
  const r = S.suggererNotes('order block', notes, new Set(['d']))
  assert.deepEqual(r.map(s => [s.id, s.raison]), [['a', 'capture'], ['b', 'texte'], ['c', 'texte']])
  assert.equal(S.suggererNotes('order block', notes, new Set(), 2).length, 2)
  // concept court : seulement par la capture
  const r2 = S.suggererNotes('tp', [
    { id: 'x', titre: 'mon tp', concepts: [], textes: ['tp touché'], horodatage: 1 },
    { id: 'y', titre: 'z', concepts: ['TP'], textes: [], horodatage: 1 },
  ], new Set())
  assert.deepEqual(r2.map(s => s.id), ['y'])
})

bloc('repères de /concepts : hors tags existants, forme la plus fréquente, tri', () => {
  const r = S.reperesDesNotes([
    { id: 'n1', concepts: ['Fair Value Gap', 'MSS'] },
    { id: 'n2', concepts: ['fair value gap', 'Kill Zone'] },
    { id: 'n3', concepts: ['fair value gap', 'Fair Value Gap'] },
    { id: 'n4', concepts: ['x', '  '] },
  ], ['mss'])
  assert.equal(r[0].nom, 'fair value gap')
  assert.deepEqual(r[0].noteIds.sort(), ['n1', 'n2', 'n3'])
  assert.deepEqual(r.map(x => x.nom), ['fair value gap', 'kill zone'], 'mss déjà tag, x trop court, blanc ignoré')
})

bloc('câblage : la synchro ne remplace que les liens de l extension', () => {
  const t = lire('src/app/api/notes/route.ts')
  assert.match(t, /noteTag\.deleteMany\(\{ where: \{ noteId: note\.id, origine: 'extension' \} \}\)/)
  assert.ok(!/noteTag\.deleteMany\(\{ where: \{ noteId: note\.id \} \}\)/.test(t), 'plus aucun remplacement complet')
  assert.match(lire('prisma/schema.prisma'), /origine String @default\("extension"\)/)
})

bloc('câblage : POST /api/tags pose origine journal, tagId borné au membre', () => {
  const t = lire('src/app/api/tags/route.ts')
  assert.match(t, /origine: 'journal'/)
  assert.match(t, /tag\.findFirst\(\{ where: \{ id: body\.tagId, userId \} \}\)/)
})

bloc('câblage : la lecture collective ne sélectionne jamais de phrase', () => {
  const t = lire('src/app/concepts/[tagId]/page.tsx')
  const i = t.indexOf('const annosCollectives')
  const extrait = t.slice(i, t.indexOf('})', t.indexOf('select:', i)) + 2)
  assert.match(extrait, /select: \{ userId: true, grade: true, causeCategory: true \}/)
  assert.ok(!/phrase/.test(extrait.replace(/\/\/.*$/gm, '')), 'aucune phrase dans la lecture collective')
  assert.match(t, /frictionsDuMembre\(annotations\)/)
  assert.match(t, /compterLettres\(annotations\.map/)
})

bloc('migration : additive, défaut extension, aucune suppression', () => {
  const ws = process.env.AOK_WORKSPACE ?? `${homedir()}/Projects/_worktrees/ws-journal-friction`
  const chemin = `${ws}/sites/Aoknowledgecom/supabase/migrations/20261128200000_journal_notetag_origine.sql`
  if (!existsSync(chemin)) { console.log(`    (migration absente de ${ws}, bloc sauté)`); return }
  const sql = readFileSync(chemin, 'utf8').replace(/--.*$/gm, '')
  assert.match(sql, /add column if not exists origine text not null default 'extension'/)
  assert.ok(!/\bdrop\s+(table|column)\b|\bdelete\b|\btruncate\b|\bgrant\b|\brevoke\b|policy/i.test(sql), 'rien de destructif ni de droits')
})

bloc('textes : pas de tiret long dans les nouveaux écrans', () => {
  for (const f of ['src/components/ConceptsReperes.tsx']) {
    const visibles = lire(f).match(/>[^<>{}]+</g) ?? []
    for (const v of visibles) assert.ok(!/[—–]/.test(v), `${f} : ${v}`)
  }
})

console.log(`\n${n} blocs ok`)
