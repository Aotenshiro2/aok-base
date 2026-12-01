// Verification HORS LIGNE de « Proposer une reponse » aux questions des lecons (01/12/2026) : normalisation,
// themes (memes motifs que catalogue/outils/questions_passages.py), termes, choix des passages par role,
// consigne et nettoyage du brouillon, corps de la route (action proposer). Aucune base, aucun reseau.
//
// Lancement (depuis apps/journal-d-etude) : node scripts/verifier-questions-proposer.mjs

import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import * as P from '../src/lib/academie/questions-proposer-pur.ts'
import * as Q from '../src/lib/academie/questions-lecons.ts'

let blocs = 0
function bloc(nom, fn) {
  fn()
  blocs++
  console.log(`ok  ${nom}`)
}

const THEMES = [
  { slug: 'structure-de-marche', titre: 'Structure', motifs: ['\\bmss\\b', '\\bbos\\b', '\\bms\\b', 'market structure', 'market shift', 'break of structure'] },
  { slug: 'imbalance-fvg', titre: 'FVG', motifs: ['\\bfvg\\b', 'fair value gap', '\\bimbalances?\\b', '\\bdesequilibre'] },
  { slug: 'casse', titre: 'Motif illisible', motifs: ['(('] },
]
const C = P.compilerThemes(THEMES)
const Q10 = { module_slug: 'les-bases-smart-money', module_titre: 'Les bases Smart Money', module_ordre: 2, lecon_slug: 'cours-10-ms-vs-mss-vs-bos', lecon_titre: 'Cours.10 - MS vs MSS vs BOS', lecon_ordre: 14 }
const QUESTION = "Bonjour. Franchement la différence entre MS, MSS et BOS n'est pas très claire pour moi après ce cours. Est-ce qu'il existe une autre vidéo plus détaillée ?"

const passage = (o) => ({ document: null, page: null, debut_s: null, fin_s: null, themes: [], ...o })
const CANDIDATS = [
  passage({ id: 'pdf-384', module_slug: 'la-formation-complete', module_titre: 'Smart Money Technique', module_ordre: 3, lecon_slug: 'pdf-maitrise-des-marches', lecon_titre: '[PDF] Maitrise des Marchés', lecon_ordre: 1, source: 'pdf', document: 'Maîtrise des Marchés 2026', page: 384, texte: 'MS vs MSS vs BOS Quel est la vrai différence entre ces trois termes similaire ?', themes: ['structure-de-marche'] }),
  passage({ id: 'pdf-385', module_slug: 'la-formation-complete', module_titre: 'Smart Money Technique', module_ordre: 3, lecon_slug: 'pdf-maitrise-des-marches', lecon_titre: '[PDF] Maitrise des Marchés', lecon_ordre: 1, source: 'pdf', document: 'Maîtrise des Marchés 2026', page: 385, texte: 'Market Shift Le Market shift est synonyme changement de sens.', themes: ['structure-de-marche'] }),
  passage({ id: 'pdf-10', module_slug: 'la-formation-complete', module_titre: 'Smart Money Technique', module_ordre: 3, lecon_slug: 'pdf-maitrise-des-marches', lecon_titre: '[PDF] Maitrise des Marchés', lecon_ordre: 1, source: 'pdf', document: 'Maîtrise des Marchés 2026', page: 10, texte: 'Le fair value gap est un desequilibre.', themes: ['imbalance-fvg'] }),
  passage({ id: 'v-10', ...Q10, source: 'video', debut_s: 0, fin_s: 60, texte: 'On va parler du market shift, du market structure shift et du break of structure, MS, MSS et BOS.', themes: ['structure-de-marche'] }),
  passage({ id: 'v-loin', module_slug: 'la-formation-complete', module_titre: 'Smart Money Technique', module_ordre: 3, lecon_slug: 'cours-structure', lecon_titre: 'Structure', lecon_ordre: 8, source: 'video', debut_s: 125, fin_s: 200, texte: 'Le MSS confirme le changement, le BOS continue la tendance.', themes: ['structure-de-marche'] }),
  passage({ id: 'v-avant', module_slug: 'novice-en-trading', module_titre: 'Novice', module_ordre: 1, lecon_slug: 'intro', lecon_titre: 'Intro', lecon_ordre: 1, source: 'video', debut_s: 0, fin_s: 60, texte: 'Le MSS et le BOS en deux mots.', themes: ['structure-de-marche'] }),
]

bloc('normaliser : minuscules, sans accents, apostrophe droite', () => {
  assert.equal(P.normaliser('Différence d’Équilibre'), "difference d'equilibre")
})

bloc('themes : memes motifs, motif illisible ignore', () => {
  assert.deepEqual(P.themesDe(`${QUESTION} ${Q10.lecon_titre}`, C), ['structure-de-marche'])
  assert.deepEqual(P.themesDe('rien a voir', C), [])
})

bloc('termes : sigles et mots porteurs, sans mots vides', () => {
  const t = P.termesDe(QUESTION, Q10.lecon_titre)
  for (const s of ['ms', 'mss', 'bos']) assert.ok(t.includes(s), s)
  for (const v of ['bonjour', 'franchement', 'video', 'difference']) assert.ok(!t.includes(v), v)
})

bloc('choix : la page du PDF d abord, puis cette lecon, plus loin, autre angle', () => {
  const themesQ = P.themesDe(`${QUESTION} ${Q10.lecon_titre}`, C)
  const ch = P.choisirPassages(CANDIDATS, Q10, themesQ, P.termesDe(QUESTION, Q10.lecon_titre))
  assert.equal(ch[0].id, 'pdf-384')
  assert.equal(ch[0].role, 'reponse')
  assert.equal(ch[1].id, 'pdf-385', 'la page qui suit dans le meme document')
  assert.equal(ch[1].role, 'reponse')
  assert.ok(P.termesDe('MS et BOS', '').includes('break of structure'), 'sigle developpe')
  assert.ok(!ch.some((p) => p.id === 'pdf-10'), 'page hors sujet ecartee')
  assert.equal(ch.find((p) => p.role === 'cette_lecon')?.id, 'v-10')
  assert.equal(ch.find((p) => p.role === 'plus_loin')?.id, 'v-loin')
  assert.ok(!ch.some((p) => p.role === 'plus_loin' && p.id === 'v-avant'), 'plus loin = apres la lecon')
  assert.ok(ch.some((p) => p.role === 'autre_angle' && p.module_slug !== Q10.module_slug))
})

bloc('references et consigne', () => {
  assert.equal(P.minutage(125), '2:05')
  assert.equal(P.minutage(null), null)
  assert.match(P.reference(CANDIDATS[0]), /PDF « Maîtrise des Marchés 2026 », page 384/)
  assert.match(P.reference(CANDIDATS[4]), /vers 2:05/)
  const m = P.messageUtilisateur(Q10, QUESTION, [{ ...CANDIDATS[0], role: 'reponse', score: 9 }])
  assert.match(m, /<question_du_membre>/)
  assert.match(m, /page 384/)
  assert.ok(!/[—–]/.test(P.CONSIGNE_SYSTEME), 'aucun tiret long dans la consigne')
})

bloc('brouillon : tirets longs retires', () => {
  assert.equal(P.nettoyerBrouillon('Le MSS — voir page 384.\n\n\n\nBonne suite'), 'Le MSS, voir page 384.\n\nBonne suite')
})

bloc('route : action proposer lue, id obligatoire', () => {
  assert.deepEqual(Q.lireDemandeEquipe({ action: 'proposer', id: '4157c608-0000-4000-8000-000000000000' }), { action: 'proposer', id: '4157c608-0000-4000-8000-000000000000' })
  assert.ok('erreur' in Q.lireDemandeEquipe({ action: 'proposer' }))
  const route = readFileSync(new URL('../src/app/api/cockpit/academie/questions-lecons/route.ts', import.meta.url), 'utf8')
  assert.match(route, /accesSupportCockpit\(userId\)/)
  assert.ok(route.indexOf("d.action === 'proposer'") > route.indexOf('accesSupportCockpit(userId)'), 'proposer apres la garde')
  const serveur = readFileSync(new URL('../src/lib/academie/questions-proposer.ts', import.meta.url), 'utf8')
  assert.match(serveur, /aiClient\('cockpit'\)/)
  assert.match(serveur, /logAiUsage\(userId, 'cockpit'/)
  assert.ok(!/\$executeRaw|update public\.academie_questions/i.test(serveur), 'proposer n ecrit rien sur la question')
})

console.log(`\n${blocs} blocs ok`)
