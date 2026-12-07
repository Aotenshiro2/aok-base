// Verification HORS LIGNE (07/12/2026) du quiz du jour (lot 6) : la logique
// pure (src/lib/quiz-pur.ts), les cartes tirees des captures (phrase d'un bloc
// structure, texte du Carnet sous la capture, jugement A/B/C, tags), les
// boites de Leitner, le tirage de la session (echues d'abord, 10 au plus,
// plafond de nouvelles du jour), les choix d'une question « concept », la
// serie, les points et les medailles, la migration (fermee, additive) et
// l'entree discrete sur l'accueil. Aucune base touchee.
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import './resoudre-ts.mjs'

const Q = await import('../src/lib/quiz-pur.ts')
let n = 0
const bloc = (nom, f) => { f(); n++; console.log('ok ', nom) }
const lire = p => readFileSync(new URL('../' + p, import.meta.url), 'utf8')

const IMG = k => `https://x.supabase.co/storage/v1/object/public/extension-images/u1/images/${k}.png`
const msg = (id, type, content, order, ext = null, tags = []) => ({ id, type, content, order, extensionMessageId: ext, tags })
const note = (id, messages, title = 'Note') => ({ id, title, jour: '2026-12-01', messages })

bloc('texte brut et adresse de capture', () => {
  assert.equal(Q.texteBrut('<p>Le prix a pris la <b>liquidité</b> &amp; rejeté</p>'), 'Le prix a pris la liquidité & rejeté')
  assert.equal(Q.texteBrut('<p>a</p><p>b</p>'), 'a\nb')
  assert.equal(Q.texteBrut(null), '')
  assert.equal(Q.adresseImage(IMG('a')), IMG('a'))
  assert.equal(Q.adresseImage(`<img src="${IMG('b')}" alt="">`), IMG('b'))
  assert.equal(Q.adresseImage('pas une image'), null)
  assert.equal(Q.prefixeBloc('etude-prix:1W:capture'), 'etude-prix:1W:')
  assert.equal(Q.prefixeBloc('rejeu:e3:capture'), 'rejeu:e3:')
  assert.equal(Q.prefixeBloc('backtest:j2u0:capture'), 'backtest:j2u0:')
  assert.equal(Q.prefixeBloc('etude-prix:1W:phrase'), null)
  assert.equal(Q.prefixeBloc('1790592901267-m8f47usqulo'), null)
})

bloc('carte du Carnet : image, meta, puis son texte', () => {
  const c = Q.extraireCandidats(note('n1', [
    msg('m1', 'image', IMG('1'), 1),
    msg('m2', 'meta', '28/09/2026 MNQ1!', 2),
    msg('m3', 'text', 'H8 : le prix s\'arrête avant le PWH', 3, null, ['PWH']),
    msg('m4', 'image', IMG('2'), 4),
    msg('m5', 'image', IMG('3'), 5, null, ['order block']),
    msg('m6', 'image', IMG('4'), 6),
  ]))
  assert.deepEqual(c.map(x => x.messageId), ['m1', 'm5'], 'm4 sans texte ni tag (la capture suivante coupe), m6 sans rien')
  assert.equal(c[0].phrase, 'H8 : le prix s\'arrête avant le PWH')
  assert.deepEqual(c[0].tags, ['PWH'], 'le tag de la phrase vaut pour la capture')
  assert.equal(c[1].phrase, null)
  assert.deepEqual(c[1].tags, ['order block'], 'order block reste order block')
  const anciens = Q.extraireCandidats(note('n1b', [
    msg('a1', 'image', IMG('5'), 1),
    msg('a2', 'text', '📅 18/05/2026 15:08:30 • 🌐 MNQM2026 29 384,75', 2),
    msg('a3', 'text', "Le breaker n'a pas été respecté", 3),
    msg('a4', 'image', IMG('6'), 4),
    msg('a5', 'text', 'suite', 5),
  ]))
  assert.equal(anciens[0].phrase, "Le breaker n'a pas été respecté", 'la ligne de contexte rangee en texte est sautee')
  assert.equal(anciens.length, 1, 'une phrase trop courte (« suite ») ne fait pas de carte')
  assert.ok(Q.estLigneMeta('📅 28/09/2026 12:55:01 • 🌐 MNQ1!'))
  assert.ok(Q.estLigneMeta('--- Capture: MESM2026 1M @ 7 529,25 ---'))
  assert.ok(!Q.estLigneMeta('Le 28/09/2026 le prix'))
})

bloc('carte d\'un bloc structure : la phrase du meme bloc', () => {
  const c = Q.extraireCandidats(note('n2', [
    msg('a', 'image', IMG('w1'), 301, 'etude-prix:1W:capture'),
    msg('b', 'image', IMG('w2'), 302, 'etude-prix:1W:capture'),
    msg('c', 'text', '<p>Weekly haussier, cible le BSL</p>', 350, 'etude-prix:1W:phrase'),
    msg('d', 'image', IMG('d1'), 401, 'etude-prix:1D:capture'),
    msg('e', 'text', '<p>Ne doit pas servir au 1D</p>', 402, 'etude-prix:1W:phrase-autre'),
    msg('f', 'image', IMG('r'), 301, 'rejeu:e3:capture'),
    msg('g', 'text', 'Entrée sur le FVG', 350, 'rejeu:e3:phrase'),
    msg('h', 'image', IMG('bt'), 201, 'backtest:j2u0:capture'),
    msg('i', 'text', 'Setup valide', 250, 'backtest:j2u0:verdict'),
    msg('j', 'image', IMG('dv'), 101, 'devoir:analyse:capture'),
    msg('k', 'text', '<p>Mon analyse du jour</p>', 150, 'devoir:analyse:texte'),
  ]))
  const parId = Object.fromEntries(c.map(x => [x.messageId, x.phrase]))
  assert.equal(parId.a, 'Weekly haussier, cible le BSL')
  assert.equal(parId.b, 'Weekly haussier, cible le BSL', 'deux captures d\'un bloc, une phrase')
  assert.equal(parId.d, undefined, 'une capture structuree ne prend jamais le texte d\'un autre bloc')
  assert.equal(parId.f, 'Entrée sur le FVG')
  assert.equal(parId.h, 'Setup valide')
  assert.equal(parId.j, 'Mon analyse du jour')
})

bloc('jugement A/B/C en dernier recours', () => {
  const j = new Map([['ext-1', 'Bonne patience'], ['m9', 'Ignoré : la capture a déjà un texte']])
  const c = Q.extraireCandidats(note('n3', [
    msg('m8', 'image', IMG('8'), 1, 'ext-1'),
    msg('m9', 'image', IMG('9'), 2),
    msg('m10', 'text', 'Mon texte à moi', 3),
  ]), j)
  assert.equal(c[0].phrase, 'Bonne patience', 'par extensionMessageId')
  assert.equal(c[1].phrase, 'Mon texte à moi', 'le texte de lui passe avant le jugement')
})

// ── Lot B : cartes de notes de cours ───────────────────────────────────────

bloc('lot B : la capture dit d\'ou vient sa phrase (sourceId)', () => {
  const c = Q.extraireCandidats(note('nb', [
    msg('i1', 'image', IMG('i1'), 1),
    msg('t1', 'text', 'Le prix revient dans le FVG avant de partir', 2),
    msg('i2', 'image', IMG('i2'), 3, null, ['FVG']),
  ]))
  assert.equal(c[0].sourceId, 't1')
  assert.equal(c[1].sourceId, null, 'tag seul : pas de bloc source')
})

bloc('lot B : amorce = premier tiers, coupe a un mot', () => {
  const t = 'Le Judas Swing piege les traders du mauvais cote avant le vrai mouvement de la session de New York.'
  const a = Q.amorcer(t)
  assert.ok(t.startsWith(a), 'le debut de SA phrase, mot pour mot')
  assert.ok(a.length >= Q.AMORCE_MIN && a.length <= Math.ceil(t.length / 3) + 1, `un tiers environ (${a.length} sur ${t.length})`)
  assert.equal(t[a.length], ' ', 'coupee a la fin d\'un mot')
  const long = 'Phrase longue '.repeat(40).trim()
  assert.ok(Q.amorcer(long).length <= Q.AMORCE_MAX, 'jamais plus de AMORCE_MAX')
  assert.equal(Q.amorcer('Trop court pour une carte.'), null)
  assert.equal(Q.amorcer('a'.repeat(50)), null, 'un seul mot : rien a completer proprement')
})

bloc('lot B : filtres des blocs de cours', () => {
  assert.ok(Q.estTitreSeul('<h2>Episode 12 : Market Maker Buy Model en detail</h2>'))
  assert.ok(!Q.estTitreSeul('<h2>Titre</h2><p>Puis un paragraphe de lui</p>'))
  assert.ok(Q.estLienNu('https://www.youtube.com/watch?v=abc123def456'))
  assert.ok(Q.estLienNu('<p><a href="https://youtu.be/x">https://youtu.be/x</a></p>'))
  assert.ok(Q.estLienNu('<a href="https://www.notion.so/Episode-12">Episode 12 Market Maker Buy Model video</a>'))
  assert.ok(!Q.estLienNu('<p>Voir <a href="https://x.y">ce live</a> : le prix a pris la liquidite avant de partir</p>'))
  const bon = 'Le Market Maker Buy Model commence par une phase de consolidation, puis une prise du SSL.'
  const cartes = Q.extraireCartesCours(note('nc', [
    msg('h', 'text', '<h1>ICT Mentorship 2022 Episode 12</h1>', 10, 'notion:h'),
    msg('l', 'text', '<p><a href="https://youtu.be/abc">https://youtu.be/abc</a></p>', 20, 'notion:l'),
    msg('court', 'text', '<p>A revoir demain</p>', 30, 'notion:c'),
    msg('meta', 'text', '📅 28/09/2026 12:55:01 • 🌐 MNQ1! un contexte assez long pour passer le seuil', 40),
    msg('img', 'image', IMG('x'), 50, 'notion:img'),
    msg('legende', 'text', 'La legende de la capture, deja une carte de capture a elle seule', 60, 'notion:img:legende'),
    msg('bon', 'text', `<p>${bon}</p>`, 70, 'notion:b', ['MMBM']),
    msg('url', 'text', 'https://www.tradingview.com/x/abcdef/ et https://www.tradingview.com/x/ghijkl/', 80),
    msg('dtitre', 'text', '<p>Le titre francais d\'un devoir, assez long pour le seuil</p>', 1, 'devoir:titre-fr:texte'),
    msg('struct', 'text', 'La phrase d\'un bloc d\'etude de prix, deja une phrase de capture', 350, 'etude-prix:1W:phrase'),
  ], 'Episode 12'), { contexte: 'ICT Mentorship 2022 · Episode 12', exclus: new Set(['legende']) })
  assert.deepEqual(cartes.map(c => c.messageId), ['bon'], 'titre, lien nu, bloc court, ligne de contexte, capture, phrase de capture, adresses seules, en-tete de devoir et bloc d\'etude ecartes')
  const c = cartes[0]
  assert.equal(c.genre, 'cours')
  assert.equal(c.image, null)
  assert.equal(c.phrase, bon, 'SON texte d\'origine, sans balise')
  assert.equal(c.contexte, 'ICT Mentorship 2022 · Episode 12')
  assert.ok(bon.startsWith(c.amorce))
  assert.deepEqual(c.tags, ['MMBM'])
  assert.deepEqual(Q.typesPossibles(c, ['MMBM', 'FVG', 'BSL', 'SSL']), ['phrase'], 'sans capture, jamais de question concept')
  const concept = Q.extraireCartesCours(note('nk', [
    msg('k1', 'text', 'Un bloc sans tag, ecarte quand on ne garde que ses notes de concept', 1),
    msg('k2', 'text', 'Le breaker est un order block qui a echoue puis a ete casse par le prix', 2, null, ['breaker']),
  ]), { contexte: 'Concept · breaker', seulementTagues: true })
  assert.deepEqual(concept.map(x => x.messageId), ['k2'])
})

const candCours = (id, phrase = `Sa phrase de cours numero ${id}, assez longue pour faire une carte`) =>
  ({ messageId: id, noteId: 'nc', noteTitre: 'Episode', jour: '2026-12-01', genre: 'cours', image: null, phrase, tags: [], contexte: 'ICT · Episode', amorce: Q.amorcer(phrase) })
const carteB = (id, type, boite, prochain, cree = '2026-11-01T10:00:00.000Z') =>
  ({ messageId: id, type, boite, prochaineAt: Q.instantDuJour(prochain).toISOString(), vues: 1, reussites: 0, createdAt: cree })
const candCapt = (id) =>({ messageId: id, noteId: 'n', noteTitre: 'N', jour: '2026-12-01', image: IMG(id), phrase: `phrase ${id}`, tags: [] })

bloc('lot B : captures et cours meles dans la meme session', () => {
  const candidats = [
    ...Array.from({ length: 5 }, (_, i) => candCapt(`k${i}`)),
    ...Array.from({ length: 2000 }, (_, i) => candCours(`c${i}`)),
  ]
  const s = Q.composerSession({ candidats, cartes: [], tousTags: [], jour: '2026-12-07', alea: Q.aleaGraine(4) })
  assert.equal(s.length, Q.SESSION_MAX)
  const genres = s.map(q => q.genre)
  assert.equal(genres.filter(g => g === 'capture').length, 5, '5 captures malgre 2 000 blocs de cours')
  assert.equal(genres.filter(g => g === 'cours').length, 5)
  for (let i = 1; i < 10 && i < 2 * 5; i++) assert.notEqual(genres[i], genres[i - 1], 'une a une tant que les deux genres ont des cartes')
  const qc = s.find(q => q.genre === 'cours')
  assert.equal(qc.type, 'phrase')
  assert.equal(qc.image, null)
  assert.ok(qc.amorce && qc.contexte && qc.phrase.startsWith(qc.amorce))
  const qk = s.find(q => q.genre === 'capture')
  assert.equal(qk.amorce, null)
  assert.equal(qk.contexte, null)
})

bloc('lot B : meme plafond de nouvelles, echues de cours d\'abord', () => {
  const candidats = [...Array.from({ length: 20 }, (_, i) => candCapt(`k${i}`)), ...Array.from({ length: 20 }, (_, i) => candCours(`c${i}`))]
  const deja = [
    ...Array.from({ length: 4 }, (_, i) => carteB(`c${i}`, 'phrase', 1, '2026-12-08', '2026-12-07T09:00:00.000Z')),
    ...Array.from({ length: 3 }, (_, i) => carteB(`k${i}`, 'phrase', 1, '2026-12-08', '2026-12-07T09:00:00.000Z')),
  ]
  const s = Q.composerSession({ candidats, cartes: deja, tousTags: [], jour: '2026-12-07', alea: Q.aleaGraine(8) })
  assert.equal(s.length, Q.NOUVELLES_PAR_JOUR - 7, 'cartes de cours et de captures ouvertes aujourd\'hui comptent ensemble')
  const echue = [carteB('c15', 'phrase', 2, '2026-12-06')]
  const e = Q.composerSession({ candidats, cartes: echue, tousTags: [], jour: '2026-12-07', alea: Q.aleaGraine(8) })
  assert.equal(e[0].messageId, 'c15', 'une carte de cours echue passe d\'abord')
  assert.equal(e[0].nouvelle, false)
  assert.equal(e[0].genre, 'cours')
})

bloc('lot B : filtre Tout / Captures / Notes de cours', () => {
  assert.deepEqual(Q.FILTRES_QUIZ.map(f => f.libelle), ['Tout', 'Captures', 'Notes de cours'])
  assert.equal(Q.lireFiltre('cours'), 'cours')
  assert.equal(Q.lireFiltre('captures'), 'captures')
  assert.equal(Q.lireFiltre('n importe quoi'), 'tout')
  assert.equal(Q.lireFiltre(undefined), 'tout')
  const candidats = [...Array.from({ length: 12 }, (_, i) => candCapt(`k${i}`)), ...Array.from({ length: 12 }, (_, i) => candCours(`c${i}`))]
  const echues = [carteB('k1', 'phrase', 2, '2026-12-06'), carteB('c1', 'phrase', 2, '2026-12-06')]
  const cours = Q.composerSession({ candidats, cartes: echues, tousTags: [], jour: '2026-12-07', alea: Q.aleaGraine(1), filtre: 'cours' })
  assert.ok(cours.length > 0 && cours.every(q => q.genre === 'cours'), 'echues comprises')
  assert.ok(cours.some(q => q.messageId === 'c1' && !q.nouvelle))
  const capt = Q.composerSession({ candidats, cartes: echues, tousTags: [], jour: '2026-12-07', alea: Q.aleaGraine(1), filtre: 'captures' })
  assert.ok(capt.length > 0 && capt.every(q => q.genre === 'capture'))
  const sansAmorce = { ...candCours('z'), amorce: null }
  assert.equal(Q.composerSession({ candidats: [sansAmorce], cartes: [], tousTags: [], jour: '2026-12-07', alea: Q.aleaGraine(1) }).length, 0, 'une carte de cours sans amorce ne sort pas')
})

bloc('lot B : stockage sans migration, borne au membre', () => {
  const serveur = lire('src/lib/quiz-serveur.ts')
  assert.ok(serveur.includes("type === 'phrase' ? ['image', 'text'] : ['image']"), 'un bloc de texte ne repond qu\'a une question phrase')
  assert.ok(/where: \{ userId, deletedAt: null, AND:/.test(serveur), 'notes de cours bornees au membre')
  assert.ok(serveur.includes('note: { userId, deletedAt: null, ...horsSeries }'), 'blocs tagues bornes au membre')
  assert.ok(serveur.includes('"userId" = ${userId} and "deletedAt" is null'), 'formations libres bornees au membre')
  assert.ok(!/ALTER TABLE|CREATE TABLE/i.test(serveur))
  const sql = lire('prisma/migrations-manual/20261207150000_quiz.sql')
  assert.ok(sql.includes(`CHECK ("type" IN ('phrase', 'concept'))`), 'la contrainte reste : une carte de cours est une carte phrase')
})

bloc('boites de Leitner : 1, 2, 4, 7, 15, 30 jours', () => {
  assert.deepEqual([...Q.INTERVALLES], [1, 2, 4, 7, 15, 30])
  const j = '2026-12-07'
  assert.deepEqual(Q.apresReponse(0, true, j), { boite: 1, prochainJour: '2026-12-08' })
  assert.deepEqual(Q.apresReponse(1, true, j), { boite: 2, prochainJour: '2026-12-09' })
  assert.deepEqual(Q.apresReponse(2, true, j), { boite: 3, prochainJour: '2026-12-11' })
  assert.deepEqual(Q.apresReponse(3, true, j), { boite: 4, prochainJour: '2026-12-14' })
  assert.deepEqual(Q.apresReponse(4, true, j), { boite: 5, prochainJour: '2026-12-22' })
  assert.deepEqual(Q.apresReponse(5, true, j), { boite: 6, prochainJour: '2027-01-06' })
  assert.deepEqual(Q.apresReponse(6, true, j), { boite: 6, prochainJour: '2027-01-06' }, 'plafond a 30 jours')
  assert.deepEqual(Q.apresReponse(5, false, j), { boite: 1, prochainJour: '2026-12-08' }, 'a revoir = boite 1')
  assert.deepEqual(Q.apresReponse(0, false, j), { boite: 1, prochainJour: '2026-12-08' })
  const at = Q.instantDuJour('2026-12-08')
  assert.equal(Q.estEchue(at, '2026-12-07'), false)
  assert.equal(Q.estEchue(at, '2026-12-08'), true)
  assert.equal(Q.estEchue(at.toISOString(), '2026-12-09'), true)
})

bloc('hasard reproductible et melange', () => {
  const a = Q.aleaGraine('u1:2026-12-07'), b = Q.aleaGraine('u1:2026-12-07')
  const sa = [a(), a(), a()], sb = [b(), b(), b()]
  assert.deepEqual(sa, sb)
  assert.ok(sa.every(x => x >= 0 && x < 1))
  const m = Q.melanger([1, 2, 3, 4, 5], Q.aleaGraine(1))
  assert.deepEqual([...m].sort(), [1, 2, 3, 4, 5])
})

bloc('choix d\'une question concept', () => {
  const tous = ['order block', 'FVG', 'BSL', 'SSL', 'PWH', 'fvg']
  const t = Q.tirerChoix(['FVG'], tous, Q.aleaGraine(3))
  assert.equal(t.bonne, 'FVG')
  assert.equal(t.choix.length, 4)
  assert.ok(t.choix.includes('FVG'))
  assert.equal(t.choix.filter(c => c.toLowerCase() === 'fvg').length, 1, 'pas de leurre qui est la bonne reponse a la casse pres')
  assert.equal(Q.tirerChoix(['FVG'], ['FVG', 'BSL'], Q.aleaGraine(3)), null, 'moins de 2 leurres : pas de question')
  assert.equal(Q.tirerChoix(['FVG'], ['FVG', 'BSL', 'SSL'], Q.aleaGraine(3)).choix.length, 3)
  assert.equal(Q.tirerChoix([], tous, Q.aleaGraine(3)), null)
})

const cand = (id, phrase, tags = []) => ({ messageId: id, noteId: 'n', noteTitre: 'N', jour: '2026-12-01', image: IMG(id), phrase, tags })
const carte = (id, type, boite, prochain, cree = '2026-11-01T10:00:00.000Z') =>
  ({ messageId: id, type, boite, prochaineAt: Q.instantDuJour(prochain).toISOString(), vues: 1, reussites: 0, createdAt: cree })

bloc('session : echues d\'abord, 10 au plus', () => {
  const candidats = Array.from({ length: 30 }, (_, i) => cand(`c${i}`, `phrase ${i}`))
  const cartes = [carte('c3', 'phrase', 2, '2026-12-05'), carte('c1', 'phrase', 1, '2026-12-07'), carte('c2', 'phrase', 4, '2026-12-20')]
  const s = Q.composerSession({ candidats, cartes, tousTags: [], jour: '2026-12-07', alea: Q.aleaGraine(9) })
  assert.equal(s.length, 10)
  assert.deepEqual(s.slice(0, 2).map(q => q.messageId), ['c3', 'c1'], 'la plus en retard d\'abord')
  assert.ok(!s.some(q => q.messageId === 'c2'), 'pas encore echue')
  assert.ok(s.slice(2).every(q => q.nouvelle && q.boite === 0))
  assert.equal(new Set(s.map(q => q.messageId)).size, 10, 'une capture une fois par session')
})

bloc('session : plafond des nouvelles du jour', () => {
  const candidats = Array.from({ length: 30 }, (_, i) => cand(`c${i}`, `p${i}`))
  const deja = Array.from({ length: 7 }, (_, i) => carte(`c${i}`, 'phrase', 1, '2026-12-08', '2026-12-07T09:00:00.000Z'))
  const s = Q.composerSession({ candidats, cartes: deja, tousTags: [], jour: '2026-12-07', alea: Q.aleaGraine(2) })
  assert.equal(s.length, Q.NOUVELLES_PAR_JOUR - 7, 'il en a deja ouvert 7 aujourd\'hui')
  const fini = Array.from({ length: 10 }, (_, i) => carte(`c${i}`, 'phrase', 1, '2026-12-08', '2026-12-07T09:00:00.000Z'))
  assert.equal(Q.composerSession({ candidats, cartes: fini, tousTags: [], jour: '2026-12-07', alea: Q.aleaGraine(2) }).length, 0, 'quiz du jour termine')
})

bloc('session : types de question et cartes orphelines', () => {
  const tous = ['FVG', 'BSL', 'SSL', 'order block']
  const candidats = [cand('p', 'phrase seule'), cand('t', null, ['FVG']), cand('pt', 'les deux', ['BSL'])]
  assert.deepEqual(Q.typesPossibles(candidats[0], tous), ['phrase'])
  assert.deepEqual(Q.typesPossibles(candidats[1], tous), ['concept'])
  assert.deepEqual(Q.typesPossibles(candidats[2], tous), ['phrase', 'concept'])
  assert.deepEqual(Q.typesPossibles(candidats[1], ['FVG', 'BSL']), [], 'pas assez de tags pour un choix')
  const s = Q.composerSession({ candidats, cartes: [carte('disparue', 'phrase', 2, '2026-12-01')], tousTags: tous, jour: '2026-12-07', alea: Q.aleaGraine(5) })
  assert.equal(s.length, 3, 'la carte dont la capture a disparu est sautee')
  const c = s.find(q => q.messageId === 't')
  assert.equal(c.type, 'concept')
  assert.ok(c.choix.includes(c.bonne))
  const connue = Q.composerSession({ candidats: [cand('pt', 'x', ['BSL'])], cartes: [carte('pt', 'phrase', 3, '2027-01-01')], tousTags: tous, jour: '2026-12-07', alea: Q.aleaGraine(5) })
  assert.deepEqual(connue.map(q => q.type), ['concept'], 'l\'autre type de la meme capture reste a ouvrir')
})

bloc('serie, points et medailles', () => {
  let p = { ...Q.PROFIL_VIDE }
  p = Q.profilApres(p, true, '2026-12-05')
  assert.deepEqual(p, { points: 10, serie: 1, meilleureSerie: 1, dernierJour: '2026-12-05', sues: 1, vues: 1 })
  p = Q.profilApres(p, false, '2026-12-05')
  assert.equal(p.serie, 1, 'meme jour : la serie ne bouge pas')
  assert.equal(p.points, 12)
  p = Q.profilApres(p, true, '2026-12-06')
  assert.equal(p.serie, 2)
  assert.equal(Q.serieEnCours(p, '2026-12-07'), 2, 'hier compte encore')
  assert.equal(Q.serieEnCours(p, '2026-12-08'), 0, 'un jour saute : serie perdue')
  p = Q.profilApres(p, true, '2026-12-09')
  assert.equal(p.serie, 1)
  assert.equal(p.meilleureSerie, 2)
  assert.deepEqual(Q.MEDAILLES.map(m => m.seuil), [10, 50, 200, 500])
  assert.deepEqual(Q.medaillesFranchies(9, 10).map(m => m.nom), ['Bronze'])
  assert.deepEqual(Q.medaillesFranchies(10, 11), [])
  assert.deepEqual(Q.medaillesDe(60).map(m => m.nom), ['Bronze', 'Argent'])
  assert.deepEqual(Q.prochaineMedaille(60), { medaille: Q.MEDAILLES[2], reste: 140 })
  assert.equal(Q.prochaineMedaille(500), null)
  assert.equal(Q.libelleCartes(1), '1 carte')
  assert.equal(Q.libelleCartes(3), '3 cartes')
})

bloc('migration fermee et additive, jamais appliquee par le code', () => {
  const sql = lire('prisma/migrations-manual/20261207150000_quiz.sql')
  for (const t of ['QuizCarte', 'QuizProfil']) {
    assert.ok(sql.includes(`CREATE TABLE IF NOT EXISTS "${t}"`))
    assert.ok(sql.includes(`ALTER TABLE "${t}" ENABLE ROW LEVEL SECURITY`))
    assert.ok(sql.includes(`REVOKE ALL ON TABLE "${t}" FROM anon, authenticated`))
  }
  assert.ok(/REFERENCES "Message"\("id"\) ON DELETE CASCADE/.test(sql))
  assert.ok(sql.includes('"QuizCarte_userId_messageId_type_key"'))
  assert.ok(sql.includes("NOTIFY pgrst, 'reload schema'"))
  assert.ok(!/DROP |DELETE FROM|TRUNCATE/i.test(sql.replace(/ON DELETE CASCADE/g, '')))
  const serveur = lire('src/lib/quiz-serveur.ts')
  assert.ok(serveur.includes('tableAbsente'), 'absence de table toleree')
  assert.ok(!/prisma\.note\.(create|update|upsert)/.test(serveur), 'le quiz ne cree aucune Note')
  assert.ok(serveur.includes('note: { userId, deletedAt: null }'), 'une reponse ne vise que ses captures')
})

bloc('entree discrete sur l\'accueil, ReviewDeck intact', () => {
  const accueil = lire('src/app/page.tsx')
  assert.ok(accueil.includes('compterQuizDuJour'))
  const carte = lire('src/components/NoteMapCanvas.tsx')
  assert.ok(carte.includes('href="/quiz"'))
  assert.ok(carte.includes('Quiz du jour'))
  assert.ok(lire('src/app/review/page.tsx').includes('ReviewDeck'))
})

console.log(`\n${n} blocs ok`)
