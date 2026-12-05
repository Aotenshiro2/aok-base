// Verification HORS LIGNE (04/12/2026) du journal du jour : la logique pure
// (src/lib/journal-du-jour-pur.ts), regroupement par jour et marche, ordre des
// UT, groupe « Sans UT », rangement garde et rendu au Carnet, la migration en
// fichier et le branchement des routes. Aucune base touchee.
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import './resoudre-ts.mjs'

const J = await import('../src/lib/journal-du-jour-pur.ts')
let n = 0
const bloc = (nom, f) => { f(); n++; console.log('ok ', nom) }
const lire = p => readFileSync(new URL('../' + p, import.meta.url), 'utf8')

const msg = (id, type, content, order, rangement = null) => ({ id, type, content, order, rangement })
const note = (id, title, createdAt, messages, extra = {}) =>
  ({ id, title, sourceUrl: 'https://fr.tradingview.com/chart/abc/', createdAt, firstSyncAt: createdAt ?? '2026-12-04T08:00:00Z', trades: null, messages, ...extra })

bloc('rangement lu du Carnet : capture d UT, ligne sous un bandeau, bloc ordinaire', () => {
  const capture = { id: 'a', type: 'image', content: 'https://x/a.jpg', tags: [], captureUT: true, uniteTemps: '4h', etapeRoutine: 'Structure', metadata: { alt: 'UT H4, EURUSD, 09:40', sourceUrl: 'https://tv' } }
  assert.deepEqual(J.lireRangement(capture), { captureUT: true, uniteTemps: '4h', etapeRoutine: 'Structure', metadata: { alt: 'UT H4, EURUSD, 09:40', sourceUrl: 'https://tv' } })
  const ligne = { id: 'b', type: 'text', content: '<p>Biais haussier</p>', captureUT: true, uniteTemps: 'D', metadata: { ligneUT: true } }
  assert.deepEqual(J.lireRangement(ligne), { captureUT: true, uniteTemps: 'D', metadata: { ligneUT: true } })
  assert.equal(J.lireRangement({ id: 'c', type: 'text', content: 'x', tags: ['FVG'] }), null)
  assert.equal(J.lireRangement(null), null)
  // Disposition illisible : captureUT sans UT, gardee (null) pour que le Carnet la remette sur sa planche.
  assert.deepEqual(J.lireRangement({ captureUT: true, uniteTemps: null }), { captureUT: true, uniteTemps: null })
  // Valeurs inconnues ou mal typees ignorees.
  assert.equal(J.lireRangement({ uniteTemps: 'beaucoup trop long', actionPosition: 'vente', auto: 'ouverture', metadata: [] }), null)
  assert.deepEqual(J.lireRangement({ actionPosition: 'tp' }), { actionPosition: 'tp' })
  assert.deepEqual(J.lireRangement({ auto: 'cloture' }), { auto: 'cloture' })
})

bloc('aller-retour vers le Carnet : tous les champs, absents compris, forme exacte', () => {
  const cas = [
    { captureUT: true, uniteTemps: '15m', etapeRoutine: 'Entree', actionPosition: 'ouverture', auto: 'lancement',
      metadata: { ligneUT: true, alt: 'UT M15, NQ1!, 10:02', sourceUrl: 'https://fr.tradingview.com/chart/x/', sourceTitle: 'NQ1! 21 345', dimensions: { width: 1280, height: 720 }, bloc: 'points-cles', autreCle: 3 } },
    { auto: 'cloture', metadata: { sourceUrl: 'https://tv', dimensions: { width: 10, height: 20 } } },
    { actionPosition: 'stop' },
    { metadata: { bloc: 'resume' } },
    { captureUT: true, uniteTemps: null },
  ]
  for (const envoye of cas) {
    const enBase = JSON.parse(JSON.stringify(J.lireRangement({ id: 'x', type: 'image', content: 'u', tags: ['FVG'], ...envoye })))
    assert.deepEqual(J.rangementVersCarnet(J.rangementEnBase(enBase)), envoye)
  }
  // Un bloc sans aucun de ces champs : rien garde, rien ajoute au retour.
  assert.equal(J.lireRangement({ id: 'y', type: 'text', content: 'x', tags: [] }), null)
  assert.deepEqual(J.rangementVersCarnet(null), {})
})

bloc('metadata borne : enorme = reduit aux cles connues, image en data: jamais gardee', () => {
  const gros = { alt: 'UT H1, ES1!, 11:00', sourceUrl: 'https://tv', dimensions: { width: 1, height: 2 }, bloc: 'resume', ligneUT: true, apercu: 'x'.repeat(10_000) }
  assert.deepEqual(J.bornerMetadata(gros), { ligneUT: true, alt: 'UT H1, ES1!, 11:00', sourceUrl: 'https://tv', dimensions: { width: 1, height: 2 }, bloc: 'resume' })
  assert.equal(J.bornerMetadata({ sourceUrl: 'data:image/png;base64,' + 'A'.repeat(10_000) }), null)
  assert.equal(J.bornerMetadata({ inconnu: 'x'.repeat(10_000) }), null)
  assert.equal(J.bornerMetadata({}), null)
  const r = J.lireRangement({ captureUT: true, uniteTemps: '1h', metadata: gros })
  assert.ok(new TextEncoder().encode(JSON.stringify(r)).length < J.METADATA_MAX_OCTETS)
})

bloc('UT : noms et ordre du top-down, de la plus grande a la plus petite', () => {
  assert.equal(J.nomUT('4h'), 'H4')
  assert.equal(J.nomUT('D'), 'D1')
  assert.equal(J.nomUT('3M'), 'MN3')
  assert.equal(J.nomUT('15m'), 'M15')
  assert.equal(J.nomUT('n importe'), null)
  const triees = ['15m', 'D', '3M', null, '4h', '1m', 'W', '1h', '30m'].sort(J.comparerUT)
  assert.deepEqual(triees, ['3M', 'W', 'D', '4h', '1h', '30m', '15m', '1m', null])
  assert.equal(J.familleUT('4h'), 'heures')
  assert.equal(J.familleUT('W'), 'semaine')
})

bloc('marche d une note : titre TradingView, adresse, trades', () => {
  assert.equal(J.marcheDeNote({ title: 'EURUSD 1,08156 ▼ −0.19% Trading (Main)', sourceUrl: 'https://fr.tradingview.com/chart/x/', trades: null }), 'EURUSD')
  assert.equal(J.marcheDeNote({ title: 'MES1! - Graphique 12 mois', sourceUrl: 'https://fr.tradingview.com/chart/x/?symbol=CME_MINI%3AMNQ1%21', trades: null }), 'ES')
  assert.equal(J.marcheDeNote({ title: '📅 03/12/2026 21:36:24 • 🌐 NASDAQ 27 605,0 ▲ +1.6', sourceUrl: 'https://fr.tradingview.com/chart/x/', trades: null }), 'NASDAQ')
  assert.equal(J.marcheDeNote({ title: 'Ma note libre', sourceUrl: 'https://fr.tradingview.com/chart/x/?symbol=CME_MINI%3AMNQ1%21', trades: null }), 'NQ')
  assert.equal(J.marcheDeNote({ title: 'Live du mardi', sourceUrl: 'https://www.youtube.com/watch?v=1', trades: [{ instrument: 'GOLD' }, { instrument: 'EURUSD' }, { instrument: 'EURUSD' }] }), 'EURUSD')
  assert.equal(J.marcheDeNote({ title: 'Live du mardi', sourceUrl: null, trades: null }), null)
  // Une date en tete de titre n'est pas un marche.
  assert.equal(J.marcheDeNote({ title: '20261116 - plan du jour', sourceUrl: 'https://fr.tradingview.com/chart/x/', trades: null }), null)
  // Un titre hors TradingView n'est pas lu comme un symbole.
  assert.equal(J.marcheDeNote({ title: 'AB 12 conseils', sourceUrl: 'https://blog.example/x', trades: null }), null)
})

const H4 = { captureUT: true, uniteTemps: '4h', metadata: { alt: 'UT H4, EURUSD, 09:40' } }
const D1 = { captureUT: true, uniteTemps: 'D', metadata: { alt: 'UT D1, EURUSD, 09:38' } }
const M5 = { captureUT: true, uniteTemps: '5m', metadata: { alt: 'UT M5, EURUSD, 09:45' } }
const DXY = { captureUT: true, uniteTemps: '1h', metadata: { alt: 'UT H1, DXY, 09:50' } }
const NOTES = [
  // 23 h 30 UTC le 03/12 = 00 h 30 a Paris le 04/12.
  note('n1', 'EURUSD 1,08 ▲ Trading', '2026-12-03T23:30:00Z', [
    msg('m1', 'meta', '📅 04/12/2026 • EURUSD', 0),
    msg('m2', 'image', 'https://x/h4.jpg', 1, H4),
    msg('m3', 'image', 'https://x/m5.jpg', 2, M5),
    msg('m4', 'image', 'https://x/d1.jpg', 3, D1),
    msg('m5', 'text', '<p>Biais haussier en D1</p>', 4, { captureUT: true, uniteTemps: 'D', ligneUT: true }),
    msg('m6', 'image', 'https://x/libre.jpg', 5),
    msg('m7', 'text', '<p>News a 14 h 30</p>', 6),
    msg('m8', 'image', 'https://x/dxy.jpg', 7, DXY),
    msg('m9', 'text', '   ', 8),
  ]),
  note('n2', 'EURUSD 1,09 ▼ Trading', '2026-12-04T15:00:00Z', [msg('p1', 'image', 'https://x/h4b.jpg', 0, H4)]),
  note('n3', 'Live du soir', '2026-12-05T18:00:00Z', [msg('q1', 'text', '<p>Rien a signaler</p>', 0)], { sourceUrl: null }),
  note('n4', 'Vide', '2026-12-05T19:00:00Z', [msg('r1', 'meta', '📅 meta seule', 0)], { sourceUrl: null }),
]

bloc('regroupement par jour (heure de Paris) et par marche, « Sans marche » en dernier', () => {
  const parJour = J.regrouperParJour(NOTES)
  assert.deepEqual([...parJour.keys()], ['2026-12-04', '2026-12-05'])
  const j4 = parJour.get('2026-12-04')
  assert.deepEqual(j4.map(m => m.marche), ['DXY', 'EURUSD'])
  const eur = j4.find(m => m.marche === 'EURUSD')
  assert.deepEqual({ captures: eur.captures, capturesUT: eur.capturesUT, textes: eur.textes, notes: eur.notes }, { captures: 5, capturesUT: 4, textes: 2, notes: 2 })
  const dxy = j4.find(m => m.marche === 'DXY')
  assert.deepEqual({ captures: dxy.captures, notes: dxy.notes }, { captures: 1, notes: 1 })
  // La note qui n'a que de la meta ne fait pas apparaitre de marche.
  assert.deepEqual(parJour.get('2026-12-05').map(m => m.marche), [J.SANS_MARCHE])
})

bloc('analyse top-down : UT de la plus grande a la plus petite, « Sans UT » a la fin', () => {
  const a = J.analyseTopDown(NOTES, '2026-12-04', 'EURUSD')
  assert.deepEqual(a.groupes.map(g => g.nom), ['D1', 'H4', 'M5', J.NOM_SANS_UT])
  const d1 = a.groupes[0]
  assert.deepEqual(d1.images.map(i => i.id), ['m4'])
  assert.deepEqual(d1.textes.map(t => t.id), ['m5'])
  assert.equal(d1.couleur, J.COULEUR_FAMILLE.jour)
  // Deux notes du meme jour : les captures H4 sous le meme bandeau, la plus ancienne d'abord.
  assert.deepEqual(a.groupes[1].images.map(i => i.id), ['m2', 'p1'])
  const sans = a.groupes.at(-1)
  assert.equal(sans.cle, '')
  assert.deepEqual(sans.images.map(i => i.id), ['m6'])
  assert.deepEqual(sans.textes.map(t => t.id), ['m7'])
  assert.equal(sans.couleur, J.COULEUR_FAMILLE.sans)
  assert.deepEqual(a.notes.map(x => x.id), ['n1', 'n2'])
  // Le DXY capture dans la note EURUSD part dans l'analyse du DXY, pas dans celle de l'EURUSD.
  const dxy = J.analyseTopDown(NOTES, '2026-12-04', 'DXY')
  assert.deepEqual(dxy.groupes.map(g => g.nom), ['H1'])
  assert.deepEqual(dxy.notes.map(x => x.id), ['n1'])
})

bloc('analyse sans aucun rangement (colonne absente) : tout va dans « Sans UT »', () => {
  const nus = NOTES.map(n => ({ ...n, messages: n.messages.map(m => ({ ...m, rangement: null })) }))
  const a = J.analyseTopDown(nus, '2026-12-04', 'EURUSD')
  assert.deepEqual(a.groupes.map(g => g.nom), [J.NOM_SANS_UT])
  assert.equal(a.groupes[0].images.length, 6)
})

bloc('calendrier : semaines du mois (lundi d abord), semaine d un jour', () => {
  const dec = J.semainesDuMois('2026-12-04')
  assert.equal(dec[0][0], '2026-11-30')
  assert.equal(dec.at(-1)[6], '2027-01-03')
  assert.equal(dec.length, 5)
  assert.deepEqual(J.joursDeLaSemaine('2026-12-06'), ['2026-11-30', '2026-12-01', '2026-12-02', '2026-12-03', '2026-12-04', '2026-12-05', '2026-12-06'])
  assert.equal(J.decalerJour('2026-12-31', 1), '2027-01-01')
  assert.equal(J.jourParis('2026-12-03T23:30:00Z'), '2026-12-04')
  assert.equal(J.jourParis('2026-07-01T21:59:00Z'), '2026-07-01')
  assert.equal(J.jourParis('pas une date'), null)
})

bloc('case « Complete » : cle par jour, bascule sans doublon, valeur relue', () => {
  assert.equal(J.cleComplete('2026-12-04'), 'jour-2026-12-04')
  assert.deepEqual(J.basculerComplete(['EURUSD'], 'DXY', true), ['EURUSD', 'DXY'])
  assert.deepEqual(J.basculerComplete(['EURUSD', 'DXY'], 'DXY', true), ['EURUSD', 'DXY'])
  assert.deepEqual(J.basculerComplete(['EURUSD', 'DXY'], 'EURUSD', false), ['DXY'])
  assert.deepEqual(J.marchesCompletes({ libelle: 'x', valeur: ['EURUSD', 'EURUSD', 3, ''] }), ['EURUSD'])
  assert.deepEqual(J.marchesCompletes(null), [])
  assert.match(J.libelleComplete('2026-12-04'), /04\/12\/2026/)
})

bloc('table ou colonne absente reconnue (42P01, 42703, P2021)', () => {
  assert.equal(J.estAbsente({ message: 'column "rangement" does not exist' }, 'rangement'), true)
  assert.equal(J.estAbsente({ message: 'relation "MemoireMembre" does not exist' }, 'MemoireMembre'), true)
  assert.equal(J.estAbsente({ code: 'P2021', message: 'x' }, 'MemoireMembre'), true)
  assert.equal(J.estAbsente({ message: 'timeout' }, 'rangement'), false)
  assert.equal(J.estAbsente(null, 'rangement'), false)
})

bloc('migration en fichier, colonne hors schema Prisma, routes branchees', () => {
  const sql = lire('prisma/migrations-manual/20261204230000_message_rangement.sql')
  assert.match(sql, /ALTER TABLE "Message" ADD COLUMN IF NOT EXISTS "rangement" JSONB/)
  const schema = lire('prisma/schema.prisma')
  const modele = schema.slice(schema.indexOf('model Message {'), schema.indexOf('}', schema.indexOf('model Message {')))
  assert.doesNotMatch(modele, /rangement/, 'la colonne ne doit pas entrer au schema avant la migration')
  const notes = lire('src/app/api/notes/route.ts')
  assert.match(notes, /ecrireRangements\(note\.id/)
  assert.match(notes, /rangementVersCarnet\(/)
  assert.match(notes, /x-extension-source/)
  const jour = lire('src/app/api/journal/jour/route.ts')
  assert.match(jour, /status: 503/)
})

console.log(`\n${n} blocs verifies`)
