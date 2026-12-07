// Verification HORS LIGNE (07/12/2026) du devoir (lot 4) : la logique pure
// (src/lib/devoir-pur.ts), l'ordre des 4 temps, la place des blocs dans la
// note, la relecture d'un devoir, le rattachement a la formation par
// Note.cours (sans adresse, donc ignore par lireCours), les liens acceptes,
// l'exclusion du pull du Carnet et du calendrier, et le branchement des
// routes. Aucune base touchee.
import assert from 'node:assert/strict'
import { readFileSync, existsSync } from 'node:fs'
import './resoudre-ts.mjs'

const D = await import('../src/lib/devoir-pur.ts')
const C = await import('../src/lib/cours-pur.ts')
const J = await import('../src/lib/journal-du-jour-pur.ts')
let n = 0
const bloc = (nom, f) => { f(); n++; console.log('ok ', nom) }
const lire = p => readFileSync(new URL('../' + p, import.meta.url), 'utf8')

bloc('les 4 temps dans l ordre : nu haut, corrige, nu bas, transpose', () => {
  assert.deepEqual(D.TEMPS_DEVOIR.map(t => t.cle), ['nu-haut', 'cadre-haut', 'nu-bas', 'cadre-bas'])
  assert.deepEqual(D.TEMPS_DEVOIR.map(t => t.unite), ['haute', 'haute', 'basse', 'basse'])
  assert.equal(D.UNITE_HAUTE_DEFAUT, '15 min')
  assert.equal(D.UNITE_BASSE_DEFAUT, '1 min')
  assert.equal(D.SOURCE_DEVOIR, 'devoir')
})

bloc('aucun tiret cadratin dans les textes de l interface', () => {
  for (const p of ['src/lib/devoir-pur.ts', 'src/components/cours/Devoir.tsx', 'src/components/cours/DevoirsFormation.tsx']) {
    assert.ok(!lire(p).includes('—'), p)
  }
})

bloc('place des blocs : en-tete, captures puis lien par temps, recit a la fin', () => {
  assert.equal(D.ordreBlocDevoir('titre-fr', 'texte'), 1)
  assert.equal(D.ordreBlocDevoir('consigne', 'texte'), 2)
  assert.equal(D.ordreBlocDevoir('video', 'lien'), 3)
  assert.equal(D.ordreBlocDevoir('nu-haut', 'capture', 0), 101)
  assert.equal(D.ordreBlocDevoir('nu-haut', 'lien'), 150)
  assert.equal(D.ordreBlocDevoir('cadre-bas', 'capture', 5), 406)
  assert.ok(D.ordreBlocDevoir('recit', 'texte') > D.ordreBlocDevoir('cadre-bas', 'lien'))
  assert.throws(() => D.ordreBlocDevoir('H4', 'lien'))
  assert.equal(D.idBlocDevoir('cadre-haut', 'capture'), 'devoir:cadre-haut:capture')
})

bloc('bloc d un message : par son identifiant, sinon par sa place', () => {
  assert.deepEqual(D.blocDuMessage({ extensionMessageId: 'devoir:nu-bas:capture', order: 999, type: 'image' }), { cle: 'nu-bas', role: 'capture' })
  assert.deepEqual(D.blocDuMessage({ extensionMessageId: 'devoir:recit:texte', order: 7, type: 'text' }), { cle: 'recit', role: 'texte' })
  assert.equal(D.blocDuMessage({ extensionMessageId: 'devoir:recit:lien', order: 7, type: 'text' }), null)
  assert.equal(D.blocDuMessage({ extensionMessageId: 'devoir:nu-bas:texte', order: 7, type: 'text' }), null)
  assert.deepEqual(D.blocDuMessage({ extensionMessageId: null, order: 250, type: 'text' }), { cle: 'cadre-haut', role: 'lien' })
  assert.deepEqual(D.blocDuMessage({ extensionMessageId: null, order: 302, type: 'image' }), { cle: 'nu-bas', role: 'capture' })
  assert.deepEqual(D.blocDuMessage({ extensionMessageId: null, order: 3, type: 'text' }), { cle: 'video', role: 'lien' })
  assert.equal(D.blocDuMessage({ extensionMessageId: null, order: 1, type: 'image' }), null)
  assert.equal(D.blocDuMessage({ extensionMessageId: null, order: 650, type: 'text' }), null)
  assert.equal(D.blocDuMessage({ extensionMessageId: null, order: 0, type: 'text' }), null)
})

bloc('liens : http(s) seulement, echappes dans le bloc', () => {
  assert.equal(D.lienSaisi('https://www.tradingview.com/x/AbC123/'), 'https://www.tradingview.com/x/AbC123/')
  assert.equal(D.lienSaisi('javascript:alert(1)'), null)
  assert.equal(D.lienSaisi('pas un lien'), null)
  assert.equal(D.lienSaisi(''), null)
  const h = D.lienEnHtml('https://ex.com/?a=1&b="2"')
  assert.ok(h.startsWith('<p><a href="https://ex.com/?a=1&amp;b=%222%22"'))
  assert.equal(D.lienEnHtml('ftp://x'), '')
})

bloc('bloc a ecrire : texte, lien video, lien TradingView d un temps, refus', () => {
  assert.deepEqual(D.blocAEcrire('titre-fr', 'Devoir sur le flux d ordres institutionnel'),
    { cle: 'titre-fr', role: 'texte', ordre: 1, html: '<p>Devoir sur le flux d ordres institutionnel</p>' })
  assert.equal(D.blocAEcrire('video', 'https://youtu.be/abc').role, 'lien')
  assert.equal(D.blocAEcrire('video', 'pas un lien'), null)
  assert.equal(D.blocAEcrire('video', '').html, '')
  assert.equal(D.blocAEcrire('nu-haut', 'https://tradingview.com/x/1').ordre, 150)
  assert.equal(D.blocAEcrire('inconnu', 'x'), null)
  assert.equal(D.blocAEcrire('recit', 'x'.repeat(4000)), null)
  assert.equal(D.blocAEcrire('recit', '<b>a</b>').html, '<p>&lt;b&gt;a&lt;/b&gt;</p>')
})

bloc('rattachement : Note.cours sans adresse, ignore par lireCours', () => {
  const ra = D.rattachementSaisi({ type: 'academie', moduleSlug: 'order-flow', formation: 'Order Flow' })
  assert.deepEqual(ra, { type: 'academie', moduleSlug: 'order-flow', formation: 'Order Flow' })
  const rl = D.rattachementSaisi({ type: 'libre', coursLibreId: '6F1C2D3E-1111-4222-8333-944455556666', formation: 'ICT 2022' })
  assert.equal(rl.coursLibreId, '6f1c2d3e-1111-4222-8333-944455556666')
  assert.equal(D.rattachementSaisi({ type: 'libre', coursLibreId: 'pas-un-uuid' }), null)
  assert.equal(D.rattachementSaisi({ type: 'academie', moduleSlug: '../x' }), null)
  const cours = D.coursDuDevoir(ra)
  assert.equal(C.lireCours(cours), null, 'un devoir ne doit jamais se ranger comme une note de lecon')
  assert.equal(C.lireCours(D.coursDuDevoir(rl)), null)
  const r = D.reglagesDuCours(cours)
  assert.deepEqual(r, { rattachement: ra, uniteHaute: '15 min', uniteBasse: '1 min' })
  assert.equal(D.reglagesDuCours(D.coursDuDevoir(rl, '1 h', '5 min')).uniteHaute, '1 h')
  assert.equal(D.reglagesDuCours({ uniteHaute: '7 min' }).uniteHaute, '15 min')
  assert.equal(D.reglagesDuCours(null).rattachement, null)
  assert.equal(D.cleFormation(ra), 'academie:order-flow')
  assert.equal(D.cleFormation(rl), 'libre:6f1c2d3e-1111-4222-8333-944455556666')
})

const NOTE = {
  id: 'n1',
  title: 'Institutional Order Flow Homework',
  cours: { plateforme: 'academie', formation: 'Order Flow', devoir: { moduleSlug: 'order-flow' }, uniteHaute: '15 min', uniteBasse: '1 min' },
  messages: [
    { id: 'm1', type: 'text', content: '<p>Devoir sur le flux d&#39;ordres institutionnel</p>', order: 1, extensionMessageId: 'devoir:titre-fr:texte' },
    { id: 'm2', type: 'text', content: '<p>Commencer par regarder la vidéo, elle donne le contexte</p>', order: 2, extensionMessageId: 'devoir:consigne:texte' },
    { id: 'm3', type: 'image', content: 'https://s/1.png', order: 101, extensionMessageId: 'devoir:nu-haut:capture' },
    { id: 'm4', type: 'image', content: 'https://s/2.png', order: 102, extensionMessageId: null },
    { id: 'm5', type: 'text', content: '<p><a href="https://tv/x?a=1&amp;b=2">https://tv/x?a=1&amp;b=2</a></p>', order: 150, extensionMessageId: 'devoir:nu-haut:lien' },
    { id: 'm6', type: 'image', content: 'https://s/3.png', order: 201, extensionMessageId: 'devoir:cadre-haut:capture' },
    { id: 'm7', type: 'text', content: '<p>Le prix balaie le plus bas, puis repart.</p>', order: 550, extensionMessageId: 'devoir:recit:texte' },
    { id: 'm8', type: 'text', content: '<p>bloc libre de la note</p>', order: 7, extensionMessageId: null },
  ],
}

bloc('lecture d un devoir : en-tete, 4 temps avec unites, recit', () => {
  const d = D.lireDevoir(NOTE)
  assert.equal(d.titre, 'Institutional Order Flow Homework')
  assert.equal(d.titreFr.texte, "Devoir sur le flux d'ordres institutionnel")
  assert.equal(d.consigne.id, 'm2')
  assert.equal(d.video.texte, '')
  assert.deepEqual(d.temps.map(t => t.uniteLibelle), ['15 min', '15 min', '1 min', '1 min'])
  assert.deepEqual(d.temps[0].captures.map(c => c.id), ['m3', 'm4'])
  assert.equal(d.temps[0].lien, 'https://tv/x?a=1&b=2')
  assert.equal(d.temps[1].captures.length, 1)
  assert.equal(d.remplis, 2)
  assert.equal(d.recit.texte, 'Le prix balaie le plus bas, puis repart.')
  assert.equal(D.idDuBloc(d, 'nu-haut'), 'm5')
  assert.equal(D.idDuBloc(d, 'recit'), 'm7')
  assert.equal(D.idDuBloc(d, 'video'), null)
  assert.deepEqual(D.resumeDevoir(d), { id: 'n1', titre: d.titre, titreFr: d.titreFr.texte, cle: 'academie:order-flow', remplis: 2, recit: true })
})

bloc('place d une capture : la suivante libre, rien au-dela du maximum', () => {
  const d = D.lireDevoir(NOTE)
  assert.equal(D.placeCaptureDevoir(d, 'nu-haut', NOTE.messages.map(m => m.order)), 103)
  assert.equal(D.placeCaptureDevoir(d, 'nu-bas', []), 301)
  const plein = D.lireDevoir({ ...NOTE, messages: Array.from({ length: 6 }, (_, i) => ({ id: 'c' + i, type: 'image', content: 'u', order: 301 + i, extensionMessageId: null })) })
  assert.equal(plein.temps[2].captures.length, D.CAPTURES_MAX_DEVOIR)
  assert.equal(D.placeCaptureDevoir(plein, 'nu-bas', []), null)
  assert.match(D.nomCaptureDevoir('cadre-bas', 5, 'image/png'), /^devoir-cadre-bas-5\.png$/)
})

bloc('hors du calendrier des marches (journal du jour)', () => {
  const note = {
    id: 'd', title: 'Devoir', source: 'devoir', sourceUrl: null, createdAt: '2026-12-07T10:00:00.000Z', firstSyncAt: '2026-12-07T10:00:00.000Z',
    messages: [{ id: 'x', type: 'image', content: 'https://s/1.png', order: 101, extensionMessageId: null, metadata: null, captureUT: null, uniteTemps: null }],
    trades: null,
  }
  assert.equal(J.regrouperParJour([{ ...note, source: null }]).size, 1, 'la meme note hors devoir compte')
  assert.equal(J.regrouperParJour([note]).size, 0)
})

bloc('branchement : routes, page, Mes cours, exclusion du Carnet, aucune migration', () => {
  const notes = lire('src/app/api/notes/route.ts')
  // D'autres sources du Journal s'ajoutent a la liste (backtest, lot 2) : seules etude-prix et devoir comptent ici.
  assert.match(notes, /notIn: \['etude-prix', 'devoir'(, '[a-z-]+')*\]/)
  const route = lire('src/app/api/cours/devoir/route.ts')
  for (const m of ['GET', 'POST', 'PATCH', 'DELETE']) assert.match(route, new RegExp(`export async function ${m}\\(`))
  assert.match(route, /captureAcceptee/)
  assert.ok(existsSync(new URL('../src/app/cours/devoir/[id]/page.tsx', import.meta.url)))
  const mc = lire('src/components/MesCours.tsx')
  assert.equal((mc.match(/<DevoirsFormation /g) ?? []).length, 2)
  assert.match(lire('src/app/cours/page.tsx'), /devoirsDuMembre/)
  assert.match(lire('src/components/cours/Devoir.tsx'), /messages\/upload/)
  const serveur = lire('src/lib/devoir-serveur.ts')
  assert.ok(!/create table|alter table|drop /i.test(serveur))
  // Le lot 4 est sorti en 0.1.3 ; les lots suivants montent la version.
  assert.match(lire('package.json'), /"version": "0\.1\.\d+"/)
})

console.log(`\n${n} blocs verifies.`)
