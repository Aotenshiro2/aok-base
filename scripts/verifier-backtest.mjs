// Verification HORS LIGNE (07/12/2026) de la serie de backtest par concept
// (lot 2) : la logique pure (src/lib/backtest-pur.ts), la place des blocs dans
// la note, la relecture d'une serie (journees, verdicts, variante 5 min / 1 min),
// les reglages dans Note.cours (sans adresse, donc ignores par lireCours), les
// legendes de la galerie du concept, l'exclusion du pull du Carnet et du
// calendrier, et le branchement de la page du concept. Aucune base touchee.
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import './resoudre-ts.mjs'

const B = await import('../src/lib/backtest-pur.ts')
const C = await import('../src/lib/cours-pur.ts')
const J = await import('../src/lib/journal-du-jour-pur.ts')
let n = 0
const bloc = (nom, f) => { f(); n++; console.log('ok ', nom) }
const lire = p => readFileSync(new URL('../' + p, import.meta.url), 'utf8')

const URL_IMG = k => `https://x.supabase.co/storage/v1/object/public/extension-images/u1/images/backtest-${k}.png`
const msg = (id, type, content, order, ext = null) => ({ id, type, content, order, extensionMessageId: ext })

bloc('source, unites par defaut, bornes', () => {
  assert.equal(B.SOURCE_BACKTEST, 'backtest')
  assert.equal(B.UNITE_DEFAUT, '5 min')
  assert.equal(B.UNITE_VARIANTE_DEFAUT, '1 min')
  assert.ok(B.JOURS_MAX >= 14, 'Brice fait 12 a 14 journees par concept')
  assert.ok(B.VERDICTS_PROPOSES.includes('No trade'))
})

bloc('place des blocs : en-tete, journees, variante, comparaison a la fin', () => {
  assert.equal(B.ordreBlocJour(1, 0, 'capture'), 101)
  assert.equal(B.ordreBlocJour(1, 0, 'verdict'), 140)
  assert.equal(B.ordreBlocJour(1, 0, 'lien'), 145)
  assert.equal(B.ordreBlocJour(1, 1, 'capture'), 151)
  assert.equal(B.ordreBlocJour(12, 1, 'verdict'), 1290)
  assert.ok(B.ordreBlocJour(B.JOURS_MAX, 1, 'lien') < B.BLOCS_TEXTE.comparaison)
  assert.ok(B.BLOCS_TEXTE.notes < B.ordreBlocJour(1, 0, 'capture'))
  assert.throws(() => B.ordreBlocJour(0, 0, 'capture'))
  assert.throws(() => B.ordreBlocJour(B.JOURS_MAX + 1, 0, 'capture'))
})

bloc('bloc d un message : par identifiant, sinon par place et type', () => {
  assert.deepEqual(B.blocDuMessage({ extensionMessageId: 'backtest:j3u1:verdict', order: 0, type: 'text' }), { type: 'jour', jour: 3, u: 1, role: 'verdict' })
  assert.deepEqual(B.blocDuMessage({ extensionMessageId: 'backtest:j3u0:capture', order: 0, type: 'image' }), { type: 'jour', jour: 3, u: 0, role: 'capture' })
  assert.equal(B.blocDuMessage({ extensionMessageId: 'backtest:j3u0:capture', order: 0, type: 'text' }), null)
  assert.equal(B.blocDuMessage({ extensionMessageId: 'backtest:j99u0:verdict', order: 0, type: 'text' }), null)
  assert.deepEqual(B.blocDuMessage({ extensionMessageId: 'backtest:notes:texte', order: 0, type: 'text' }), { type: 'texte', cle: 'notes' })
  assert.equal(B.blocDuMessage({ extensionMessageId: 'backtest:video:texte', order: 0, type: 'text' }), null)
  assert.deepEqual(B.blocDuMessage({ order: 252, type: 'image' }), { type: 'jour', jour: 2, u: 1, role: 'capture' })
  assert.deepEqual(B.blocDuMessage({ order: 240, type: 'text' }), { type: 'jour', jour: 2, u: 0, role: 'verdict' })
  assert.deepEqual(B.blocDuMessage({ order: 9000, type: 'text' }), { type: 'texte', cle: 'comparaison' })
  assert.equal(B.blocDuMessage({ order: 40, type: 'text' }), null)
  assert.equal(B.blocDuMessage({ order: 7, type: 'text' }), null)
})

const note = {
  id: 'n1', title: 'Backtest 13:30 Swing',
  cours: B.coursDeLaSerie('tag-1', '13:30 Swing', ['5 min', '1 min']),
  messages: [
    msg('m-notes', 'text', '<p>Notes : 13h30 NY, le swing de la session</p>', 1, 'backtest:notes:texte'),
    msg('c2', 'image', URL_IMG('2'), 201, 'backtest:j2u0:capture'),
    msg('v2', 'text', '<p>No trade</p>', 240, 'backtest:j2u0:verdict'),
    msg('c1', 'image', URL_IMG('1'), 101, 'backtest:j1u0:capture'),
    msg('v1', 'text', '<p>Facilement repérable, grosse chasse du swing</p>', 140, 'backtest:j1u0:verdict'),
    msg('l1', 'text', '<p><a href="https://www.tradingview.com/x/abc/">https://www.tradingview.com/x/abc/</a></p>', 145, 'backtest:j1u0:lien'),
    msg('c1b', 'image', URL_IMG('1b'), 151, 'backtest:j1u1:capture'),
    msg('v1b', 'text', '<p>Plus net en 1 min</p>', 190, 'backtest:j1u1:verdict'),
    msg('vide', 'text', '   ', 340, 'backtest:j3u0:verdict'),
    msg('cmp', 'text', '<p>La 1 min montre le displacement</p>', 9000, 'backtest:comparaison:texte'),
  ],
}

bloc('relecture : journees dans l ordre, une image = une journee, la variante sur la meme journee', () => {
  const s = B.lireSerie(note)
  assert.equal(s.tagId, 'tag-1')
  assert.equal(s.concept, '13:30 Swing')
  assert.deepEqual(s.unites, ['5 min', '1 min'])
  assert.deepEqual(s.jours.map(j => j.numero), [1, 2], 'la journee 3 n a qu un bloc vide : absente')
  const j1 = s.jours[0]
  assert.deepEqual(j1.cases[0].captures.map(c => c.id), ['c1'])
  assert.equal(j1.cases[0].verdict, 'Facilement repérable, grosse chasse du swing')
  assert.equal(j1.cases[0].lien, 'https://www.tradingview.com/x/abc/')
  assert.deepEqual(j1.cases[1].captures.map(c => c.id), ['c1b'])
  assert.equal(j1.cases[1].verdict, 'Plus net en 1 min')
  assert.equal(s.jours[1].cases[0].verdict, 'No trade', 'le jour sans trade est garde')
  assert.equal(s.notes.texte, 'Notes : 13h30 NY, le swing de la session')
  assert.equal(s.comparaison.texte, 'La 1 min montre le displacement')
  assert.equal(B.prochainJour(s), 3)
  const r = B.resumeSerie(s)
  assert.equal(r.jours, 2)
  assert.equal(r.apercu, URL_IMG('1'))
})

bloc('pas de score, pas de R, pas de stats : le resume ne compte que les journees', () => {
  const r = B.resumeSerie(B.lireSerie(note))
  assert.deepEqual(Object.keys(r).sort(), ['apercu', 'id', 'jours', 'tagId', 'titre', 'unites'])
})

bloc('reglages : unites controlees, Note.cours sans adresse (lireCours le refuse)', () => {
  assert.deepEqual(B.unitesSaisies(['5 min']), ['5 min'])
  assert.deepEqual(B.unitesSaisies(['5 min', '1 min']), ['5 min', '1 min'])
  assert.equal(B.unitesSaisies(['5 min', '5 min']), null)
  assert.equal(B.unitesSaisies(['7 min']), null)
  assert.equal(B.unitesSaisies([]), null)
  assert.equal(B.unitesSaisies(['1 min', '5 min', '15 min']), null)
  assert.deepEqual(B.reglagesDuCours(null).unites, ['5 min'])
  assert.equal(B.reglagesDuCours({ backtest: { tagId: '../x' } }).tagId, null)
  const cours = B.coursDeLaSerie('tag-1', 'Power of 3')
  assert.equal(JSON.stringify(cours).includes('adresse'), false)
  assert.equal(C.lireCours(cours), null)
  assert.equal(B.titreSerie('Power of 3'), 'Backtest Power of 3')
})

bloc('ecritures : verdict court sur une ligne, lien http(s) seulement, vide = retirer', () => {
  const v = B.ecritureJour(4, 1, 'verdict', '  No displacement,\n No trade  ')
  assert.deepEqual(v, { ordre: 490, html: '<p>No displacement, No trade</p>', idExt: 'backtest:j4u1:verdict' })
  assert.equal(B.ecritureJour(4, 0, 'verdict', 'x'.repeat(900)).html.length, '<p></p>'.length + B.VERDICT_MAX)
  assert.equal(B.ecritureJour(4, 0, 'lien', 'javascript:alert(1)'), null)
  assert.equal(B.ecritureJour(4, 0, 'lien', '').html, '')
  assert.equal(B.ecritureJour(0, 0, 'verdict', 'x'), null)
  assert.equal(B.ecritureJour(4, 2, 'verdict', 'x'), null)
  assert.equal(B.ecritureJour(4, 0, 'capture', 'x'), null)
  assert.equal(B.ecritureTexte('notes', '<b>a</b>\nb').html, '<p>&lt;b&gt;a&lt;/b&gt;<br>b</p>')
  assert.equal(B.ecritureTexte('video', 'pas un lien'), null)
  assert.equal(B.ecritureTexte('inconnu', 'x'), null)
  assert.equal(B.ecritureTexte('notes', 'x'.repeat(3000)).html.length, '<p></p>'.length + 3000, 'les notes du cours passent 1000 caracteres')
})

bloc('captures : place libre, 3 au plus par journee et par unite, nom de fichier', () => {
  const s = B.lireSerie(note)
  const pris = note.messages.map(m => m.order)
  assert.equal(B.placeCapture(s, 1, 0, pris), 102)
  assert.equal(B.placeCapture(s, 3, 0, pris), 301)
  assert.equal(B.placeCapture(s, 0, 0, pris), null)
  const pleine = B.lireSerie({ ...note, messages: [1, 2, 3].map(k => msg(`p${k}`, 'image', URL_IMG(k), 100 + k, 'backtest:j1u0:capture')) })
  assert.equal(B.placeCapture(pleine, 1, 0, [101, 102, 103]), null)
  assert.equal(B.placeCapture(pleine, 1, 1, [101, 102, 103]), 151)
  assert.equal(B.nomCaptureBacktest(4, 1, 1700000000000, 'image/png'), 'backtest-j4u1-1700000000000.png')
  assert.ok(B.captureDeLaSerie(s, 'c1b'))
  assert.ok(!B.captureDeLaSerie(s, 'v1'))
})

bloc('galerie du concept : legende journee, unite, verdict ; adresse de la serie', () => {
  const l = B.legendesDeLaSerie(B.lireSerie(note))
  assert.equal(l.get('c1'), '1 · 5 min · Facilement repérable, grosse chasse du swing')
  assert.equal(l.get('c1b'), '1 · 1 min · Plus net en 1 min')
  assert.equal(l.get('c2'), '2 · 5 min · No trade')
  assert.equal(l.size, 3)
  assert.equal(B.lienSerie('tag-1', 'n1'), '/concepts/tag-1/backtest/n1')
})

bloc('exclusions : hors du pull du Carnet et du calendrier des marches', () => {
  assert.equal(J.SOURCE_BACKTEST, 'backtest')
  assert.match(lire('src/app/api/notes/route.ts'), /notIn: \['etude-prix', 'devoir', 'backtest'(, '[a-z-]+')*\]/)
  const jdj = lire('src/lib/journal-du-jour-pur.ts')
  assert.match(jdj, /HORS_CALENDRIER[^\n]*SOURCE_BACKTEST/)
  assert.equal((jdj.match(/horsCalendrier\(n\.source\)/g) ?? []).length, 2)
})

bloc('branchement : la capture porte le tag du concept, la page du concept lit les series', () => {
  const serveur = lire('src/lib/backtest-serveur.ts')
  assert.match(serveur, /tags: \{ create: \{ tagId: tag\.id \} \}/)
  assert.match(serveur, /prisma\.tag\.findFirst\(\{ where: \{ id: s\.tagId, userId \}/)
  const page = lire('src/app/concepts/[tagId]/page.tsx')
  assert.match(page, /seriesDuConcept\(userId, tag\.id\)/)
  assert.match(page, /capturesDesSeries\(userId, idsSeries\)/)
  const etude = lire('src/components/ConceptStudy.tsx')
  assert.match(etude, /<BacktestsDuConcept tagId=\{tag\.id\}/)
  assert.match(etude, /id="galerie"/)
  const route = lire('src/app/api/concepts/backtest/route.ts')
  assert.match(route, /captureAcceptee\(/)
  for (const m of ['GET', 'POST', 'PATCH', 'DELETE']) assert.match(route, new RegExp(`export async function ${m}`))
})

bloc('aucun tiret cadratin dans les fichiers du lot', () => {
  for (const p of ['src/lib/backtest-pur.ts', 'src/lib/backtest-serveur.ts', 'src/components/concepts/SerieBacktest.tsx',
    'src/components/concepts/BacktestsDuConcept.tsx', 'src/app/api/concepts/backtest/route.ts', 'src/app/concepts/[tagId]/backtest/[id]/page.tsx']) {
    assert.ok(!lire(p).includes('—'), p)
  }
})

console.log(`\n${n} blocs verifies`)
