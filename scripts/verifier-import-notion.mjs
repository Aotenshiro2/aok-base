// Verification HORS LIGNE (07/12/2026) de l'import Notion (lot 7) : la logique
// pure (src/lib/import-notion-pur.ts) : lecture du JSON, correspondance des
// blocs d'un episode, devoir, numerotation des journees, sous-toggles 5min /
// 1min, idempotence par cle, refus sans userId, exclusion de la source
// 'import-notion' du pull du Carnet et du calendrier. Aucune base touchee.
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import './resoudre-ts.mjs'

const P = await import('../src/lib/import-notion-pur.ts')
const B = await import('../src/lib/backtest-pur.ts')
const D = await import('../src/lib/devoir-pur.ts')
const C = await import('../src/lib/cours-pur.ts')
let n = 0
const bloc = (nom, f) => { f(); n++; console.log('ok ', nom) }
const lire = p => readFileSync(new URL('../' + p, import.meta.url), 'utf8')
const exemple = JSON.parse(lire('scripts/notion-import/exemple.json'))
const IMG = k => `https://prod-files-secure.s3.amazonaws.com/x/${k}.png?sig=1`
const b = (id, type, texte = '', o = {}) => ({ id, type, texte, enfants: [], ...o })

bloc('lecture du JSON : pages, sortes, ids en double bloquants', () => {
  const lu = P.lireEntree(exemple)
  assert.equal(lu.pages.length, 5)
  assert.equal(lu.anomalies.filter(a => a.bloquante).length, 0)
  assert.deepEqual(P.lireEntree([]).pages, [])
  assert.ok(P.lireEntree({}).anomalies[0].bloquante)
  const double = P.lireEntree({ pages: [
    { id: 'page-aaaaaa', titre: 'A', sorte: 'episode', blocs: [b('bloc-111111', 'paragraphe', 'x'), b('bloc-111111', 'paragraphe', 'y')] },
  ] })
  assert.ok(double.anomalies.some(a => a.bloquante && /double/.test(a.message)))
  const sorte = P.lireEntree([{ id: 'page-aaaaaa', titre: 'A', sorte: 'autre', blocs: [] }])
  assert.ok(sorte.anomalies[0].bloquante)
  const inconnu = P.lireEntree([{ id: 'page-aaaaaa', titre: 'A', sorte: 'episode', blocs: [{ id: 'bloc-222222', type: 'tableau', texte: 't' }] }])
  assert.equal(inconnu.pages[0].blocs[0].type, 'paragraphe')
  const sansUrl = P.lireEntree([{ id: 'page-aaaaaa', titre: 'A', sorte: 'episode', blocs: [{ id: 'bloc-333333', type: 'image', texte: '', url: 'notion://x' }] }])
  assert.equal(sansUrl.pages[0].blocs[0].url, undefined)
  assert.ok(sansUrl.anomalies.some(a => !a.bloquante))
})

bloc('episode : un bloc Notion = un Message, dans l\'ordre, mot pour mot', () => {
  const { pages } = P.lireEntree(exemple)
  const e = P.planEpisode(pages[1], 1)
  assert.equal(e.titre, 'Episode 01')
  assert.equal(e.titreAnglais, 'ICT Mentorship 2022 Introduction')
  assert.equal(e.video, 'https://www.youtube.com/watch?v=exemple01')
  assert.equal(e.cleNote, 'notion:page-episode-01')
  const ids = e.blocs.map(x => x.idExt)
  assert.deepEqual(ids, [
    'notion:b-ep01-titre-en', 'notion:b-ep01-titre-fr', 'notion:b-ep01-video', 'notion:b-ep01-p1',
    'notion:b-ep01-img1', 'notion:b-ep01-img1:legende', 'notion:b-ep01-callout', 'notion:b-ep01-toggle', 'notion:b-ep01-t-p',
  ])
  assert.deepEqual(e.blocs.map(x => x.ordre), [10, 20, 30, 40, 50, 60, 70, 80, 90])
  assert.equal(e.blocs[0].html, '<h2>ICT Mentorship 2022 Introduction</h2>')
  assert.equal(e.blocs[3].html, '<p>Premier paragraphe de notes.<br>Sur deux lignes.</p>')
  assert.equal(e.blocs[4].type, 'image')
  assert.equal(e.blocs[4].image.idNotion, 'b-ep01-img1')
  assert.match(e.blocs[2].html, /<a href="https:\/\/www\.youtube\.com\/watch\?v=exemple01"/)
  assert.equal(e.blocs[6].html, '<blockquote><p>Remarque à retenir.</p></blockquote>')
  // Echappe, jamais coupe.
  const long = 'é<'.repeat(5000)
  assert.equal(P.texteEnHtml(long), `<p>${'é&lt;'.repeat(5000)}</p>`)
})

bloc('episode : Note.cours = rattachement du lot 1, lu par lireCours', () => {
  const { pages } = P.lireEntree(exemple)
  const e = P.planEpisode(pages[1], 1)
  const cl = '11111111-1111-4111-8111-111111111111'
  const ep = '22222222-2222-4222-8222-222222222222'
  const cours = C.lireCours(P.coursDeLEpisode(e, cl, ep))
  assert.equal(cours.coursLibreId, cl)
  assert.equal(cours.episodeId, ep)
  assert.equal(cours.plateforme, 'youtube')
  assert.equal(cours.formation, 'ICT Mentorship 2022')
  // Sans video : la page Notion comme adresse (sinon lireCours refuse la note).
  const e2 = P.planEpisode(pages[2], 2)
  assert.equal(e2.video, null)
  assert.match(C.lireCours(P.coursDeLEpisode(e2, cl, ep)).url, /^https:\/\/www\.notion\.so\/pageepisode02$/)
})

bloc('devoir : places du lot 4 (titre, consigne, video, 4 temps, recit)', () => {
  const { pages } = P.lireEntree(exemple)
  const anomalies = []
  const d = P.planDevoir(pages[3], anomalies)
  assert.equal(d.titre, 'Institutional Order Flow Homework')
  assert.equal(P.tempsDuToggle('S&P 500 Nu 15min'), 'nu-haut')
  assert.equal(P.tempsDuToggle('Cadre de travail & Annotations 15 min'), 'cadre-haut')
  assert.equal(P.tempsDuToggle('Graphique nu en 1 min'), 'nu-bas')
  assert.equal(P.tempsDuToggle('Cadre de travail & Annotations 15 min transposé sur le graphique 1 min'), 'cadre-bas')
  assert.equal(P.tempsDuToggle('Autre chose'), null)
  // Relu par le lot 4 lui-meme.
  const messages = d.blocs.map((x, i) => ({ id: `m${i}`, type: x.type, content: x.type === 'image' ? IMG(i) : x.html, order: x.ordre, extensionMessageId: x.idExt }))
  const lu = D.lireDevoir({ id: 'n', title: d.titre, cours: P.coursDuDevoirImporte('11111111-1111-4111-8111-111111111111'), messages })
  assert.equal(lu.titreFr.texte, 'Devoir sur l\'Institutional Order Flow')
  assert.equal(lu.consigne.texte, 'Commencer par regarder la vidéo ! Elle donne le contexte du devoir')
  assert.equal(lu.video.texte, 'https://www.youtube.com/watch?v=exemple15')
  assert.deepEqual(lu.temps.map(t => t.captures.length), [2, 1, 1, 1], 'la capture « Graphique de la video » va au graphique nu')
  assert.equal(lu.temps[0].lien, 'https://www.tradingview.com/x/exemple1/')
  assert.equal(lu.recit.texte, 'Setup de session du matin\nRécit du corrigé en quelques phrases.')
  assert.equal(lu.rattachement.type, 'libre')
  assert.equal(lu.uniteHaute, '15 min')
  assert.ok(anomalies.some(a => /Graphique & corrigés/.test(a.message)), 'intertitre signale')
})

bloc('backtest : numerotation des journees par la legende, sinon dans l\'ordre', () => {
  assert.deepEqual(P.numeroDeLegende('3 No trade'), { numero: 3, verdict: 'No trade' })
  assert.deepEqual(P.numeroDeLegende('12) Pas d\'opportunité'), { numero: 12, verdict: 'Pas d\'opportunité' })
  assert.deepEqual(P.numeroDeLegende('4 - No displacement, No trade'), { numero: 4, verdict: 'No displacement, No trade' })
  assert.deepEqual(P.numeroDeLegende('2'), { numero: 2, verdict: '' })
  assert.deepEqual(P.numeroDeLegende('8:30 + FVG'), { numero: null, verdict: '8:30 + FVG' })
  assert.deepEqual(P.numeroDeLegende('13h30 cassure'), { numero: null, verdict: '13h30 cassure' })
  assert.deepEqual(P.numeroDeLegende('1min plus clair'), { numero: null, verdict: '1min plus clair' })
  assert.deepEqual(P.numeroDeLegende('No trade'), { numero: null, verdict: 'No trade' })
  const t = b('tog-concept', 'toggle', 'Power of 3', { enfants: [
    b('i-1', 'image', '', { url: IMG(1) }),
    b('i-2', 'image', '', { url: IMG(2), legende: 'Pas d\'opportunité' }),
    b('p-2', 'paragraphe', 'Mouvement intriguant que je ne sais décrypter'),
    b('i-5', 'image', '', { url: IMG(5), legende: '5 No trade' }),
    b('i-6', 'image', '', { url: IMG(6) }),
  ] })
  const s = P.planSerie(t, 'Episode 9)', 'ICT Backtest 2022', [])
  const serie = B.lireSerie({ id: 'n', title: s.titre, cours: B.coursDeLaSerie('tag-1', s.concept, s.unites), messages: s.blocs.map((x, i) => ({ id: `m${i}`, type: x.type, content: x.type === 'image' ? IMG(i) : x.html, order: x.ordre, extensionMessageId: x.idExt })) })
  assert.deepEqual(serie.jours.map(j => j.numero), [1, 2, 5, 6])
  assert.equal(serie.jours[1].cases[0].verdict, 'Pas d\'opportunité\nMouvement intriguant que je ne sais décrypter')
  assert.equal(serie.jours[2].cases[0].verdict, 'No trade')
  assert.equal(serie.episode.texte, 'Episode 9)')
  assert.equal(s.titre, 'Backtest Power of 3')
  assert.ok(s.blocs.filter(x => x.type === 'image').every(x => x.tag), 'chaque capture porte le tag du concept')
})

bloc('backtest : sous-toggles 5min puis 1min = la variante, Notes = le texte', () => {
  assert.equal(P.uniteDuTitre('5min'), '5 min')
  assert.equal(P.uniteDuTitre('1 min'), '1 min')
  assert.equal(P.uniteDuTitre('15min :'), '15 min')
  assert.equal(P.uniteDuTitre('1H'), '1 h')
  assert.equal(P.uniteDuTitre('Daily'), 'Daily')
  assert.equal(P.uniteDuTitre('13:30 Swing'), null)
  const { pages } = P.lireEntree(exemple)
  const anomalies = []
  const series = P.plansBacktest(pages[4], anomalies)
  assert.deepEqual(series.map(s => s.concept), ['Break in Market Shift + FVG', '13:30 Swing'], 'Toggle Modele ignore')
  assert.ok(anomalies.some(a => /Toggle Modèle/.test(a.message)))
  const [bms, swing] = series
  assert.equal(bms.episode, 'Episode 2)')
  assert.equal(swing.episode, 'Episode 5)')
  assert.deepEqual(bms.unites, ['5 min'])
  assert.deepEqual(swing.unites, ['5 min', '1 min'])
  assert.deepEqual(swing.jours, [2, 2])
  const relire = s => B.lireSerie({ id: 'n', title: s.titre, cours: B.coursDeLaSerie('tag-1', s.concept, s.unites), messages: s.blocs.map((x, i) => ({ id: `m${i}`, type: x.type, content: x.type === 'image' ? IMG(i) : x.html, order: x.ordre, extensionMessageId: x.idExt })) })
  const lb = relire(bms)
  assert.equal(lb.notes.texte, 'Résumé du cours : règles du concept.')
  assert.equal(lb.jours[1].cases[0].lien, 'https://www.tradingview.com/x/exemple2/')
  assert.equal(lb.jours[2].cases[0].verdict, 'Facilement repérable, grosse chasse du swing après avoir pris la sell side')
  const ls = relire(swing)
  assert.deepEqual(ls.unites, ['5 min', '1 min'])
  assert.equal(ls.jours[0].cases[0].verdict, 'No displacement, No trade')
  assert.equal(ls.jours[0].cases[1].verdict, 'Deviens intéressant en 1min comparé au 5min')
  assert.equal(ls.jours[1].cases[0].verdict, '')
  assert.equal(ls.comparaison.texte, 'Les mêmes journées sont loggées entre 5min et 1min')
  assert.equal(B.ordreBlocJour(1, 1, 'capture'), 151)
  assert.ok(swing.blocs.some(x => x.idExt === 'backtest:j1u1:capture' && x.ordre === 151))
})

bloc('concept : tag retrouve par nom, puis par le glossaire, sinon a creer', () => {
  const tags = [
    { id: 't1', name: 'power of 3', category: null, termeId: null },
    { id: 't2', name: 'order block', category: null, termeId: 'g-ob' },
    { id: 't3', name: 'fvg', category: 'moment', termeId: null },
  ]
  const termes = [
    { id: 'g-ob', terme: 'Order Block', synonymes: ['Order bloc', 'OB'], anglais: null, definition: '', nbPages: 0 },
    { id: 'g-bk', terme: 'Breaker', synonymes: [], anglais: 'Breaker block', definition: '', nbPages: 0 },
  ]
  assert.deepEqual(P.resoudreTag('Power of 3', tags, termes), { type: 'existant', tagId: 't1', nom: 'power of 3', par: 'nom' })
  assert.deepEqual(P.resoudreTag('Order bloc', tags, termes), { type: 'existant', tagId: 't2', nom: 'order block', par: 'glossaire' })
  assert.deepEqual(P.resoudreTag('Breaker', tags, termes), { type: 'creer', nom: 'breaker', termeId: 'g-bk' })
  assert.deepEqual(P.resoudreTag('FVG', tags, termes), { type: 'creer', nom: 'fvg', termeId: null }, 'un tag hors concept ne compte pas')
  assert.deepEqual(P.resoudreTag('13:30 Swing', [], []), { type: 'creer', nom: '13:30 swing', termeId: null })
})

bloc('idempotence : seuls les blocs manquants sont crees, rien n\'est reecrit', () => {
  const { pages } = P.lireEntree(exemple)
  const e = P.planEpisode(pages[1], 1)
  assert.equal(P.blocsManquants(e.blocs, []).length, e.blocs.length)
  const deja = e.blocs.map(x => ({ extensionMessageId: x.idExt, order: x.ordre, type: x.type }))
  assert.deepEqual(P.blocsManquants(e.blocs, deja), [], 'relance : aucun doublon')
  // Un bloc Notion insere entre deux : seul lui est cree (meme si sa place a change).
  assert.deepEqual(P.blocsManquants(e.blocs, deja.filter(x => x.extensionMessageId !== 'notion:b-ep01-img1')).map(x => x.idExt), ['notion:b-ep01-img1'])
  // Serie : les captures d'une journee partagent la cle du lot, la place les distingue.
  const s = P.plansBacktest(pages[4], [])[1]
  const posees = s.blocs.filter(x => x.type === 'image').slice(0, 2).map(x => ({ extensionMessageId: x.idExt, order: x.ordre, type: 'image' }))
  const manquants = P.blocsManquants(s.blocs, posees)
  assert.equal(manquants.length, s.blocs.length - 2)
  // Une capture ajoutee a la main a la place prevue n'est jamais ecrasee.
  const main = [{ extensionMessageId: 'backtest:j1u0:capture', order: 101, type: 'image' }]
  assert.ok(!P.blocsManquants(s.blocs, main).some(x => x.ordre === 101))
  // Un texte deja pose (verdict modifie a la main) n'est pas reecrit.
  const verdict = s.blocs.find(x => x.idExt === 'backtest:j1u0:verdict')
  assert.ok(!P.blocsManquants(s.blocs, [{ extensionMessageId: verdict.idExt, order: verdict.ordre, type: 'text' }]).includes(verdict))
  // Les cles de note sont stables.
  assert.equal(P.planifier(pages).series[0].cleNote, 'notion:b-bt-c-bms')
})

// ── 0.1.13 : aucune image perdue (ICT Backtest 2022, 205 images) ─────────────
const relireSerie = s => B.lireSerie({ id: 'n', title: s.titre, cours: B.coursDeLaSerie('tag-1', s.concept, s.unites), messages: s.blocs.map((x, i) => ({ id: `m${i}`, type: x.type, content: x.type === 'image' ? IMG(x.image.idNotion) : x.html, order: x.ordre, extensionMessageId: x.idExt })) })
const pageBT = blocs => ({ id: 'page-bt-0113', titre: 'ICT Backtest 2022', sorte: 'backtest', blocs })

bloc('backtest : images des Notes = captures du concept, legende juste apres', () => {
  const t = b('tog-mb', 'toggle', 'Mitigation Bloc', { enfants: [
    b('tog-mb-notes', 'toggle', 'Notes :', { enfants: [
      b('p-n1', 'paragraphe', 'Un order bloc qui a echoue.'),
      b('n-img1', 'image', '', { url: IMG('n1'), legende: 'Schema du mitigation' }),
      b('co-1', 'callout', 'Concepts de ce modules', { enfants: [b('n-img2', 'image', '', { url: IMG('n2') })] }),
    ] }),
    b('tog-mb-bt', 'toggle', 'Backtest :', { enfants: [
      b('li-1', 'liste', ' PD Array', { enfants: [b('l-img1', 'image', '', { url: IMG('l1') })] }),
      b('li-2', 'liste', ' ', { enfants: [b('l-img2', 'image', '', { url: IMG('l2'), legende: 'No trade' })] }),
    ] }),
  ] })
  const s = P.planSerie(t, 'Episode 16)', 'ICT Backtest 2022', [])
  assert.equal(s.imagesNotes, 2)
  assert.deepEqual(s.jours, [2, 0], 'les images des listes sont des journees')
  const notesImg = s.blocs.filter(x => x.type === 'image' && x.ordre < 100)
  assert.deepEqual(notesImg.map(x => [x.idExt, x.ordre]), [['notion:n-img1', 4], ['notion:n-img2', 6]])
  assert.ok(notesImg.every(x => x.tag), 'les images des notes portent le tag du concept')
  assert.ok(s.blocs.some(x => x.idExt === 'notion:n-img1:legende' && x.ordre === 5))
  const lu = relireSerie(s)
  assert.equal(lu.notes.texte, 'Un order bloc qui a echoue.\nConcepts de ce modules', 'la legende n\'est pas repetee dans le texte')
  assert.deepEqual(lu.capturesNotes.map(x => x.legende), ['Schema du mitigation', ''])
  assert.equal(lu.jours[0].cases[0].verdict, 'PD Array')
  assert.equal(lu.jours[1].cases[0].verdict, 'No trade')
  const leg = B.legendesDeLaSerie(lu)
  assert.equal(leg.get(lu.capturesNotes[0].id), 'Notes · Schema du mitigation')
  assert.ok(B.captureDeLaSerie(lu, lu.capturesNotes[1].id))
  // Une image des notes ne se lit jamais comme une journee, ni l'inverse.
  assert.deepEqual(B.blocDuMessage({ extensionMessageId: 'notion:x', order: 4, type: 'image' }), { type: 'notes', rang: 0, role: 'capture' })
  assert.deepEqual(B.blocDuMessage({ extensionMessageId: 'notion:x:legende', order: 7, type: 'text' }), { type: 'notes', rang: 1, role: 'legende' })
  assert.equal(B.blocDuMessage({ extensionMessageId: null, order: 5, type: 'image' }), null)
  assert.deepEqual(B.blocDuMessage({ extensionMessageId: null, order: 101, type: 'image' }), { type: 'jour', jour: 1, u: 0, role: 'capture' })
})

bloc('backtest : sous-toggles nommes renumerotes, concept a 6 sous-toggles decoupe', () => {
  const ny = b('tog-ny', 'toggle', 'Forex New-York Kill Zone', { enfants: [
    b('tog-ny-bt', 'toggle', 'Backtest :', { enfants: [
      b('tog-nyny', 'toggle', 'Ny to Ny', { enfants: [1, 2, 3].map(k => b(`ny-${k}`, 'image', '', { url: IMG(`ny${k}`), legende: `${k} No trade` })) }),
      b('tog-lny', 'toggle', 'London to Ny', { enfants: [1, 2, 3].map(k => b(`lny-${k}`, 'image', '', { url: IMG(`lny${k}`), legende: `${k}) Pas d'opportunité` })) }),
    ] }),
  ] })
  const s = P.planSerie(ny, null, 'ICT Backtest 2022', [])
  assert.deepEqual(s.jours, [6, 0])
  const lu = relireSerie(s)
  assert.deepEqual(lu.jours.map(j => j.numero), [1, 2, 3, 4, 5, 6])
  assert.equal(lu.jours[0].cases[0].verdict, 'Ny to Ny\nNo trade')
  assert.equal(lu.jours[3].cases[0].verdict, 'London to Ny\nPas d\'opportunité')
  const po3 = b('tog-po3', 'toggle', 'Power Of 3', { enfants: ['Générale ', 'Monthly :', 'Weekly', 'Daily', 'Sessions', 'Open Range'].map((n, k) =>
    b(`po3-${k}`, 'toggle', n, { enfants: k === 2
      ? [b(`po3-li-${k}`, 'liste', ' ', { enfants: [b(`po3-img-${k}`, 'image', '', { url: IMG(`p${k}`) })] })]
      : [b(`po3-img-${k}`, 'image', '', { url: IMG(`p${k}`) })] })) })
  const anomalies = []
  const series = P.plansBacktest(pageBT([b('p-ep9', 'paragraphe', 'Episode 9)'), po3]), anomalies)
  assert.equal(series.length, 6)
  assert.ok(series.every(x => x.concept === 'Power Of 3' && x.episode === 'Episode 9)'))
  assert.deepEqual(series.map(x => x.titre), ['Générale', 'Monthly', 'Weekly', 'Daily', 'Sessions', 'Open Range'].map(n => `Backtest Power Of 3 : ${n}`))
  assert.deepEqual(series.map(x => x.unites[0]), ['5 min', '5 min', 'Weekly', 'Daily', '5 min', '5 min'])
  assert.deepEqual(new Set(series.map(x => x.cleNote)).size, 6, 'une cle de note par sous-toggle')
  assert.ok(series.every(x => x.jours[0] === 1))
})

bloc('backtest : toggles parasites exclus, chaque image comptee et nommee', () => {
  assert.ok(P.estToggleParasite('Toggle Modèle.'))
  assert.ok(P.estToggleParasite('Toggle modele'))
  assert.ok(P.estToggleParasite('Vrai'))
  assert.ok(!P.estToggleParasite('Vrai breaker'))
  const page = pageBT([
    b('p-ep19', 'paragraphe', 'Episode 19)'),
    b('tog-vrai', 'toggle', 'Vrai'),
    b('tog-c', 'toggle', 'Concept', { enfants: [b('c-img', 'image', '', { url: IMG('c') }), b('c-img-ko', 'image', '', { legende: 'sans adresse' })] }),
    b('p-ep29', 'paragraphe', 'Episode 29)'),
    b('tog-mod', 'toggle', 'Toggle Modèle.', { enfants: [b('li-vide', 'liste', ' ')] }),
  ])
  const plan = P.planifier([page])
  assert.deepEqual(plan.series.map(x => x.concept), ['Concept'])
  const c = P.compter(plan)
  assert.equal(c.imagesPage, 2)
  assert.equal(c.imagesReprises, 1)
  const manque = plan.anomalies.find(a => a.bloc === 'c-img-ko' && /^Image non reprise/.test(a.message))
  assert.ok(manque && manque.bloquante, 'une image non reprise bloque l\'ecriture')
  assert.match(manque.message, /Concept > image « sans adresse »/)
})

bloc('plan complet et comptes de l\'exemple', () => {
  const lu = P.lireEntree(exemple)
  const plan = P.planifier(lu.pages, lu.anomalies)
  const c = P.compter(plan)
  assert.equal(c.formations, 1)
  assert.equal(c.episodes, 2)
  assert.equal(c.devoirs, 1)
  assert.equal(c.series, 2)
  assert.equal(c.notes, 5)
  assert.equal(c.journees, 7)
  assert.equal(c.captures, 7)
  assert.equal(c.images, 1 + 5 + 7)
  assert.equal(c.imagesPage, c.imagesReprises, 'toutes les images de l\'exemple sont reprises')
  assert.equal(c.bloquantes, 0)
  assert.equal(plan.racines.length, 1)
  // Deux episodes de meme titre : bloquant (l'episode se retrouve par son titre).
  const double = P.planifier([lu.pages[1], { ...lu.pages[2], titre: 'Episode 01' }])
  assert.ok(double.anomalies.some(a => a.bloquante))
})

bloc('arguments : userId obligatoire, essai par defaut', () => {
  const U = '33333333-3333-4333-8333-333333333333'
  assert.ok('erreur' in P.lireArguments(['f.json']))
  assert.ok('erreur' in P.lireArguments(['f.json', '--vrai']))
  assert.ok('erreur' in P.lireArguments(['f.json', '--user', 'pas-un-uuid', '--vrai']))
  assert.ok('erreur' in P.lireArguments(['f.json', '--user', U, '--vrai', '--essai']))
  assert.ok('erreur' in P.lireArguments(['--user', U]))
  assert.deepEqual(P.lireArguments(['f.json', '--user', U]), { fichier: 'f.json', userId: U, vrai: false })
  assert.deepEqual(P.lireArguments(['f.json', `--user=${U.toUpperCase()}`, '--vrai']), { fichier: 'f.json', userId: U, vrai: true })
})

bloc('hors Carnet et hors calendrier ; pas de version du jour', () => {
  assert.equal(P.SOURCE_IMPORT_NOTION, 'import-notion')
  assert.match(lire('src/app/api/notes/route.ts'), /notIn: \[[^\]]*'import-notion'/)
  assert.match(lire('src/lib/journal-du-jour-pur.ts'), /HORS_CALENDRIER[^\n]*SOURCE_IMPORT_NOTION/)
  const script = lire('scripts/notion-import/importer.mjs')
  assert.doesNotMatch(script, /capturerAvantEcriture\(|note-versions-serveur/, 'l\'import ecrit en direct, sans version du jour')
  assert.match(script, /from\('extension-images'\)/)
  assert.match(script, /if \(!args\.vrai\) process\.exit\(0\)/, 'l\'essai sort avant toute connexion')
})

console.log(`\n${n} blocs ok`)
