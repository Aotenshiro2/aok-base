// Verification HORS LIGNE (29/11/2026) : la lecture des evenements d'Aoka
// (src/lib/aoka-pur.ts). Aucune base, aucun reseau.
// Lancement (Node 22, depuis apps/journal-d-etude) : node scripts/verifier-aoka.mjs
// Sort en code 1 au premier ecart.

import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import './resoudre-ts.mjs'

const A = await import('../src/lib/aoka-pur.ts')

let n = 0
const bloc = (nom, f) => { f(); n++; console.log(`ok  ${nom}`) }
const MAINTENANT = new Date('2026-11-29T16:00:00Z')

const trade = (plus = {}) => ({
  type: 'trade_clos', source: 'aoka-mt5', plateforme: 'MT5', compte: 'MT5 ••1234',
  actif: 'EURUSD', sens: 'long', taille: 0.5, prixEntree: 1.05, prixSortie: 1.051,
  entreLe: '2026-11-29T14:30:00+01:00', sortiLe: '2026-11-29T15:00:00+01:00',
  resultatRealise: 50.004, frais: -3.5, devise: 'eur', idExterne: 'a1b2c3:987654', stop: 1.049, objectif: 1.06,
  appareil: 'pc-1', ...plus,
})

bloc('un trade clos complet devient une ligne TradeImport', () => {
  const r = A.lireEvenements({ evenements: [trade()] }, MAINTENANT)
  assert.ok(!('erreur' in r))
  assert.equal(r.trades.length, 1)
  const t = r.trades[0]
  assert.equal(t.source, 'aoka-mt5')
  assert.equal(t.idExterne, 'a1b2c3:987654')
  assert.equal(t.entreLe.toISOString(), '2026-11-29T13:30:00.000Z')
  assert.equal(t.sortiLe.toISOString(), '2026-11-29T14:00:00.000Z')
  assert.equal(t.dureeSec, 1800)
  assert.equal(t.pnl, 50)
  assert.equal(t.frais, 3.5)
  assert.equal(t.devise, 'EUR')
  assert.equal(t.stopPrix, 1.049)
  assert.equal(t.fuseau, '+01:00')
  assert.equal(t.direction, 'long')
})

bloc('le meme deal deux fois dans le lot : une seule ligne', () => {
  const r = A.lireEvenements({ evenements: [trade(), trade()] }, MAINTENANT)
  assert.equal(r.trades.length, 1)
})

bloc('position_vue et solde sont comptes, pas ecrits', () => {
  const r = A.lireEvenements({ evenements: [
    { type: 'position_vue', source: 'aoka-ninjatrader', actif: 'NQ 12-26', taille: 1 },
    { type: 'solde', source: 'aoka-mt5', solde: 100000 },
    { type: 'solde', source: 'aoka-mt5', solde: 100010 },
  ] }, MAINTENANT)
  assert.equal(r.trades.length, 0)
  assert.deepEqual(r.autres, { position_vue: 1, solde: 2 })
})

bloc('refus un par un, le reste du lot passe', () => {
  const r = A.lireEvenements({ evenements: [
    trade({ idExterne: '' }),
    trade({ sortiLe: '2026-11-29 15:00:00' }),
    trade({ sortiLe: '2026-11-30T15:00:00Z' }),
    trade({ source: 'tradovate-performance' }),
    trade({ type: 'ordre_envoye' }),
    trade({ idExterne: 'x; drop table' }),
    trade({ idExterne: 'a1b2c3:1' }),
  ] }, MAINTENANT)
  assert.equal(r.trades.length, 1)
  assert.equal(r.refus.length, 6)
})

bloc('le compte affiche est court et sans retour a la ligne', () => {
  assert.equal(A.compteAffiche('MT5 ••1234'), 'MT5 ••1234')
  assert.equal(A.compteAffiche('a\nb'), null)
  assert.equal(A.compteAffiche('x'.repeat(61)), null)
})

bloc('lot trop gros ou mal forme : erreur', () => {
  assert.ok('erreur' in A.lireEvenements(null))
  assert.ok('erreur' in A.lireEvenements({ evenements: 'x' }))
  assert.ok('erreur' in A.lireEvenements({ evenements: new Array(501).fill(trade()) }))
})

bloc('debut du jour dans le decalage du membre', () => {
  assert.equal(A.debutDuJour(new Date('2026-11-29T23:30:00Z'), '+01:00').toISOString(), '2026-11-29T23:00:00.000Z')
  assert.equal(A.debutDuJour(new Date('2026-11-29T10:00:00Z'), '+01:00').toISOString(), '2026-11-28T23:00:00.000Z')
  assert.equal(A.debutDuJour(new Date('2026-11-29T10:00:00Z'), 'nimp').toISOString(), '2026-11-29T00:00:00.000Z')
})

bloc('la route : auth par getUserId, ecriture par confirmerImport, rien d autre', () => {
  const src = readFileSync(new URL('../src/app/api/aoka/evenements/route.ts', import.meta.url), 'utf8')
  assert.match(src, /getUserId\(req\)/)
  assert.match(src, /confirmerImport\(userId, null/)
  assert.doesNotMatch(src, /\$executeRaw|\$queryRaw|deleteMany|\.update\(/)
})

console.log(`\n${n} blocs ok`)
