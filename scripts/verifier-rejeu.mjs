// Verification HORS LIGNE (07/12/2026) du rejeu d'une position (lot 5) : la
// logique pure (src/lib/rejeu-pur.ts), la place des blocs dans la note, la
// relecture d'un rejeu (etapes, etat d'esprit, mots d'un clic, qualite A/B/C),
// les reglages dans Note.cours (sans adresse, donc ignores par lireCours), le
// trade retrouve dans sa seance, les captures du Carnet proposees, l'exclusion
// du pull du Carnet et du calendrier, et l'entree depuis la fiche du trade.
// Aucune base touchee.
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import './resoudre-ts.mjs'

const R = await import('../src/lib/rejeu-pur.ts')
const C = await import('../src/lib/cours-pur.ts')
const J = await import('../src/lib/journal-du-jour-pur.ts')
let n = 0
const bloc = (nom, f) => { f(); n++; console.log('ok ', nom) }
const lire = p => readFileSync(new URL('../' + p, import.meta.url), 'utf8')

const URL_IMG = k => `https://x.supabase.co/storage/v1/object/public/extension-images/u1/images/rejeu-${k}.png`
const msg = (id, type, content, order, ext = null) => ({ id, type, content, order, extensionMessageId: ext })

bloc('source, bornes, mots et qualites', () => {
  assert.equal(R.SOURCE_REJEU, 'rejeu')
  assert.ok(R.ETAPES_MAX >= 20, 'une position se rejoue sur une vingtaine de bougies au moins')
  assert.deepEqual([...R.QUALITES], ['A', 'B', 'C'])
  assert.ok(R.MOTS_ETAT.includes('FOMO'), 'FOMO reste en anglais')
  assert.ok(R.MOTS_ETAT.includes('Patient'))
})

bloc('place des blocs : en-tete puis etapes', () => {
  assert.equal(R.ordreEtape(1, 'capture'), 101)
  assert.equal(R.ordreEtape(1, 'phrase'), 150)
  assert.equal(R.ordreEtape(12, 'capture'), 1201)
  assert.ok(R.BLOCS_TEXTE.setup < R.ordreEtape(1, 'capture'))
  assert.throws(() => R.ordreEtape(0, 'capture'))
  assert.throws(() => R.ordreEtape(R.ETAPES_MAX + 1, 'phrase'))
  assert.equal(R.idBlocEtape(3, 'phrase'), 'rejeu:e3:phrase')
  assert.equal(R.idBlocTexte('qualite'), 'rejeu:qualite:texte')
})

bloc('bloc d un message : par identifiant, sinon par place et type', () => {
  assert.deepEqual(R.blocDuMessage({ extensionMessageId: 'rejeu:e3:capture', order: 0, type: 'image' }), { type: 'etape', n: 3, role: 'capture' })
  assert.deepEqual(R.blocDuMessage({ extensionMessageId: 'rejeu:e3:phrase', order: 0, type: 'text' }), { type: 'etape', n: 3, role: 'phrase' })
  assert.equal(R.blocDuMessage({ extensionMessageId: 'rejeu:e3:capture', order: 0, type: 'text' }), null)
  assert.equal(R.blocDuMessage({ extensionMessageId: 'rejeu:e99:phrase', order: 0, type: 'text' }), null)
  assert.deepEqual(R.blocDuMessage({ extensionMessageId: 'rejeu:etat:texte', order: 0, type: 'text' }), { type: 'texte', cle: 'etat' })
  assert.equal(R.blocDuMessage({ extensionMessageId: 'rejeu:autre:texte', order: 0, type: 'text' }), null)
  assert.deepEqual(R.blocDuMessage({ order: 3, type: 'text' }), { type: 'texte', cle: 'qualite' })
  assert.deepEqual(R.blocDuMessage({ order: 501, type: 'image' }), { type: 'etape', n: 5, role: 'capture' })
  assert.deepEqual(R.blocDuMessage({ order: 550, type: 'text' }), { type: 'etape', n: 5, role: 'phrase' })
  assert.equal(R.blocDuMessage({ order: 502, type: 'image' }), null)
  assert.equal(R.blocDuMessage({ order: 3, type: 'image' }), null)
})

bloc('reglages dans Note.cours, sans adresse : lireCours le refuse', () => {
  const cours = R.coursDuRejeu({ tradeRef: 'seg-1', seanceId: 'note-1', instrument: 'NQ1!', ordre: 2, jour: '2026-12-04' })
  assert.deepEqual(R.reglagesDuCours(cours), { tradeRef: 'seg-1', seanceId: 'note-1', instrument: 'NQ1!', ordre: 2, jour: '2026-12-04' })
  assert.equal(C.lireCours(cours), null)
  assert.deepEqual(R.reglagesDuCours(null), { tradeRef: null, seanceId: null, instrument: null, ordre: null, jour: null })
  assert.equal(R.reglagesDuCours({ rejeu: { tradeRef: 'a b', jour: '04/12/2026', ordre: 0 } }).tradeRef, null)
})

bloc('le trade retrouve dans sa seance : place, instrument, jour de Paris', () => {
  const trades = [
    { id: 'seg-a', startedAt: Date.UTC(2026, 11, 4, 14, 30) },
    { id: 'seg-b', startedAt: Date.UTC(2026, 11, 4, 23, 30), instrument: '  NQ1! ' },
    { id: 'seg-c', origine: 'captures', dateEntree: Date.UTC(2026, 11, 5, 9) },
  ]
  assert.deepEqual(R.tradeDeLaSeance(trades, 'seg-b'), { ordre: 2, instrument: 'NQ1!', jour: '2026-12-05' }, '23 h 30 UTC = le lendemain a Paris')
  assert.equal(R.tradeDeLaSeance(trades, 'seg-c').jour, '2026-12-05')
  assert.equal(R.tradeDeLaSeance(trades, 'seg-z'), null)
  assert.equal(R.tradeDeLaSeance(null, 'seg-a'), null)
  assert.equal(R.titreRejeu('NQ1!', '2026-12-05'), 'Rejeu NQ1! du 05/12/2026')
  assert.equal(R.titreRejeu(null, null), 'Rejeu de la position')
})

bloc('lecture : etapes dans l ordre, une capture par etape, textes', () => {
  const note = {
    id: 'r1', title: 'Rejeu NQ1! du 05/12/2026', cours: R.coursDuRejeu({ tradeRef: 'seg-b', seanceId: 'n1', instrument: 'NQ1!', ordre: 2, jour: '2026-12-05' }),
    messages: [
      msg('m3', 'image', URL_IMG(3), 301, 'rejeu:e3:capture'),
      msg('m1', 'image', URL_IMG(1), 101, 'rejeu:e1:capture'),
      msg('m1b', 'image', URL_IMG('1b'), 101),
      msg('p1', 'text', '<p>Prise de liquidite sous le low</p>', 150, 'rejeu:e1:phrase'),
      msg('p2', 'text', '<p>Attente du retour dans le FVG</p>', 250),
      msg('e', 'text', '<p>Calme, mais pressé de rentrer</p>', 1, 'rejeu:etat:texte'),
      msg('w', 'text', '<p>Patient · FOMO · inconnu</p>', 2, 'rejeu:mots:texte'),
      msg('q', 'text', '<p>b+</p>', 3, 'rejeu:qualite:texte'),
      msg('s', 'text', '<p>Propre : displacement net</p>', 4),
      msg('vide', 'text', '<p> </p>', 450, 'rejeu:e4:phrase'),
    ],
  }
  const r = R.lireRejeu(note)
  assert.deepEqual(r.etapes.map(e => e.numero), [1, 2, 3])
  assert.equal(r.etapes[0].capture.id, 'm1', 'une seule capture par etape')
  assert.equal(r.etapes[0].phrase, 'Prise de liquidite sous le low')
  assert.equal(r.etapes[1].capture, null)
  assert.equal(r.etat.texte, 'Calme, mais pressé de rentrer')
  assert.deepEqual(r.mots, ['Patient', 'FOMO'])
  assert.equal(r.qualite, 'B+')
  assert.equal(r.setup.texte, 'Propre : displacement net')
  assert.equal(R.prochaineEtape(r), 4)
  assert.equal(R.etapeLibre(r, 2), true)
  assert.equal(R.etapeLibre(r, 1), false)
  assert.ok(R.captureDuRejeu(r, 'm3'))
  assert.ok(!R.captureDuRejeu(r, 'm1b'))
})

bloc('ecritures : en-tete, mots, qualite, phrases', () => {
  assert.deepEqual(R.ecritureTexte('etat', '  Serein <3 '), { ordre: 1, idExt: 'rejeu:etat:texte', html: '<p>Serein &lt;3</p>' })
  assert.equal(R.ecritureTexte('etat', '').html, '')
  assert.equal(R.ecritureTexte('mots', ['FOMO', 'Calme']).html, '<p>Calme · FOMO</p>')
  assert.equal(R.ecritureTexte('mots', []).html, '')
  assert.equal(R.ecritureTexte('mots', ['Inconnu']), null)
  assert.equal(R.ecritureTexte('mots', 'Calme'), null)
  assert.equal(R.ecritureTexte('qualite', 'a').html, '<p>A</p>')
  assert.equal(R.ecritureTexte('qualite', 'C-').html, '<p>C-</p>')
  assert.equal(R.ecritureTexte('qualite', '').html, '')
  assert.equal(R.ecritureTexte('qualite', 'D'), null)
  assert.equal(R.ecritureTexte('setup', 'ligne\nsuivante').html, '<p>ligne suivante</p>')
  assert.equal(R.ecritureTexte('inconnu', 'x'), null)
  assert.deepEqual(R.ecriturePhrase(2, 'BE au premier TP'), { ordre: 250, idExt: 'rejeu:e2:phrase', html: '<p>BE au premier TP</p>' })
  assert.equal(R.ecriturePhrase(0, 'x'), null)
  assert.ok(R.ecriturePhrase(1, 'x'.repeat(R.PHRASE_MAX + 50)).html.length <= R.PHRASE_MAX + 7)
  assert.equal(R.nomCaptureRejeu(3, 1765000000000, 'image/png'), 'rejeu-e3-1765000000000.png')
})

bloc('captures du trade dans le Carnet : celles du trade, dans l ordre, sans doublon', () => {
  const m = (type, content, order, tradeRef) => ({ type, content, order, tradeRef })
  const urls = R.capturesDuTrade([
    m('image', `<img src="${URL_IMG('b')}">`, 20, 'seg-b'),
    m('image', URL_IMG('a'), 10, 'seg-b'),
    m('image', URL_IMG('a'), 30, 'seg-b'),
    m('image', URL_IMG('x'), 5, 'seg-a'),
    m('text', 'pas une image', 1, 'seg-b'),
    m('image', 'pas une adresse', 40, 'seg-b'),
  ], 'seg-b')
  assert.deepEqual(urls, [URL_IMG('a'), URL_IMG('b')])
})

bloc('hors du pull du Carnet et du calendrier', () => {
  assert.equal(J.SOURCE_REJEU, 'rejeu')
  assert.match(lire('src/app/api/notes/route.ts'), /notIn: \[[^\]]*'rejeu'/)
  assert.match(lire('src/lib/journal-du-jour-pur.ts'), /HORS_CALENDRIER[^\n]*SOURCE_REJEU/)
})

bloc('entree depuis la fiche du trade, route et page', () => {
  const fiche = lire('src/components/mes-trades/FicheDetail.tsx')
  assert.match(fiche, /<BoutonRejeu seanceId=\{trade\.noteId\} tradeRef=\{trade\.segmentId\} \/>/)
  const route = lire('src/app/api/journal/rejeu/route.ts')
  assert.match(route, /captureAcceptee\(/)
  for (const m of ['GET', 'POST', 'PATCH', 'DELETE']) assert.match(route, new RegExp(`export async function ${m}`))
  assert.match(lire('src/app/journal/rejeu/[id]/page.tsx'), /lireRejeuMembre\(user\.id, id\)/)
  assert.equal(R.lienRejeu('r1'), '/journal/rejeu/r1')
  assert.equal(R.lienTrade('seg-b'), '/journal?trade=seg-b')
})

bloc('aucun tiret cadratin dans les fichiers du lot', () => {
  for (const p of ['src/lib/rejeu-pur.ts', 'src/lib/rejeu-serveur.ts', 'src/components/rejeu/RejeuPosition.tsx',
    'src/components/rejeu/BoutonRejeu.tsx', 'src/app/api/journal/rejeu/route.ts', 'src/app/journal/rejeu/[id]/page.tsx']) {
    assert.ok(!lire(p).includes('—'), p)
  }
})

console.log(`\n${n} blocs verifies`)
