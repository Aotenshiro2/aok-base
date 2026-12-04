// Verification HORS LIGNE (04/12/2026) de « Taguer un concept au moment de noter
// un trade » : la logique pure (src/lib/trade-concept-pur.ts), la migration en
// fichier, la tolerance a la table absente et le branchement des ecrans.
// Aucune base touchee.
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import './resoudre-ts.mjs'

const T = await import('../src/lib/trade-concept-pur.ts')
let n = 0
const bloc = (nom, f) => { f(); n++; console.log('ok ', nom) }
const lire = p => readFileSync(new URL('../' + p, import.meta.url), 'utf8')

bloc('table absente reconnue (P2021, 42P01), le reste non', () => {
  assert.equal(T.estTableAbsente({ code: 'P2021' }), true)
  assert.equal(T.estTableAbsente({ message: 'relation "TradeConcept" does not exist' }), true)
  assert.equal(T.estTableAbsente({ code: 'P2002' }), false)
  assert.equal(T.estTableAbsente(new Error('timeout')), false)
  assert.equal(T.estTableAbsente(null), false)
})

bloc('concepts recus : absent = ne rien toucher, vide = tout retirer, ids propres et plafonnes', () => {
  assert.equal(T.nettoyerConcepts(undefined), null)
  assert.equal(T.nettoyerConcepts(null), null)
  assert.equal(T.nettoyerConcepts('t1'), null)
  assert.deepEqual(T.nettoyerConcepts([]), [])
  assert.deepEqual(T.nettoyerConcepts([' t1 ', 't1', '', 3, null, 't2']), ['t1', 't2'])
  const beaucoup = Array.from({ length: 50 }, (_, i) => 't' + i)
  assert.equal(T.nettoyerConcepts(beaucoup).length, T.CONCEPTS_MAX_PAR_TRADE)
})

bloc('difference : ajouter les nouveaux, retirer les decoches', () => {
  assert.deepEqual(T.differenceConcepts(['a', 'b'], ['b', 'c']), { ajouter: ['c'], retirer: ['a'] })
  assert.deepEqual(T.differenceConcepts([], []), { ajouter: [], retirer: [] })
})

bloc('ordre : note du trade, puis usage sur les trades, puis usage dans les notes, puis alphabet', () => {
  const tags = [
    { id: 'z', name: 'Zone', color: '#000', usage: 1 },
    { id: 'f', name: 'fair value gap', color: '#111', usage: 9 },
    { id: 'o', name: 'order block', color: '#222', usage: 2 },
    { id: 'l', name: 'liquidité', color: '#333', usage: 2 },
    { id: 'd', name: 'dealing range', color: '#444', usage: 0 },
  ]
  const r = T.ordonnerConcepts(tags, ['z'], new Map([['d', 3]]))
  assert.deepEqual(r.map(c => c.id), ['z', 'd', 'f', 'l', 'o'])
  assert.equal(r[0].lieALaNote, true)
  assert.equal(r[1].lieALaNote, false)
  assert.ok(!('usage' in r[0]), 'usage ne sort pas')
})

bloc('recherche du « + » : casse et accents ignores, debut de mot d abord', () => {
  const c = T.ordonnerConcepts([
    { id: '1', name: 'Liquidité interne', color: '#0' },
    { id: '2', name: 'Prise de liquidite', color: '#0' },
    { id: '3', name: 'order block', color: '#0' },
  ], [])
  assert.deepEqual(T.chercherConcepts(c, 'LIQUIDITE').map(x => x.id), ['1', '2'])
  assert.deepEqual(T.chercherConcepts(c, 'xyz'), [])
  assert.equal(T.chercherConcepts(c, '  ').length, 3)
})

bloc('puces : 6 visibles, plus celles cochees par la recherche ; rien coche d office', () => {
  const c = T.ordonnerConcepts(Array.from({ length: 10 }, (_, i) => ({ id: 'c' + i, name: 'c' + i, color: '#0', usage: 10 - i })), [])
  assert.equal(T.PUCES_VISIBLES, 6)
  assert.deepEqual(T.pucesAMontrer(c, []).map(x => x.id), ['c0', 'c1', 'c2', 'c3', 'c4', 'c5'])
  assert.deepEqual(T.pucesAMontrer(c, ['c8']).map(x => x.id).slice(-1), ['c8'])
  assert.deepEqual(T.basculer([], 'a'), ['a'])
  assert.deepEqual(T.basculer(['a', 'b'], 'a'), ['b'])
})

bloc('fiche : derniere notation par trade, sans notation ni note supprimee = rien', () => {
  const r = T.tradesDuConcept({
    liens: [
      { tradeRef: 't1', noteId: 'n1' },
      { tradeRef: 't2', noteId: 'n2' },   // note supprimee
      { tradeRef: 't3', noteId: null },   // broker
      { tradeRef: 't4', noteId: 'n1' },   // pas de notation
      { tradeRef: 't1', noteId: 'n1' },   // doublon
    ],
    annotations: [
      { tradeRef: 't1', noteId: 'n1', grade: 'B', phrase: 'ancienne', createdAt: new Date(1000) },
      { tradeRef: 't1', noteId: 'n1', grade: 'A-', phrase: 'recente', createdAt: new Date(3000) },
      { tradeRef: 't2', noteId: 'n2', grade: 'C', phrase: 'x', createdAt: new Date(2000) },
      { tradeRef: 't3', noteId: null, grade: 'C+', phrase: 'broker', createdAt: 2500 },
      { tradeRef: null, noteId: 'n1', grade: 'A', phrase: 'note entiere', createdAt: 9000 },
    ],
    notes: [{ id: 'n1', title: 'Seance NQ' }],
  })
  assert.deepEqual(r.map(t => [t.tradeRef, t.grade, t.phrase]), [['t1', 'A-', 'recente'], ['t3', 'C+', 'broker']])
  assert.equal(r[0].noteTitre, 'Seance NQ')
  assert.equal(r[1].noteId, null)
  assert.deepEqual(T.tradesDuConcept({ liens: [], annotations: [], notes: [] }), [])
})

bloc('modele et migration : table a part, sans cle etrangere sur le trade, RLS fermee, additive', () => {
  const schema = lire('prisma/schema.prisma')
  const modele = schema.match(/model TradeConcept \{[\s\S]*?\n\}/)?.[0] ?? ''
  assert.match(modele, /tag\s+Tag\s+@relation\(fields: \[tagId\], references: \[id\], onDelete: Cascade\)/)
  assert.match(modele, /@@unique\(\[userId, tradeRef, tagId\]\)/)
  assert.match(modele, /@@index\(\[userId, tagId\]\)/)
  assert.doesNotMatch(modele, /Note\s+@relation|note\s+Note/, 'noteId sans relation')
  const sql = lire('prisma/migrations-manual/2026-12-04-trade-concept.sql')
  assert.match(sql, /CREATE TABLE IF NOT EXISTS "TradeConcept"/)
  assert.match(sql, /REFERENCES "Tag"\("id"\) ON DELETE CASCADE/)
  assert.match(sql, /ENABLE ROW LEVEL SECURITY/)
  assert.match(sql, /REVOKE ALL ON TABLE "TradeConcept" FROM anon, authenticated/)
  assert.doesNotMatch(sql, /\bDROP\b|\bTRUNCATE\b|DELETE FROM|^\s*UPDATE\s/im, 'additive seulement')
})

bloc('tolerance : toute lecture et ecriture attrape l erreur, la notation passe toujours', () => {
  const serveur = lire('src/lib/trade-concept-serveur.ts')
  const fonctions = serveur.split(/\nexport async function /).slice(1)
  assert.equal(fonctions.length, 5) // 04/12 : + tableTradeConceptPresente
  for (const f of fonctions) {
    if (f.startsWith('conceptsProposes')) {
      assert.match(f, /try \{\s*const groupes = await prisma\.tradeConcept\.groupBy/)
    } else {
      assert.match(f, /try \{/); assert.match(f, /catch \(err\)/)
    }
  }
  assert.match(serveur, /where: \{ userId, id: \{ in: entree\.tagIds \} \}/, 'tags verifies comme les siens')
  const route = lire('src/app/api/annotations/route.ts')
  assert.match(route, /nettoyerConcepts\(concepts\)/)
  assert.match(route, /await lierConcepts\(\)\n\s+return NextResponse\.json\(annotation, \{ status: owned \? 200 : 201 \}\)/)
  assert.match(route, /await lierConcepts\(\)\n\s+return NextResponse\.json\(annotation, \{ status: 201 \}\)/)
  const lecture = lire('src/app/api/trades/concepts/route.ts')
  assert.match(lecture, /getUserId\(req\)/)
  assert.doesNotMatch(lecture, /\.(create|update|delete|upsert)\w*\(/, 'lecture seule')
})

bloc('ecrans : puces sous la phrase, envoyees avec la note, aperçu sans reseau ; fiche nourrie', () => {
  const classer = lire('src/components/ClasserTrades.tsx')
  assert.match(classer, /<PucesConcepts concepts=\{concepts\} selection=\{selection\} onChange=\{setSelection\} disponible=\{conceptsDisponibles\} \/>/)
  assert.match(classer, /concepts: selection/)
  assert.match(classer, /essai\?: \{ trades: TradeAClasser\[\]; concepts: ConceptPropose\[\]; disponible\?: boolean \}/)
  assert.match(classer, /disabled=\{!grade \|\| !phrase\.trim\(\) \|\| envoi\}/, 'la phrase reste obligatoire')
  const soir = lire('src/components/ListeDuSoir.tsx')
  assert.match(soir, /<PucesConcepts concepts=\{concepts\}/)
  assert.match(soir, /concepts: selection/)
  assert.match(soir, /conceptsEssai\?: ConceptPropose\[\]/)
  const puces = lire('src/components/PucesConcepts.tsx')
  assert.match(puces, /if \(!concepts \|\| concepts\.length === 0\) return null/)
  const page = lire('src/app/concepts/[tagId]/page.tsx')
  assert.match(page, /liensDuConcept\(userId, tag\.id\)/)
  assert.match(page, /tradeRef: \{ in: refs \}/)
  assert.match(lire('src/components/ConceptStudy.tsx'), /\{donnees\.tradesNotes && <TradesDuConcept trades=\{donnees\.tradesNotes\} \/>\}/)
  assert.match(lire('src/components/TradesDuConcept.tsx'), /if \(trades\.length === 0\) return null/)
})

bloc('table absente : disponible faux, puces et section de la fiche cachees, rien d autre ne change', () => {
  const serveur = lire('src/lib/trade-concept-serveur.ts')
  const presence = serveur.slice(serveur.indexOf('export async function tableTradeConceptPresente'), serveur.indexOf('export async function liensDuConcept'))
  assert.match(presence, /if \(estTableAbsente\(err\)\) return false/, 'table absente = faux')
  assert.match(presence, /signaler\('presence', err\)\n\s+return true/, 'autre erreur = vrai (pas de faux negatif)')
  assert.doesNotMatch(presence, /\.(create|update|delete|upsert)\w*\(/, 'lecture seule')
  const liens = serveur.slice(serveur.indexOf('export async function liensDuConcept'))
  assert.match(liens, /if \(estTableAbsente\(err\)\) return null/)
  const lecture = lire('src/app/api/trades/concepts/route.ts')
  assert.match(lecture, /tableTradeConceptPresente\(userId\)/)
  assert.match(lecture, /return NextResponse\.json\(\{ concepts, coches, disponible \}\)/)
  assert.match(lecture, /concepts: \[\], coches: \[\], disponible: true/)
  const puces = lire('src/components/PucesConcepts.tsx')
  assert.match(puces, /disponible = true \}/, 'par defaut, disponible')
  assert.match(puces, /if \(!disponible\) return null/)
  const classer = lire('src/components/ClasserTrades.tsx')
  assert.match(classer, /setConceptsDisponibles\(d\?\.disponible !== false\)/)
  assert.match(classer, /<PucesConcepts [^>]*disponible=\{conceptsDisponibles\} \/>/)
  const soir = lire('src/components/ListeDuSoir.tsx')
  assert.match(soir, /setDisponible\(d\?\.disponible !== false\)/)
  assert.match(soir, /<PucesConcepts [^>]*disponible=\{disponible\} \/>/)
  assert.match(soir, /concepts=\{concepts\} disponible=\{disponible\}/)
  const page = lire('src/app/concepts/[tagId]/page.tsx')
  assert.match(page, /let tradesNotes: DonneesConcept\['tradesNotes'\] = liensTrades \? \[\] : undefined/)
  // La notation elle-meme ne depend pas de la table : la phrase reste obligatoire,
  // la note part toujours.
  assert.match(classer, /disabled=\{!grade \|\| !phrase\.trim\(\) \|\| envoi\}/)
})

console.log(`${n} blocs ok`)
