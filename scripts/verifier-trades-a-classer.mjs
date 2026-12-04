// Verification HORS LIGNE (01/12/2026) de « Classer mes trades » : le tri des
// trades sans note A, B ou C et leurs captures (src/lib/trades-a-classer-pur.ts),
// et le branchement de la route, de l'ecran et de la lecture d'une note.
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import './resoudre-ts.mjs'

const T = await import('../src/lib/trades-a-classer-pur.ts')
let n = 0
const bloc = (nom, f) => { f(); n++; console.log('ok ', nom) }
const lire = p => readFileSync(new URL('../' + p, import.meta.url), 'utf8')

bloc('les grades proposes vont de A+ a C-, sans D', () => {
  assert.deepEqual([...T.GRADES_CLASSEMENT], ['A+', 'A', 'A-', 'B+', 'B', 'B-', 'C+', 'C', 'C-'])
})

bloc('seuls les trades sans note, avec leurs captures, les plus recents d abord', () => {
  const notes = [
    { id: 'n1', title: 'Seance', trades: [
      { id: 't2', startedAt: 2000, prix: { sens: 'vente', entree: 100, stop: 101 } },
      { id: 't1', startedAt: 1000, instrument: 'NQ', prix: { sens: 'achat', entree: 50 } },
      { id: 't3', startedAt: 3000 },
    ] },
    { id: 'n2', title: 'Captures', trades: [
      { id: 'c1', startedAt: 500, dateEntree: 9000, origine: 'captures', prix: { sens: 'achat', entree: 7 } },
    ] },
    { id: 'n3', title: 'Vide', trades: null },
  ]
  const r = T.tradesAClasser({
    notes,
    dejaClasses: ['t3'],
    captures: [
      { tradeRef: 't1', contenu: '<img src="https://x.supabase.co/a.png">' },
      { tradeRef: 't1', contenu: 'https://x.supabase.co/a.png' },
      { tradeRef: 't2', contenu: 'data:image/png;base64,AAA' },
      { tradeRef: null, contenu: 'https://x.supabase.co/b.png' },
    ],
  })
  assert.deepEqual(r.map(t => t.tradeId), ['c1', 't2', 't1'], 'c1 lu a 9000 (dateEntree), t3 deja classe')
  const t1 = r.find(t => t.tradeId === 't1')
  assert.equal(t1.ordre, 1); assert.equal(t1.noteTitle, 'Seance'); assert.equal(t1.instrument, 'NQ')
  assert.deepEqual(t1.captures, ['https://x.supabase.co/a.png'], 'une meme url une seule fois')
  const t2 = r.find(t => t.tradeId === 't2')
  assert.equal(t2.ordre, 2); assert.equal(t2.sens, 'vente'); assert.equal(t2.stop, 101); assert.equal(t2.tp, null)
  assert.deepEqual(t2.captures, [], 'data: ecartee')
})

bloc('branchement : route bornee au membre, note posee par /api/annotations, lecture et vue globale', () => {
  const route = lire('src/app/api/trades/a-classer/route.ts')
  assert.match(route, /getUserId/)
  assert.match(route, /lireTradesAClasser\(userId, noteId\)/)
  // La lecture vit dans trades-a-classer-lecture.ts (04/12/2026), partagee avec la page.
  const lecture = lire('src/lib/trades-a-classer-lecture.ts')
  assert.match(lecture, /where: \{ userId, deletedAt: null/)
  assert.match(lecture, /annotation\.findMany\(\{ where: \{ userId, tradeRef/)
  for (const s of [route, lecture]) assert.doesNotMatch(s, /\.(create|update|delete|upsert)\(/, 'lecture seule')
  const ecran = lire('src/components/ClasserTrades.tsx')
  assert.match(ecran, /\/api\/trades\/a-classer/)
  assert.match(ecran, /'\/api\/annotations'/)
  assert.match(ecran, /tradeRef: t\.tradeId/)
  assert.match(lire('src/components/NoteReader.tsx'), /<ClasserTrades noteId=\{note\.id\}/)
  const page = lire('src/app/trades/a-classer/page.tsx')
  assert.match(page, /<ClasserTrades premiereLecture=\{premiereLecture\} \/>/)
  assert.match(page, /if \(!user\) redirect\('\/auth'\)/)
  assert.match(page, /lireTradesAClasser\(user\.id, null\)/)
})

console.log(`${n} blocs ok`)
