// Verification HORS LIGNE (06/12/2026) de l'etude de prix : la logique pure
// (src/lib/etude-prix-pur.ts), l'ordre des 7 blocs, la place des blocs dans la
// note (phrase sous les captures), la relecture d'une etude, les captures
// acceptees, l'exclusion des etudes du calendrier des marches, et le
// branchement des routes. Aucune base touchee.
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import './resoudre-ts.mjs'

const E = await import('../src/lib/etude-prix-pur.ts')
const J = await import('../src/lib/journal-du-jour-pur.ts')
let n = 0
const bloc = (nom, f) => { f(); n++; console.log('ok ', nom) }
const lire = p => readFileSync(new URL('../' + p, import.meta.url), 'utf8')

bloc('les 7 blocs dans l ordre du modele de Brice, termes anglais gardes', () => {
  assert.deepEqual(E.ETAPES_ETUDE.map(e => e.titre), ['3M', '1M', '1W', '1D', 'Market Structure', 'Snapshot News', 'Intraday Session'])
  assert.deepEqual(E.ETAPES_ETUDE.map(e => e.detail), ['3 Month chart', 'Monthly', 'Weekly', 'Daily', 'H4 à H1', 'Le calendrier économique', 'M30 à M1'])
  assert.equal(new Set(E.ETAPES_ETUDE.map(e => e.cle)).size, 7)
  assert.match(E.ETAPES_ETUDE[5].exemple, /Bank holiday, no news/)
  assert.equal(E.CAPTURES_MAX, 3)
})

bloc('place des blocs : captures puis phrase, etape par etape', () => {
  assert.equal(E.ordreBloc('3M', 'capture', 0), 1)
  assert.equal(E.ordreBloc('3M', 'capture', 2), 3)
  assert.equal(E.ordreBloc('3M', 'phrase'), 50)
  assert.equal(E.ordreBloc('intraday', 'capture', 0), 601)
  assert.ok(E.ordreBloc('1M', 'capture', 0) > E.ordreBloc('3M', 'phrase'))
  assert.throws(() => E.ordreBloc('H4', 'phrase'))
  assert.equal(E.idBlocEtude('news', 'phrase'), 'etude-prix:news:phrase')
})

bloc('etape d un bloc : par son identifiant, sinon par sa place', () => {
  assert.deepEqual(E.etapeDuBloc({ extensionMessageId: 'etude-prix:structure:capture', order: 999, type: 'image' }), { cle: 'structure', role: 'capture' })
  // Identifiant perdu (note renumerotee ailleurs) : la place suffit.
  assert.deepEqual(E.etapeDuBloc({ extensionMessageId: null, order: 350, type: 'text' }), { cle: '1D', role: 'phrase' })
  assert.deepEqual(E.etapeDuBloc({ extensionMessageId: null, order: 402, type: 'image' }), { cle: 'structure', role: 'capture' })
  assert.equal(E.etapeDuBloc({ extensionMessageId: null, order: 0, type: 'text' }), null)
  assert.equal(E.etapeDuBloc({ extensionMessageId: 'etude-prix:H4:phrase', order: 3, type: 'text' }), null)
  assert.equal(E.etapeDuBloc({ extensionMessageId: null, order: 750, type: 'text' }), null)
})

bloc('marche saisi, titre et relecture du marche', () => {
  assert.equal(E.marcheSaisi(' nq '), 'NQ')
  assert.equal(E.marcheSaisi('eur/usd'), 'EUR/USD')
  assert.equal(E.marcheSaisi(''), null)
  assert.equal(E.marcheSaisi('Sans marché'), null)
  assert.equal(E.marcheSaisi('<script>'), null)
  assert.equal(E.marcheSaisi('X'.repeat(30)), null)
  assert.equal(E.titreEtude('2026-12-06', 'NQ'), 'Étude de prix NQ du 06/12/2026')
  assert.equal(E.titreEtude('2026-12-06', null), 'Étude de prix du 06/12/2026')
  assert.equal(E.marcheDuTitre('Étude de prix NQ du 06/12/2026'), 'NQ')
  assert.equal(E.marcheDuTitre('Étude de prix du 06/12/2026'), null)
  assert.equal(J.jourParis(E.instantEtude('2026-12-06')), '2026-12-06')
  assert.equal(J.jourParis(E.instantEtude('2026-06-30')), '2026-06-30')
})

bloc('phrase : HTML de bloc echappe, relue en texte', () => {
  assert.equal(E.phraseEnHtml('  '), '')
  assert.equal(E.phraseEnHtml('Bank holiday, no news'), '<p>Bank holiday, no news</p>')
  assert.equal(E.phraseEnHtml('a < b & "c"\nligne'), '<p>a &lt; b &amp; &quot;c&quot;<br>ligne</p>')
  assert.equal(E.texteDeHtml(E.phraseEnHtml('a < b & "c"\nligne')), 'a < b & "c"\nligne')
  assert.equal(E.phraseEnHtml('x'.repeat(2000)).length, '<p></p>'.length + E.PHRASE_MAX)
})

bloc('relecture d une etude : 7 etapes, vides gardees, phrase sous les captures', () => {
  const note = {
    id: 'n1', title: 'Étude de prix NQ du 06/12/2026', createdAt: '2026-12-06T12:00:00.000Z', firstSyncAt: '2026-12-06T18:00:00.000Z',
    messages: [
      { id: 'p1', type: 'text', content: '<p>Range depuis 3 mois</p>', order: 50, extensionMessageId: 'etude-prix:3M:phrase' },
      { id: 'c1', type: 'image', content: 'https://x/1.png', order: 1, extensionMessageId: 'etude-prix:3M:capture' },
      { id: 'c2', type: 'image', content: 'https://x/2.png', order: 2, extensionMessageId: 'etude-prix:3M:capture' },
      { id: 'c3', type: 'image', content: 'https://x/n.png', order: 501, extensionMessageId: 'etude-prix:news:capture' },
      { id: 'v', type: 'text', content: '   ', order: 150, extensionMessageId: 'etude-prix:1M:phrase' },
      { id: 'hors', type: 'text', content: '<p>autre</p>', order: 7, extensionMessageId: null },
    ],
  }
  const e = E.lireEtude(note)
  assert.equal(e.jour, '2026-12-06')
  assert.equal(e.marche, 'NQ')
  assert.equal(e.etapes.length, 7)
  assert.deepEqual(e.etapes.map(x => x.numero), [1, 2, 3, 4, 5, 6, 7])
  assert.equal(e.etapes[0].phrase, 'Range depuis 3 mois')
  assert.deepEqual(e.etapes[0].captures.map(c => c.id), ['c1', 'c2'])
  assert.equal(e.etapes[1].phrase, '')
  assert.equal(e.etapes[1].phraseId, null)
  assert.deepEqual(e.etapes[5].captures.map(c => c.url), ['https://x/n.png'])
  assert.equal(e.remplies, 2)
  assert.deepEqual(E.resumeEtude(e), { id: 'n1', jour: '2026-12-06', marche: 'NQ', remplies: 2, total: 7 })
  // Place de la prochaine capture : 3 puis plus rien a 3 captures.
  assert.equal(E.placeCapture(e, '3M', note.messages.map(m => m.order)), 3)
  const plein = { ...e, etapes: e.etapes.map((x, i) => (i === 0 ? { ...x, captures: [...x.captures, { id: 'c9', url: 'u' }] } : x)) }
  assert.equal(E.placeCapture(plein, '3M', [1, 2, 3]), null)
  assert.equal(E.placeCapture(e, 'inconnue', []), null)
})

bloc('capture acceptee : seulement une image du membre dans le stockage du Journal', () => {
  const base = 'https://abc.supabase.co'
  const ok = `${base}/storage/v1/object/public/extension-images/u1/images/etude-prix-3M-1765000000000.png`
  assert.equal(E.captureAcceptee(ok, base + '/', 'u1'), true)
  assert.equal(E.captureAcceptee(ok, base, 'u2'), false)
  assert.equal(E.captureAcceptee('https://ailleurs.com/x.png', base, 'u1'), false)
  assert.equal(E.captureAcceptee(`${base}/storage/v1/object/public/extension-images/u1/images/../u2/images/a.png`, base, 'u1'), false)
  assert.equal(E.captureAcceptee(`${base}/storage/v1/object/public/extension-images/u1/images/a.png?x=1`, base, 'u1'), false)
  assert.equal(E.captureAcceptee(ok, '', 'u1'), false)
  assert.equal(E.nomCapture('3M', 5, 'image/png'), 'etude-prix-3M-5.png')
  assert.equal(E.nomCapture('structure', 5, 'image/jpeg'), 'etude-prix-structure-5.jpg')
})

bloc('le calendrier des marches ignore les notes d etude', () => {
  const msg = (id, type, content, order) => ({ id, type, content, order, rangement: null })
  const notes = [
    { id: 'a', title: 'EURUSD 1,08 ▲ +0.1%', sourceUrl: 'https://fr.tradingview.com/chart/x/', createdAt: '2026-12-06T09:00:00Z', firstSyncAt: '2026-12-06T09:00:00Z', trades: null, messages: [msg('m1', 'text', 'biais', 0)] },
    { id: 'e', title: 'Étude de prix du 06/12/2026', source: 'etude-prix', sourceUrl: null, createdAt: '2026-12-06T12:00:00Z', firstSyncAt: '2026-12-06T12:00:00Z', trades: null, messages: [msg('m2', 'text', '<p>Range</p>', 50)] },
  ]
  const jours = J.regrouperParJour(notes)
  assert.deepEqual(jours.get('2026-12-06').map(m => m.marche), ['EURUSD'])
  assert.equal(J.analyseTopDown(notes, '2026-12-06', 'Sans marché').groupes.length, 0)
  assert.equal(E.SOURCE_ETUDE, J.SOURCE_ETUDE)
})

bloc('branchement : routes, panneau, aucune migration', () => {
  const route = lire('src/app/api/journal/etude/route.ts')
  for (const m of ['GET', 'POST', 'PATCH', 'DELETE']) assert.match(route, new RegExp(`export async function ${m}\\(`))
  assert.match(route, /captureAcceptee\(/)
  assert.match(lire('src/app/api/journal/jour/route.ts'), /lireEtudesPeriode\(userId, depuis, jusqu\)/)
  const serveur = lire('src/lib/etude-prix-serveur.ts')
  assert.match(serveur, /source: SOURCE_ETUDE/)
  assert.doesNotMatch(serveur, /\$executeRaw|\$queryRaw/)
  const vue = lire('src/components/journal-du-jour/JournalDuJour.tsx')
  assert.match(vue, /Lancer l&apos;étude de prix/)
  assert.match(vue, /<PanneauEtude /)
  const panneau = lire('src/components/journal-du-jour/EtudePrix.tsx')
  // La phrase vient apres les captures dans le bloc.
  assert.ok(panneau.indexOf('<textarea') > panneau.indexOf('etape.captures.map('))
  for (const f of ['src/lib/etude-prix-pur.ts', 'src/components/journal-du-jour/EtudePrix.tsx', 'src/app/api/journal/etude/route.ts', 'src/lib/etude-prix-serveur.ts']) {
    assert.doesNotMatch(lire(f), /—/, `tiret cadratin dans ${f}`)
  }
})

console.log(`\n${n} blocs verifies.`)
