// L'humour de Bubble (10/12, Brice, option B) : une pointe d'humour et au plus
// un GIF par jour, derriere l'interrupteur BUBBLE_HUMOUR. Regles PURES
// (gifs-pur.ts), la requete de l'agent (interrupteur coupe = rien ne change),
// puis un controle statique des branchements. Aucune base, aucun reseau,
// aucun appel de modele.
// Lancement : node scripts/verifier-bubble-humour.mjs

import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { register } from 'node:module'
import { fileURLToPath, pathToFileURL } from 'node:url'
import path from 'node:path'

const RACINE = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const SRC = pathToFileURL(path.join(RACINE, 'src') + path.sep).href
register('data:text/javascript,' + encodeURIComponent(`
const SRC = ${JSON.stringify(SRC)};
export async function resolve(spec, ctx, next) {
  try { return await next(spec, ctx) } catch (err) {
    let base = null
    if (spec.startsWith('@/')) base = new URL(spec.slice(2), SRC).href
    else if ((spec.startsWith('./') || spec.startsWith('../')) && ctx.parentURL) base = new URL(spec, ctx.parentURL).href
    if (!base) throw err
    for (const c of [base + '.ts', base + '/index.ts']) { try { return await next(c, ctx) } catch {} }
    throw err
  }
}`))

const G = await import('../src/lib/liveclub/gifs-pur.ts')
const P = await import('../src/lib/liveclub/prompt-membre.ts')

let n = 0
function test(nom, f) {
  f()
  n++
  console.log(`ok  ${nom}`)
}

const MAINTENANT = new Date('2026-12-10T15:00:00Z')
const base = { actif: true, question: 'haha trop bien', historique: [], outilsAppeles: [], prudence: false, dejaRetenu: false, maintenant: MAINTENANT }

// ---------------------------------------------------------------------------
// Interrupteur
test('interrupteur : absente, 0, vide ou autre = coupe ; 1 = actif', () => {
  assert.equal(G.humourActif({}), false)
  assert.equal(G.humourActif({ BUBBLE_HUMOUR: '0' }), false)
  assert.equal(G.humourActif({ BUBBLE_HUMOUR: '' }), false)
  assert.equal(G.humourActif({ BUBBLE_HUMOUR: 'true' }), false)
  assert.equal(G.humourActif({ BUBBLE_HUMOUR: '1' }), true)
  assert.equal(G.humourActif({ BUBBLE_HUMOUR: ' 1 ' }), true)
})

test('interrupteur coupe : la requete de l agent est la meme qu avant (ni consigne, ni outil)', () => {
  const msg = [{ role: 'user', content: 'salut' }]
  const sans = P.requeteAgentMembre(msg)
  const coupe = P.requeteAgentMembre(msg, undefined, { humour: false })
  assert.deepEqual(coupe, sans)
  assert.ok(!sans.tools.some(t => t.name === G.NOM_OUTIL_GIF))
  assert.ok(!JSON.stringify(sans.system).includes("L'humour (règle de Brice"))
  assert.ok(!P.SYSTEM_PROMPT_MEMBRE.includes('envoyer_gif'), 'le prompt en cache ne change pas')
  // Avec le relais aussi.
  assert.deepEqual(P.requeteAgentMembre(msg, 'CTX', { relais: true, humour: false }), P.requeteAgentMembre(msg, 'CTX', { relais: true }))
})

test('interrupteur a 1 : la consigne en dernier bloc system, l outil en dernier, le prompt en cache intact', () => {
  const msg = [{ role: 'user', content: 'salut' }]
  const sans = P.requeteAgentMembre(msg)
  const avec = P.requeteAgentMembre(msg, undefined, { humour: true })
  assert.equal(avec.tools.length, sans.tools.length + 1)
  assert.equal(avec.tools.at(-1).name, G.NOM_OUTIL_GIF)
  assert.deepEqual(avec.tools.slice(0, -1), sans.tools)
  assert.equal(avec.system[0].text, sans.system[0].text)
  assert.equal(avec.system.at(-1).text, G.CONSIGNE_HUMOUR)
  assert.deepEqual(avec.tools.at(-1).input_schema.properties.ambiance.enum, [...G.AMBIANCES_GIF])
})

test('decisionGif coupe : outil inconnu, rien de retenu', () => {
  const d = G.decisionGif({ ...base, actif: false, entree: { ambiance: 'bravo' } })
  assert.equal(d.ok, false)
  assert.equal(d.raison, 'coupe')
})

// ---------------------------------------------------------------------------
// Catalogue
test('catalogue ferme : 6 a 10 ambiances, chacune une url https et un texte alternatif', () => {
  assert.ok(G.AMBIANCES_GIF.length >= 6 && G.AMBIANCES_GIF.length <= 10)
  assert.deepEqual(Object.keys(G.CATALOGUE_GIFS).sort(), [...G.AMBIANCES_GIF].sort())
  for (const a of G.AMBIANCES_GIF) {
    const g = G.CATALOGUE_GIFS[a]
    assert.match(g.url, /^https:\/\//, a)
    assert.ok(g.alt.length > 3, a)
  }
  const src = readFileSync(path.join(RACINE, 'src/lib/liveclub/gifs-pur.ts'), 'utf8')
  assert.ok(src.includes('A VALIDER'), 'les GIF sont marques a valider')
})

test('ambiance hors catalogue ou adresse fournie par le modele : refus', () => {
  for (const entree of [{ ambiance: 'chat' }, { url: 'https://exemple.com/x.gif' }, null, 'bravo', { ambiance: 'BRAVO' }]) {
    const d = G.decisionGif({ ...base, entree })
    assert.equal(d.ok, false)
    assert.equal(d.raison, 'ambiance')
  }
})

test('ambiance valide, sujet leger : le GIF du catalogue est retenu', () => {
  const d = G.decisionGif({ ...base, question: 'TP touché sur l or ce matin, trop content', entree: { ambiance: 'bravo' } })
  assert.equal(d.ok, true)
  assert.equal(d.gif.url, G.CATALOGUE_GIFS.bravo.url)
  assert.equal(d.contenu.consigne, G.CONSIGNE_GIF_ACCEPTE)
})

// ---------------------------------------------------------------------------
// Garde-fou : themes sensibles
test('themes sensibles : argent, abonnement, arret, pause, remboursement, donnees, difficulte', () => {
  const sensibles = [
    'je ne comprends pas ma facture', 'mon paiement a échoué', 'le prélèvement est passé deux fois',
    'je veux résilier', 'je veux arrêter', 'je voudrais faire une pause', 'je veux être remboursé',
    'supprimez mes données', 'RGPD', 'droit à l oubli', 'j ai cramé mon compte', 'j ai perdu mon challenge',
    'je perds tout en ce moment', 'je suis stressé', 'je suis en colère', 'je veux faire une réclamation',
    'c est une arnaque', 'ça ne marche pas', 'mon abonnement', 'je me désabonne', 'combien je dois ?',
    'j ai payé 267 €', 'mon email a changé',
  ]
  for (const t of sensibles) assert.equal(G.themeSensible(t), true, t)
})

test('themes legers : blague, bon trade, hors sujet, pause cafe', () => {
  const legers = [
    'haha tu es drôle toi', 'TP touché sur l or ce matin !', 'tu préfères les chats ou les chiens ?',
    'bon je vais prendre ma pause café', 'salut Bubble, bonne soirée', 'pas de trade aujourd hui, le marché dort',
  ]
  for (const t of legers) assert.equal(G.themeSensible(t), false, t)
})

test('garde-fou : theme sensible dans le message, ou dans le message d avant du membre = refus', () => {
  const d1 = G.decisionGif({ ...base, question: 'haha ma facture est salée', entree: { ambiance: 'rire' } })
  assert.equal(d1.ok, false)
  assert.equal(d1.raison, 'theme')
  const d2 = G.decisionGif({
    ...base, question: 'merci haha', entree: { ambiance: 'rire' },
    historique: [{ role: 'user', content: 'j ai cramé mon compte financé' }, { role: 'assistant', content: 'Je suis désolé...' }],
  })
  assert.equal(d2.ok, false)
  assert.equal(d2.raison, 'theme')
})

test('garde-fou : outil sensible dans l echange (proposer_*, demander_un_humain, montants...) = refus', () => {
  for (const outil of ['proposer_pause', 'proposer_arret', 'proposer_reprise', 'proposer_changement_formule', 'demander_un_humain',
    'mes_montants', 'mon_abonnement', 'lien_avec_code_cite', 'pause_par_depot', 'ne_plus_contacter']) {
    const d = G.decisionGif({ ...base, outilsAppeles: [outil], entree: { ambiance: 'bravo' } })
    assert.equal(d.ok, false, outil)
    assert.equal(d.raison, 'outil', outil)
  }
  // Un outil de lecture neutre ne ferme pas la porte.
  assert.equal(G.decisionGif({ ...base, outilsAppeles: ['trouver_cours', 'connaissances_produits'], entree: { ambiance: 'bravo' } }).ok, true)
})

test('garde-fou : message suspect (prudence) ou second GIF dans la meme reponse = refus', () => {
  assert.equal(G.decisionGif({ ...base, prudence: true, entree: { ambiance: 'bravo' } }).raison, 'prudence')
  assert.equal(G.decisionGif({ ...base, dejaRetenu: true, entree: { ambiance: 'bravo' } }).raison, 'deja')
})

test('gifPeutPartir : equipe prevenue, outil sensible, texte vide ou sensible = non', () => {
  const ok = { texte: 'Bien joué, profite !', outilsAppeles: [], veutHumain: false }
  assert.equal(G.gifPeutPartir(ok), true)
  assert.equal(G.gifPeutPartir({ ...ok, veutHumain: true }), false)
  assert.equal(G.gifPeutPartir({ ...ok, outilsAppeles: ['demander_un_humain'] }), false)
  assert.equal(G.gifPeutPartir({ ...ok, texte: '  ' }), false)
  assert.equal(G.gifPeutPartir({ ...ok, texte: 'Ta facture est réglée, tout est bon.' }), false)
})

// ---------------------------------------------------------------------------
// Quota
test('quota : un GIF deja parti aujourd hui (jour de Paris) = refus ; hier = permis', () => {
  const aujourdhui = [{ role: 'assistant', content: 'x', dernierGifLe: '2026-12-10T08:00:00Z' }]
  const d = G.decisionGif({ ...base, historique: aujourdhui, entree: { ambiance: 'bravo' } })
  assert.equal(d.ok, false)
  assert.equal(d.raison, 'quota')
  const hier = [{ role: 'assistant', content: 'x', dernierGifLe: '2026-12-09T20:00:00Z' }]
  assert.equal(G.decisionGif({ ...base, historique: hier, entree: { ambiance: 'bravo' } }).ok, true)
})

test('quota : le jour est celui de Paris (23 h 30 UTC = lendemain a Paris)', () => {
  assert.equal(G.jourDeParis(new Date('2026-12-10T23:30:00Z')), '2026-12-11')
  // GIF a 23 h 30 a Paris le 10, message a 0 h 30 a Paris le 11 : nouveau jour.
  const h = [{ role: 'assistant', content: 'x', dernierGifLe: '2026-12-10T22:30:00Z' }]
  assert.equal(G.gifDejaAujourdhui(h, new Date('2026-12-10T23:30:00Z')), false)
  // GIF a 0 h 10 a Paris le 11, message a 0 h 30 le meme jour : deja fait.
  const h2 = [{ role: 'assistant', content: 'x', dernierGifLe: '2026-12-10T23:10:00Z' }]
  assert.equal(G.gifDejaAujourdhui(h2, new Date('2026-12-10T23:30:00Z')), true)
})

test('quota : la date la plus recente compte, une date illisible est ignoree', () => {
  const h = [
    { role: 'assistant', content: 'a', dernierGifLe: '2026-12-08T10:00:00Z' },
    { role: 'assistant', content: 'b', dernierGifLe: 'pas une date' },
    { role: 'assistant', content: 'c', dernierGifLe: '2026-12-10T09:00:00Z' },
  ]
  assert.equal(G.dernierGifLe(h), '2026-12-10T09:00:00Z')
  assert.equal(G.dernierGifLe([{ role: 'user', content: 'x' }]), null)
})

// ---------------------------------------------------------------------------
// Consigne
test('consigne d humour : en francais, sans tiret long, texte d abord, garde-fous dits', () => {
  const c = G.CONSIGNE_HUMOUR
  assert.ok(!c.includes('—') && !G.OUTIL_ENVOYER_GIF.description.includes('—'))
  assert.ok(c.includes('règle de Brice, 10/12'))
  assert.ok(c.includes('il ne la remplace jamais'))
  for (const mot of ['paiement', 'facture', 'résiliation', 'remboursement', 'effacement', 'perte', 'proposer_', 'demander_un_humain', "jamais deux réponses humoristiques d'affilée"]) {
    assert.ok(c.includes(mot), mot)
  }
})

// ---------------------------------------------------------------------------
// Branchements (controle statique)
test('agent : l outil passe par decisionGif, le GIF ne suit que la reponse en texte libre', () => {
  const src = readFileSync(path.join(RACINE, 'src/lib/liveclub/agent-membre.ts'), 'utf8')
  assert.ok(src.includes('const humour = humourActif()'))
  assert.ok(src.includes('if (humour && bloc.name === NOM_OUTIL_GIF)'))
  assert.ok(src.includes('decisionGif({'))
  assert.ok(src.includes('gifPeutPartir({ texte, outilsAppeles, veutHumain: humain })'))
  assert.ok(src.includes('{ relais, lots, pauseDepot, modele, humour }'))
  // Le GIF n'est joint qu'a un seul return : celui du texte libre.
  assert.equal((src.match(/\.\.\.gif \}/g) ?? []).length, 1)
})

test('bot : le GIF part APRES le texte, par sendAnimation, sans casser la reponse', () => {
  const src = readFileSync(path.join(RACINE, 'src/lib/liveclub/bot-membre.ts'), 'utf8')
  const iTexte = src.indexOf('await repondre(texteEnvoye, boutons, reponse.veutHumain === true, undefined, { auteur, incompris })')
  const iGif = src.indexOf('await envoyerGifMembre(chat, reponse.gif.url)')
  assert.ok(iTexte > 0 && iGif > iTexte, 'texte puis GIF')
  assert.ok(src.includes("appelTelegram('sendAnimation', { chat_id: chat, animation: url })"))
  assert.ok(src.includes('humourActif()'))
  assert.ok(src.includes('ajouterEchange(u.id, texte, texteEnvoye)'), 'historique = texte envoye, inchange')
  const fn = src.slice(src.indexOf('async function envoyerGifMembre'))
  assert.ok(fn.includes('catch (err)') && fn.includes('return false'), 'un echec ne jette pas')
})

test('liste des methodes du bot bloque : sendAnimation y figure', () => {
  const src = readFileSync(path.join(RACINE, 'src/lib/liveclub/bot-bloque-pur.ts'), 'utf8')
  assert.ok(src.includes("'sendAnimation'"))
})

console.log(`\n${n} verifications ok`)
