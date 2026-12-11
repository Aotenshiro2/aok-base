// Verification locale du forfait pose sur le jeton d'entree du Live Club
// (11/12) : periodiciteDe et forfaitAbonnement (src/lib/liveclub/pur.ts).
// Node 22 supprime les types tout seul : import direct du .ts. Aucune base,
// aucun reseau.
// Lancement : node scripts/verifier-jeton-forfait.mjs

import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { periodiciteDe, forfaitAbonnement, resumerAbonnement } from '../src/lib/liveclub/pur.ts'

let n = 0
const cas = (nom, f) => { f(); n++; console.log(`ok  ${nom}`) }

// --- periodiciteDe : la convention de cockpit_abonnements.periodicite -------
cas('month/1 donne month', () => assert.equal(periodiciteDe({ interval: 'month', interval_count: 1 }), 'month'))
cas('month/3 donne quarter', () => assert.equal(periodiciteDe({ interval: 'month', interval_count: 3 }), 'quarter'))
cas('year/1 donne year', () => assert.equal(periodiciteDe({ interval: 'year', interval_count: 1 }), 'year'))
cas('null donne null', () => assert.equal(periodiciteDe(null), null))
cas('undefined donne null', () => assert.equal(periodiciteDe(undefined), null))
cas('interval absent donne null', () => assert.equal(periodiciteDe({ interval_count: 3 }), null))
cas('interval_count absent vaut 1', () => assert.equal(periodiciteDe({ interval: 'month' }), 'month'))
cas('autres : interval_count', () => {
  assert.equal(periodiciteDe({ interval: 'month', interval_count: 6 }), 'month_6')
  assert.equal(periodiciteDe({ interval: 'year', interval_count: 2 }), 'year_2')
  assert.equal(periodiciteDe({ interval: 'week', interval_count: 1 }), 'week_1')
})

// --- forfaitAbonnement : items.data[0].price, jamais d'exception -------------
const sub = (price) => ({ id: 'sub_TEST12345', items: { data: [{ price }] } })
cas('forfait 3 mois', () => assert.deepEqual(
  forfaitAbonnement(sub({ id: 'price_ABC123', recurring: { interval: 'month', interval_count: 3 } })),
  { priceId: 'price_ABC123', periodicite: 'quarter' }))
cas('prix non recurrent', () => assert.deepEqual(
  forfaitAbonnement(sub({ id: 'price_ABC123', recurring: null })),
  { priceId: 'price_ABC123', periodicite: null }))
cas('abonnement non deplie ou vide', () => {
  const vide = { priceId: null, periodicite: null }
  assert.deepEqual(forfaitAbonnement('sub_TEST12345'), vide)
  assert.deepEqual(forfaitAbonnement(null), vide)
  assert.deepEqual(forfaitAbonnement({ items: { data: [] } }), vide)
  assert.deepEqual(forfaitAbonnement({}), vide)
})
cas('id de prix mal forme ignore', () => assert.deepEqual(
  forfaitAbonnement(sub({ id: 42, recurring: { interval: 'year', interval_count: 1 } })),
  { priceId: null, periodicite: 'year' }))

// --- resumerAbonnement pose le forfait (rattrapage du passage quotidien) ----
cas('resumerAbonnement porte forfait', () => {
  const r = resumerAbonnement({
    id: 'sub_TEST12345', status: 'active', customer: 'cus_TEST',
    items: { data: [{ price: { id: 'price_ABC123', product: 'prod_LC', recurring: { interval: 'month', interval_count: 3 } } }] },
  }, ['prod_LC'])
  assert.deepEqual(r?.forfait, { priceId: 'price_ABC123', periodicite: 'quarter' })
})

// --- les deux appelants de preparerBienvenue passent le forfait -------------
const lire = (f) => readFileSync(new URL(`../${f}`, import.meta.url), 'utf8')
cas('route bienvenue passe priceId et periodicite', () => {
  const s = lire('src/app/api/liveclub/bienvenue/route.ts')
  assert.match(s, /priceId: session\.forfait\.priceId, periodicite: session\.forfait\.periodicite/)
})
cas('rattrapage du passage passe priceId et periodicite', () => {
  const s = lire('src/lib/liveclub/passage.ts')
  assert.match(s, /priceId: a\.forfait\?\.priceId \?\? null, periodicite: a\.forfait\?\.periodicite \?\? null/)
})
cas('insert du jeton ecrit price_id et periodicite', () => {
  const s = lire('src/lib/liveclub/bienvenue.ts')
  assert.match(s, /expire_le, price_id, periodicite\)/)
  assert.match(s, /and price_id is null/)
})

console.log(`\n${n} cas, tous passes.`)
