// Verification locale de la RELECTURE d'une note (04/12/2026, retour de Brice du
// 30/11 : « verifier que les traits de prix et ajouts recents s'y affichent »).
// Aucune base, aucun reseau : les fonctions pures (src/lib/relecture-contenus-pur.ts)
// tournent sur des cas construits, et le cablage (DocumentView, ReviewDeck, page
// /review) est controle sur son texte. Node 22 retire les types : ce script
// importe les .ts directement.
//
//   node scripts/verifier-relecture-contenus.mjs
//
// Sort en code 1 au premier ecart.

import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import './resoudre-ts.mjs'
const R = await import('../src/lib/relecture-contenus-pur.ts')

let blocs = 0
const bloc = (nom, f) => { f(); blocs++; console.log(`ok ${blocs}. ${nom}`) }
const lire = (p) => readFileSync(new URL('../' + p, import.meta.url), 'utf8')
// fr-FR groupe les milliers par une espace fine insecable : on la ramene a une espace pour comparer
const plat = (s) => s.replace(/[  ]/g, ' ')

const msg = (id, order, type = 'text', o = {}) => ({ id, noteId: 'n', content: `<p>${id}</p>`, order, type, ...o })

bloc('blocs non places : ceux qu aucun noeud ne porte, dans l ordre de la note, sans les meta', () => {
  const messages = [msg('c', 3, 'image'), msg('a', 1), msg('m', 0, 'meta'), msg('b', 2, 'text', { tradeRef: 't1' }), msg('d', 4, 'screenshot')]
  const nodes = [{ messageId: 'a' }, { messageId: null }, { messageId: 'zz' }]
  assert.deepEqual(R.blocsNonPlaces(nodes, messages).map(m => m.id), ['b', 'c', 'd'])
  assert.deepEqual(R.blocsNonPlaces([], []), [])
  // tout est pose : rien en plus
  assert.deepEqual(R.blocsNonPlaces(messages.map(m => ({ messageId: m.id })), messages), [])
})

bloc('noeud orphelin : bloc parti de la note sans copie de travail', () => {
  const ids = new Set(['a'])
  assert.equal(R.noeudOrphelin({ kind: 'message', messageId: 'x', content: null }, ids), true)
  assert.equal(R.noeudOrphelin({ kind: 'message', messageId: 'x', content: '<p>copie</p>' }, ids), false)
  assert.equal(R.noeudOrphelin({ kind: 'message', messageId: 'a', content: null }, ids), false)
  assert.equal(R.noeudOrphelin({ kind: 'text', messageId: null, content: '<p>libre</p>' }, ids), false)
})

const ligne = (t) => R.resumePrix(t).map(p => plat(p.valeur ? `${p.label} ${p.valeur}` : p.label)).join(' | ')

bloc('ligne de prix : tout ce qui est tape, dans l ordre de lecture', () => {
  const t = { instrument: 'NQ', r: 2, prix: { sens: 'achat', entree: 21450.25, stop: 21420, tp: 21510, sortie: 21505.5, partiels: [{ prix: 21480 }, { prix: 21495, taille: 1 }] } }
  assert.equal(ligne(t), 'Achat NQ | Entrée 21 450,25 | Stop 21 420 | TP 21 510 | Partiels 21 480, 21 495 | Sortie 21 505,5 | R 2')
})

bloc('ligne de prix : R prevu calcule quand le R n est pas saisi, rien de devine sinon', () => {
  assert.equal(ligne({ prix: { entree: 100, stop: 90, tp: 125 } }), 'Entrée 100 | Stop 90 | TP 125 | R prévu 2,5')
  // pas de sens choisi : on n en deduit pas un du stop
  assert.ok(!ligne({ prix: { entree: 100, stop: 90 } }).includes('Achat'))
  assert.equal(ligne({ prix: { sens: 'vente' } }), 'Vente')
  assert.equal(ligne({ prix: { entree: 1.08512 } }), 'Entrée 1,08512')
  assert.equal(ligne({ prix: { partiels: [{ prix: 5 }] } }), 'Partiel 5')
})

bloc('ligne de prix : vide sans prix, valeurs abimees ignorees', () => {
  assert.deepEqual(R.resumePrix({}), [])
  assert.deepEqual(R.resumePrix({ prix: null, r: null, instrument: '  ' }), [])
  assert.deepEqual(R.resumePrix({ prix: { entree: 'x', stop: NaN, tp: Infinity, partiels: [null, { prix: 'y' }] } }), [])
  assert.equal(ligne({ r: 0 }), 'R 0')
})

const U = await import('../src/lib/utils.ts')
bloc('bloc image en URL nue : l image seule, sans l URL en texte dessous', () => {
  const url = 'https://x.supabase.co/storage/v1/object/public/c/a.png'
  assert.deepEqual(U.parseBlockContent(url, 'screenshot'), { imgSrc: url, text: '' })
  assert.deepEqual(U.parseBlockContent('  ' + url + '\n', 'image'), { imgSrc: url, text: '' })
  assert.deepEqual(U.parseBlockContent('data:image/png;base64,AAAA', 'capture'), { imgSrc: 'data:image/png;base64,AAAA', text: '' })
  // la balise <img> avec legende garde sa legende
  assert.deepEqual(U.parseBlockContent(`<p>Legende</p><img src="${url}">`, 'image'), { imgSrc: url, text: 'Legende' })
  // un bloc texte qui n est qu une adresse reste du texte
  assert.deepEqual(U.parseBlockContent(url, 'text'), { imgSrc: null, text: url })
})

bloc('cablage : la relecture montre les ajouts et les prix', () => {
  const dv = lire('src/components/DocumentView.tsx')
  assert.match(dv, /avecNonPlaces/)
  assert.match(dv, /blocsNonPlaces\(nodes, messages\)/)
  assert.match(dv, /Ajouté depuis ton tri/)
  assert.match(dv, /noeudOrphelin/)
  const rd = lire('src/components/ReviewDeck.tsx')
  assert.match(rd, /readOnly embedded avecNonPlaces/)
  assert.match(rd, /resumePrix\(t\)/)
  assert.match(rd, /<TradeBadge meta=\{m\} \/>/)
  const page = lire('src/app/review/page.tsx')
  assert.match(page, /prix: t\.prix \?\? null/)
  // l edition (canvas, vue document de la note) ne change pas : le panneau y porte deja les non places
  assert.doesNotMatch(lire('src/components/StudyLayout.tsx'), /avecNonPlaces/)
})

console.log(`\n${blocs} blocs verifies.`)
