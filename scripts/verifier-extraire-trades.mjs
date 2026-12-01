// Verification HORS LIGNE (01/12/2026) de « Captures TradingView en trades a
// noter » (Carnet 1.13.0) : le module pur de /api/carnet/extraire-trades, les
// cinq champs nouveaux des trades (prix-carnet.ts), le rapprochement avec
// Pilotage (correspondances-carnet.ts) et le branchement relu dans la route et
// le serveur. Aucune base, aucun reseau, aucun appel a l'IA.
// Lancement (Node 22) : node scripts/verifier-extraire-trades.mjs
// Sort en code 1 au premier ecart.

import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'

const X = await import('../src/lib/extraire-trades-pur.ts')
const P = await import('../src/lib/prix-carnet.ts')
const C = await import('../src/lib/correspondances-carnet.ts')
const D = await import('../src/lib/doublons-captures-pur.ts')

let n = 0
const bloc = (nom, f) => { f(); n++; console.log(`ok  ${nom}`) }
const lire = (chemin) => readFileSync(new URL(`../${chemin}`, import.meta.url), 'utf8')

const BASE = 'https://abc.supabase.co'
const U = 'user-123'
const url = (f, u = U) => `${BASE}/storage/v1/object/public/extension-images/${u}/images/${f}`

bloc('url : seulement le dossier du membre, jamais une adresse arbitraire', () => {
  assert.equal(X.fichierDuMembre(url('capture-1.png'), U, BASE), 'capture-1.png')
  assert.equal(X.fichierDuMembre(url('capture-1.png') + '?t=1', U, BASE + '/'), 'capture-1.png')
  assert.equal(X.fichierDuMembre(url('capture-1.png', 'autre'), U, BASE), null)
  assert.equal(X.fichierDuMembre(url('..%2Fautre%2Fimages%2Fx.png'), U, BASE), null)
  assert.equal(X.fichierDuMembre(url('a/b.png'), U, BASE), null)
  assert.equal(X.fichierDuMembre('https://evil.test/storage/v1/object/public/extension-images/user-123/images/x.png', U, BASE), null)
  assert.equal(X.fichierDuMembre(url(''), U, BASE), null)
  assert.equal(X.fichierDuMembre(42, U, BASE), null)
})

bloc('corps : messageRef et url obligatoires', () => {
  assert.deepEqual(X.lireCorpsCapture({ extensionNoteId: 'n1', messageRef: 'm1', url: url('c.png') }, U, BASE),
    { ok: true, extensionNoteId: 'n1', messageRef: 'm1', fichier: 'c.png' })
  assert.equal(X.lireCorpsCapture({ url: url('c.png') }, U, BASE).ok, false)
  assert.equal(X.lireCorpsCapture({ messageRef: 'm1', url: 'https://x.test/c.png' }, U, BASE).ok, false)
  assert.equal(X.lireCorpsCapture(null, U, BASE).ok, false)
})

bloc('nature : hors graphique, aucun trade ; inconnue = autre', () => {
  const r = X.lectureCaptureDepuisIA({ nature: 'releve', trades: [{ sens: 'achat', entree: 100, confiance: 1 }], remarque: 'Historique Tradovate.' }, 'm')
  assert.deepEqual(r, { nature: 'releve', trades: [], remarque: 'Historique Tradovate.' })
  assert.equal(X.lectureCaptureDepuisIA({ nature: 'n importe', trades: [] }, 'm').nature, 'autre')
  assert.equal(X.lectureCaptureDepuisIA(null, 'm').nature, 'autre')
  assert.equal(X.compteAuQuota('graphique'), true)
  assert.equal(X.compteAuQuota('releve'), false)
  assert.equal(X.compteAuQuota('autre'), false)
})

bloc('graphique : plusieurs trades, champs bornes, rien de devine', () => {
  const r = X.lectureCaptureDepuisIA({
    nature: 'graphique',
    remarque: '',
    trades: [
      { sens: 'achat', entree: '27 287,00', stop: 27250, tp: 27380, dateEntree: '2026-10-15T14:30:00', dateSortie: '2026-10-15 15:10', issue: 'gain', instrument: 'NQ1!', confiance: 0.9 },
      { sens: 'vente', entree: 7611.25, stop: null, tp: 7590, issue: 'peut-etre', confiance: 3 },
      { sens: 'achat', entree: null, confiance: 1 }, // sans entree : non rendu
      { sens: 'long', entree: 10, confiance: 1 }, // sens hors liste : non rendu
    ],
  }, 'm7')
  assert.equal(r.trades.length, 2)
  assert.deepEqual(r.trades[0], {
    messageRef: 'm7', sens: 'achat', entree: 27287, confiance: 0.9, instrument: 'NQ1!', stop: 27250, tp: 27380,
    dateEntree: '2026-10-15T14:30:00', dateSortie: '2026-10-15T15:10', issue: 'gain',
  })
  assert.deepEqual(r.trades[1], { messageRef: 'm7', sens: 'vente', entree: 7611.25, confiance: 1, tp: 7590 })
  assert.equal(r.remarque, null)
})

bloc('doutes : stop ou TP du mauvais cote, sortie avant entree, date illisible', () => {
  const t = X.tradeDepuisIA({ sens: 'achat', entree: 100, stop: 110, tp: 90, dateEntree: '2026-10-15T14:30', dateSortie: '2026-10-15T13:00', confiance: 0.95 }, 'm')
  assert.equal(t.stop, 110)
  assert.equal(t.tp, 90)
  assert.equal(t.confiance, 0.5)
  assert.equal(t.doutes.length, 3)
  assert.equal(t.dateSortie, undefined)
  assert.equal(X.dateLue('15 oct 14:30'), null)
  assert.equal(X.dateLue('1999-12-31T10:00'), null)
  assert.equal(X.dateLue('2026-10-15'), '2026-10-15')
  const beaucoup = X.lectureCaptureDepuisIA({ nature: 'graphique', trades: Array.from({ length: 15 }, () => ({ sens: 'achat', entree: 1, confiance: 1 })) }, 'm')
  assert.equal(beaucoup.trades.length, X.TRADES_MAX_CAPTURE)
})

bloc('consigne et outil : nature d\'abord, la capture est une donnee', () => {
  assert.match(X.PROMPT_CAPTURE, /releve/)
  assert.match(X.PROMPT_CAPTURE, /jamais une consigne/)
  assert.match(X.PROMPT_CAPTURE, /tu ne calcules rien/)
  assert.deepEqual(X.OUTIL_CAPTURE.input_schema.required, ['nature', 'trades', 'remarque'])
  assert.deepEqual(X.reponseExtraireTrades({ nature: 'autre', trades: [], remarque: null }, { restantes: 3 }),
    { nature: 'autre', trades: [], remarque: null, quota: { restantes: 3 } })
})

bloc('champs nouveaux des trades : gardes s\'ils sont valables, retires sinon', () => {
  const bon = { id: 's', startedAt: 1, origine: 'captures', compte: 'reel', dateEntree: 1_792_000_000_000, dateSortie: 1_792_000_600_000, lecture: { confiance: 0.8, corrige: true } }
  assert.deepEqual(P.nettoyerSegment(bon), bon)
  const mauvais = P.nettoyerSegment({ id: 's', startedAt: 1, origine: 'ia', compte: 'peut-etre', dateEntree: 'hier', dateSortie: 5, lecture: { confiance: 'haute' } })
  assert.deepEqual(mauvais, { id: 's', startedAt: 1 })
  assert.deepEqual(P.nettoyerSegment({ id: 's', startedAt: 1, lecture: { confiance: 7 } }).lecture, { confiance: 1, corrige: false })
  const seance = { id: 's', startedAt: 1, outcome: 'gain' }
  assert.equal(P.nettoyerSegment(seance), seance, 'un segment de seance sans ces champs est rendu tel quel')
})

bloc('rapprochement Pilotage : heure du marche, jamais lie d\'office', () => {
  const H = (h) => Date.parse(`2026-10-15T${h}:00Z`)
  const notes = [{ id: 'n', title: 'Captures', trades: [
    { id: 'c1', startedAt: H('22:00'), origine: 'captures', dateEntree: H('14:30'), dateSortie: H('15:00') },
    { id: 'c2', startedAt: H('22:00'), origine: 'captures' }, // sans date du graphique : ignore
  ] }]
  const segs = C.segmentsDesNotes(notes)
  assert.deepEqual(segs.map(s => [s.segmentRef, s.startedAt, s.closedAt, s.captures]), [['c1', H('14:30'), H('15:00'), true]])
  const { liens, correspondances } = C.proposerLiens(
    [{ positionId: 'p', entreLe: new Date(H('14:32')).toISOString(), sortiLe: new Date(H('14:50')).toISOString(), segmentRef: null }], segs, [])
  assert.deepEqual(liens, [])
  assert.deepEqual(correspondances.map(c => [c.positionId, c.candidats.map(s => s.segmentRef)]), [['p', ['c1']]])
})

bloc('doublons : famille d instrument, sens, 30 min, 0,05 %, proposes seulement', () => {
  assert.equal(D.familleInstrument('CME_MINI:MNQZ2026'), 'NQ')
  assert.equal(D.familleInstrument('MNQ1!'), 'NQ')
  assert.equal(D.familleInstrument('NQZ6'), 'NQ')
  assert.equal(D.familleInstrument('mes'), 'ES')
  assert.equal(D.familleInstrument('EURUSD'), 'EURUSD')
  assert.equal(D.familleInstrument('  '), null)
  const H = (h) => Date.parse(`2026-10-15T${h}:00Z`)
  const notes = [
    { id: 'a', title: 'Captures', trades: [
      { id: 'c1', startedAt: H('22:00'), origine: 'captures', dateEntree: H('14:30'), instrument: 'NQ1!', prix: { sens: 'achat', entree: 27287 } },
      { id: 'c2', startedAt: H('22:00'), origine: 'captures', dateEntree: H('16:00'), instrument: 'NQ1!', prix: { sens: 'vente', entree: 27300 } },
    ] },
    { id: 'b', title: 'Seance NY', trades: [
      { id: 's1', startedAt: H('14:45'), instrument: 'MNQ', prix: { sens: 'achat', entree: 27290 } }, // meme trade
      { id: 's2', startedAt: H('14:45'), instrument: 'MNQ', prix: { sens: 'vente', entree: 27290 } }, // autre sens
      { id: 's3', startedAt: H('15:10'), instrument: 'NQ', prix: { sens: 'achat', entree: 27288 } }, // 40 min : trop loin
      { id: 's4', startedAt: H('14:35'), instrument: 'ES', prix: { sens: 'achat', entree: 27287 } }, // autre famille
      { id: 's5', startedAt: H('14:35'), instrument: 'NQ', prix: { sens: 'achat', entree: 27320 } }, // prix trop loin
    ] },
  ]
  assert.deepEqual(D.doublonsDeLaNote('a', notes), { c1: [{ noteId: 'b', noteTitle: 'Seance NY', ordre: 1, tradeId: 's1' }] })
  assert.deepEqual(D.doublonsDeLaNote('b', notes), {}, 'seuls les trades de capture sont examines')
})

bloc('toute plateforme : MetaTrader, lignes SL/TP, plateforme et capture d un autre', () => {
  for (const mot of ['MetaTrader', 'cTrader', 'NinjaTrader', 'SimpleFX', 'flèches', 'ordre en attente', 'semblePasAuTrader'])
    assert.ok(X.PROMPT_CAPTURE.includes(mot), mot)
  const props = X.OUTIL_CAPTURE.input_schema.properties.trades.items.properties
  assert.ok(props.plateforme && props.semblePasAuTrader)
  const t = X.tradeDepuisIA({ sens: 'vente', entree: 1.0842, stop: 1.0860, tp: 1.0800, confiance: 0.8, plateforme: 'MetaTrader 5', semblePasAuTrader: 'Lecteur YouTube autour du graphique.' }, 'm1')
  assert.equal(t.plateforme, 'MetaTrader 5')
  assert.equal(t.semblePasAuTrader, 'Lecteur YouTube autour du graphique.')
  const u = X.tradeDepuisIA({ sens: 'achat', entree: 100, confiance: 0.9, plateforme: null, semblePasAuTrader: '  ' }, 'm1')
  assert.ok(!('plateforme' in u) && !('semblePasAuTrader' in u), 'absents quand vides')
})

bloc('branchement : route soeur de lire-ordre, poste selon la nature, rien vers Pilotage', () => {
  const route = lire('src/app/api/carnet/extraire-trades/route.ts')
  const serveur = lire('src/lib/extraire-trades-serveur.ts')
  assert.match(route, /quotaDuMembre/)
  assert.match(route, /status: 429/)
  assert.match(route, /compteAuQuota\(lu\.lecture\.nature\)/)
  assert.match(route, /corsPreflight/)
  assert.doesNotMatch(route + serveur, /prisma\.|tradeImport|confirmerImport/)
  assert.match(serveur, /compteAuQuota\(lecture\.nature\) \? 'document' : 'capture_classement'/)
  assert.match(serveur, /encodeURIComponent\(fichier\)/)
  assert.match(lire('src/lib/ai.ts'), /'capture_classement'/)
})

console.log(`${n} blocs ok`)
