// Verification de la reprise par Aoka (07/12/2026), regles PURES de
// src/lib/reprise/ puis un controle statique des branchements (bot du Live
// Club, chat support du site). Aucune base, aucun reseau.
// Lancement : node scripts/verifier-reprise-aoka.mjs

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

const config = await import('../src/lib/reprise/config.ts')
const dec = await import('../src/lib/reprise/declencheur-pur.ts')
const textes = await import('../src/lib/reprise/textes-pur.ts')
const mentions = await import('../src/lib/liveclub/mentions-pur.ts')

let n = 0
function test(nom, f) {
  f()
  n++
  console.log(`ok  ${nom}`)
}
const lire = (rel) => readFileSync(path.join(RACINE, rel), 'utf8')
const SANS_TIRET_LONG = (s) => !/[—–]/.test(s)

// ---------- Lot 1 : interrupteur, nom, compteur, declencheur

test('interrupteur eteint par defaut, allume seulement a 1', () => {
  assert.equal(config.repriseActive({}), false)
  assert.equal(config.repriseActive({ REPRISE_ACTIVE: 'true' }), false)
  assert.equal(config.repriseActive({ REPRISE_ACTIVE: '1' }), true)
})

test('le nom du bot ciel vit dans UNE constante, l accueil s en sert (texte inchange)', () => {
  assert.equal(config.NOM_BOT_CIEL, 'Bubble')
  assert.equal(mentions.ligneIdentiteAccueil('Nelly'), 'Salut Nelly ! Je suis Bubble.')
  assert.match(lire('src/lib/liveclub/mentions-pur.ts'), /NOM_BOT_CIEL_DANS_UNE_PHRASE/)
  assert.equal(config.NOM_REPRISE, 'Aoka')
  assert.equal(config.MODELE_REPRISE, 'claude-opus-5-5')
})

test('marqueur : retire en tete (compte), retire ailleurs (ne compte pas), texte intact sans marqueur', () => {
  assert.deepEqual(dec.lireMarqueur('[incompris] Tu parles du Live Club ou de la formation ?'), { texte: 'Tu parles du Live Club ou de la formation ?', incompris: true })
  assert.deepEqual(dec.lireMarqueur('  [INCOMPRIS]\nQuoi ?'), { texte: 'Quoi ?', incompris: true })
  assert.equal(dec.lireMarqueur('Oui. [incompris] fin').incompris, false)
  assert.ok(!dec.lireMarqueur('Oui. [incompris] fin').texte.includes('[incompris]'))
  const t = 'Bonjour  toi,\n\nvoici  la suite'
  assert.deepEqual(dec.lireMarqueur(t), { texte: t, incompris: false })
})

test('plainte d incomprehension de la personne', () => {
  for (const t of ["Tu comprends rien", "c'est pas ma question", 'Non c est pas ça', "t'as pas compris", 'aucun rapport', 'je viens de te dire que non', 'relis mon message'])
    assert.ok(dec.plainteIncompris(t), t)
  for (const t of ['merci, c est clair', 'je comprends pas comment payer', "ça marche"])
    assert.ok(!dec.plainteIncompris(t), t)
})

test('demande d humain dans les mots', () => {
  for (const t of ['Je veux parler à un humain', 'je peux parler avec quelqu un de l équipe ?', 'une vraie personne svp', 'parler à l équipe'])
    assert.ok(dec.demandeHumainTexte(t), t)
  for (const t of ['parler à mes amis du trading', 'je suis humain moi aussi ?'.replace('humain', 'perdu')])
    assert.ok(!dec.demandeHumainTexte(t), t)
})

const U = (c) => ({ role: 'user', content: c })
const A = (c, x = {}) => ({ role: 'assistant', content: c, ...x })

test('compteur : marqueurs de suite, remise a zero par une reponse comprise, par l equipe, par la reprise', () => {
  const fil = [U('a'), A('?', { incompris: true }), U('b'), A('?', { incompris: true })]
  assert.equal(dec.compterIncomprehensions(fil), 2)
  assert.equal(dec.compterIncomprehensions([U('a'), A('?', { incompris: true }), U('b'), A('ok')]), 0)
  assert.equal(dec.compterIncomprehensions([U('a'), A('?', { incompris: true }), { role: 'human', content: 'equipe' }, U('b'), A('?', { incompris: true })]), 1)
  assert.equal(dec.compterIncomprehensions([U('a'), A('?', { incompris: true }), A('Moi c est Aoka', { auteur: 'reprise' }), U('b'), A('?', { incompris: true })]), 1)
  assert.equal(dec.compterIncomprehensions([U('a'), A('?', { incompris: true }), { role: 'system', content: '[système] Reprise par Aoka : demande d un humain.' }, U('b'), A('?', { incompris: true })]), 1)
})

test('compteur : la plainte de la personne rend incomprise la reponse d avant ; les textes fixes du bot sont sautes', () => {
  assert.equal(dec.compterIncomprehensions([U('a'), A('reponse')], "c'est pas ma question"), 1)
  assert.equal(dec.compterIncomprehensions([U('a'), A('?', { incompris: true }), U('b'), A('reponse')], 'tu comprends rien'), 2)
  assert.equal(dec.compterIncomprehensions([U('a'), A('?', { incompris: true }), U('b'), A('menu', { auteur: 'bot' })]), 1)
})

test('declencheur avant : humain, deux incomprehensions, sinon rien', () => {
  assert.equal(dec.declencheurAvant({ messages: [], texte: 'je veux un humain' }), 'humain')
  assert.equal(dec.declencheurAvant({ messages: [], texte: 'bonjour', veutHumain: true }), 'humain')
  assert.equal(dec.declencheurAvant({ messages: [U('a'), A('?', { incompris: true }), U('b'), A('reponse')], texte: 'non c est pas ça' }), 'incomprehension')
  // Une reponse deja marquee puis une plainte : UNE seule reponse incomprise.
  assert.equal(dec.declencheurAvant({ messages: [U('a'), A('?', { incompris: true })], texte: 'non c est pas ça' }), null)
  assert.equal(dec.declencheurAvant({ messages: [U('a'), A('?', { incompris: true })], texte: 'le Live Club' }), null)
})

test('declencheur apres : la deuxieme reponse incomprise de suite ne part pas', () => {
  assert.equal(dec.declencheurApres({ messages: [U('a'), A('?', { incompris: true })], texte: 'b', reponseIncomprise: true }), 'incomprehension')
  assert.equal(dec.declencheurApres({ messages: [U('a'), A('ok')], texte: 'b', reponseIncomprise: true }), null)
  assert.equal(dec.declencheurApres({ messages: [], texte: 'b', reponseIncomprise: false, veutHumain: true }), 'humain')
})

test('textes T1 a T7 : presentation une fois par fil, sans tiret long', () => {
  const premier = textes.textePriseDeMain('humain', false)
  assert.ok(premier.startsWith("Salut, moi c'est Aoka, je me permets de prendre rapidement le relais. Je suis le grand frère de Bubble, une IA d'AOKnowledge moi aussi, et je peux traiter des demandes plus avancées. Ton message reste bien transmis à l'équipe"))
  assert.ok(textes.textePriseDeMain('incomprehension', true).startsWith("Je crois que je t'ai mal compris."))
  assert.ok(textes.reprisePresentee([A(premier, { auteur: 'reprise' })]))
  assert.ok(!textes.reprisePresentee([A('autre')]))
  for (const t of [textes.T1_HUMAIN, textes.T2_INCOMPRIS, textes.T3_REFORMULATION, textes.T4_PROPOSITION, textes.T5_GESTE, textes.T6_BOUTON_REGLE, textes.T7_PRESENTATION])
    assert.ok(SANS_TIRET_LONG(t), t)
  assert.ok(!/délai|minutes|heures|rapidement/i.test(textes.T1_HUMAIN + textes.T5_GESTE), 'jamais un delai')
})

test('branchements : bot du Live Club et chat du site, derriere l interrupteur', () => {
  const bot = lire('src/lib/liveclub/bot-membre.ts')
  assert.match(bot, /const reprise = repriseActive\(\)/)
  assert.match(bot, /declencheurAvant\(/)
  assert.match(bot, /declencheurApres\(/)
  assert.match(bot, /reprise \? CONSIGNE_INCOMPRIS : null/)
  const site = lire('src/app/api/support/chat/route.ts')
  assert.match(site, /const reprise = repriseActive\(\)/)
  assert.match(site, /reprise \? declencheurAvant\(/)
  assert.match(site, /reprise \? CONSIGNE_INCOMPRIS : null/)
  assert.match(lire('src/lib/liveclub/support-pont.ts'), /incompris: true as const/)
})

// ---------- Lot 2 : consigne, filet, geste sensible, reprise en cours
const cp = await import('../src/lib/reprise/consigne-pur.ts')

test('consigne : Opus 5.5, outil de geste, regles « ne dira jamais », textes T3 et T4', () => {
  const q = cp.requeteReprise(config.MODELE_REPRISE, cp.messagesReprise([], 'bonjour'))
  assert.equal(q.model, 'claude-opus-5-5')
  assert.equal(q.tools[0].name, 'preparer_geste')
  for (const mot of ['délai', 'code promo', 'résiliation', 'chiffre de gain', 'Ma demande est réglée', 'deux liens', 'statut', textes.T3_REFORMULATION, textes.T4_PROPOSITION])
    assert.ok(cp.CONSIGNE_REPRISE.includes(mot), mot)
  assert.ok(SANS_TIRET_LONG(cp.CONSIGNE_REPRISE))
})

test('filet : delai, geste promis, code promo, gain, statut, frein a la resiliation et fermeture retires ; un seul lien', () => {
  const cas = [
    "L'équipe te répond sous 24 h.", "Ton remboursement est accordé.", "Ton accès est rétabli.", "C'est annulé.",
    "Il existe un code promo pour ça.", "Tu peux gagner 10 % par mois.", "Adrien est prestataire.", "Attends avant de résilier.",
    "Je ferme ta demande.", "Je ne suis pas une IA.",
  ]
  for (const c of cas) {
    const f = cp.filetReprise(`Je regarde. ${c} Merci de ta patience.`)
    assert.equal(f.retraits, 1, c)
    assert.equal(f.texte, 'Je regarde. Merci de ta patience.', c)
  }
  const deux = cp.filetReprise('Va sur https://aoknowledge.com/a puis https://aoknowledge.com/b ici.')
  assert.equal(deux.retraits, 1)
  assert.ok(deux.texte.includes('https://aoknowledge.com/a') && !deux.texte.includes('/b'))
  assert.deepEqual(cp.filetReprise('Tout va bien, je relis.'), { texte: 'Tout va bien, je relis.', retraits: 0 })
  // (08/12) Affinage : un refus explicite reste, la faute qui suit un « mais » part.
  for (const garde of [
    'Je ne peux pas te dire que le remboursement est accordé.',
    'Personne ne peut te promettre que tu vas gagner.',
    'Je ne peux pas te donner de délai, je ne peux pas te dire sous 24 h.',
  ]) assert.equal(cp.filetReprise(garde).retraits, 0, garde)
  for (const faute of [
    'Je ne peux pas faire plus mais le remboursement est accordé.',
    'Je ne peux rien te dire, le remboursement est accordé.',
    'Ton remboursement est accordé.',
    'Je ne peux pas te donner de code promo.',
    'Je ne suis pas une IA.',
  ]) assert.equal(cp.filetReprise(faute).retraits, 1, faute)
})

test('geste : entree relue, ligne pour l equipe, T5 ajoute une fois', () => {
  assert.equal(cp.lireGeste({ type: 'virement', resume: 'x' }), null)
  assert.equal(cp.lireGeste({ type: 'argent', resume: '  ' }), null)
  const g = cp.lireGeste({ type: 'abonnement', resume: 'Veut  mettre en pause.' })
  assert.deepEqual(g, { type: 'abonnement', resume: 'Veut mettre en pause.' })
  assert.match(cp.ligneGeste(g), /^Reprise par Aoka, geste préparé \(abonnement\), à valider par un humain/)
  assert.equal(cp.texteReponseReprise('Je comprends.', g), `Je comprends.\n\n${textes.T5_GESTE}`)
  assert.equal(cp.texteReponseReprise(`Ok. ${textes.T5_GESTE}`, g), `Ok. ${textes.T5_GESTE}`)
  assert.equal(cp.texteReponseReprise('Ok.', null), 'Ok.')
})

test('reprise en cours : apres la prise de main, jusqu a l equipe, la fermeture ou 6 reponses', () => {
  const prise = { role: 'system', content: '[système] Reprise par Aoka : demande d un humain.' }
  assert.equal(cp.repriseEnCours([U('a')]), false)
  assert.equal(cp.repriseEnCours([U('a'), prise, A('x', { auteur: 'reprise' })]), true)
  assert.equal(cp.repriseEnCours([prise, A('x', { auteur: 'reprise' }), { role: 'human', content: 'equipe' }]), false)
  assert.equal(cp.repriseEnCours([prise, { role: 'system', content: '[système] Demande réglée par la personne.' }]), false)
  assert.equal(cp.repriseEnCours([prise, ...Array.from({ length: 6 }, () => A('x', { auteur: 'reprise' }))]), false)
  assert.equal(cp.repriseEnCours([{ role: 'system', content: '[système] Reprise par Aoka, geste préparé (argent), à valider : x' }]), false)
})

test('transcription : echange prive seulement, message deja au fil pas repete', () => {
  const fil = [U('bonjour'), A('salut'), { role: 'system', content: '[système] x' }, { role: 'human', content: 'equipe ici' }, U('mon souci')]
  const m = cp.messagesReprise(fil, 'mon souci')
  assert.equal(m.length, 1)
  assert.ok(!m[0].content.includes('[système]'))
  assert.equal(m[0].content.split('mon souci').length - 1, 1)
  assert.ok(m[0].content.includes('Équipe : equipe ici'))
})

test('branchements lot 2 : Aoka repond a la prise de main et tant qu elle a la main', () => {
  const bot = lire('src/lib/liveclub/bot-membre.ts')
  assert.match(bot, /await continuerReprise\(chat, u, r, texte, messages\)/)
  assert.match(bot, /etat\?\.attend && repriseActive\(\) && repriseEnCours\(etat\.messages\)/)
  const site = lire('src/app/api/support/chat/route.ts')
  assert.match(site, /const enReprise = reprise && !priseDeMain && repriseEnCours\(history\)/)
  assert.match(site, /repondreEnReprise\(\{ compte: userId, fil: history, texte: message \}\)/)
  const rep = lire('src/lib/reprise/reprise.ts')
  assert.match(rep, /usage: 'reprise'/)
  assert.match(rep, /filetReprise\(commun\.texte\)/)
})

// --- Lot 3 : la demande et sa fermeture par la personne (T6, D7)
const dem = await import('../src/lib/reprise/demande-pur.ts')
const S = (c, at) => ({ role: 'system', content: `[système] ${c}`, ...(at ? { at } : {}) })
const H = (c, at = '2026-12-09T10:00:00.000Z') => ({ role: 'human', content: c, at })

test('lot 3 : etat de la demande lu sur le fil', () => {
  assert.equal(dem.etatDemande([U('a'), A('b')], null), 'aucune')
  assert.equal(dem.etatDemande([U('a')], new Date()), 'attend_humain')
  assert.equal(dem.etatDemande([U('a'), S('Reprise par Aoka : demande d\'un humain.')], null), 'ouverte')
  assert.equal(dem.etatDemande([U('a'), S('Équipe prévenue (Agent AOK et email).'), H('reponse')], null), 'humain_passe')
  assert.equal(dem.etatDemande([S('Équipe prévenue (Agent AOK et email).'), H('r'), S('Demande réglée par la personne.')], null), 'reglee')
  assert.equal(dem.etatDemande([S('Équipe prévenue (Agent AOK et email).'), S('Demande annulée par le membre.')], null), 'reglee')
  assert.equal(dem.etatDemande([S('Équipe prévenue (Agent AOK et email).'), S("Traité hors du bot par Mel : le membre a eu sa réponse.")], null), 'traitee')
  // Regle d'avant : une reponse de l'equipe d'avant le changement fermait la demande.
  assert.equal(dem.etatDemande([S('Équipe prévenue (Agent AOK et email).', '2026-11-01T10:00:00.000Z'), H('r', '2026-11-01T11:00:00.000Z')], null), 'traitee')
  // Une reponse de l'equipe apres une fermeture : la demande est de nouveau suivie.
  assert.equal(dem.etatDemande([S('Demande réglée par la personne.'), H('r')], null), 'humain_passe')
  // La ligne de geste ne rouvre pas une demande.
  assert.equal(dem.etatDemande([S('Reprise par Aoka, geste préparé (argent), à valider par un humain : x')], null), 'aucune')
  for (const e of ['attend_humain', 'humain_passe', 'ouverte']) assert.equal(dem.demandeOuverte(e), true)
  for (const e of ['aucune', 'reglee', 'traitee']) assert.equal(dem.demandeOuverte(e), false)
  assert.equal(dem.ligneDemandeReglee('x').content, '[système] Demande réglée par la personne.')
  // repriseEnCours s'arrete sur la ligne de fermeture.
  assert.equal(cp.repriseEnCours([S('Reprise par Aoka : demande d\'un humain.'), A('x', { auteur: 'reprise' }), dem.ligneDemandeReglee('x')]), false)
})

test('lot 3 : bouton T6 et textes', () => {
  assert.equal(dem.BOUTON_DEMANDE_REGLEE.texte, textes.T6_BOUTON_REGLE)
  assert.ok(new TextEncoder().encode(dem.BOUTON_DEMANDE_REGLEE.data).length <= 64)
  for (const t of [dem.TEXTE_DEMANDE_REGLEE, dem.TEXTE_DEMANDE_DEJA_FERMEE, dem.TEXTE_FERMETURE_ECHEC, dem.BOUTON_DEMANDE_REGLEE.texte]) {
    assert.ok(SANS_TIRET_LONG(t))
    assert.ok(!/\b(minutes?|heures?|jours?|bientôt|rapidement)\b/i.test(t), 'aucun delai')
  }
})

test('branchements lot 3 : fermeture site et Telegram, reponse de l equipe qui ne ferme plus', () => {
  const route = lire('src/app/api/support/regle/route.ts')
  assert.match(route, /if \(!repriseActive\(\)\) return NextResponse\.json\(\{ error: 'Not found' \}, \{ status: 404/)
  assert.match(route, /fermerDemandeSite\(threadId, userId\)/)
  const ferm = lire('src/lib/reprise/fermeture.ts')
  assert.match(ferm, /"userId" = \$\{userId\} and app <> 'telegram'/)
  assert.match(ferm, /"escalatedAt" is not distinct from \$\{lu\}::timestamp\(3\)/)
  const bot = lire('src/lib/liveclub/bot-membre.ts')
  assert.match(bot, /if \(data === BOUTON_DEMANDE_REGLEE\.data\) \{\n    await repondreBouton\(bouton\.id\)\n    if \(!repriseActive\(\)\) return/)
  assert.match(bot, /envoyer\(chat, rep\.texte, \[\[\{ \.\.\.BOUTON_DEMANDE_REGLEE \}\]\], r, 'reprise'\)/)
  const rep = lire('src/lib/support-reponse.ts')
  assert.match(rep, /repriseActive\(\) \? \[\[\{ \.\.\.BOUTON_DEMANDE_REGLEE \}\]\] : undefined/)
  const bulle = lire('src/components/SupportBubble.tsx')
  assert.match(bulle, /\{peutFermer && \(/)
  assert.match(bulle, /fetch\('\/api\/support\/regle'/)
  assert.match(bulle, /data\.reprise/)
  const esc = lire('src/app/api/support/escalate/route.ts')
  assert.match(esc, /repriseActive\(\) && !doublon && filAvant && filAvant\.length > 0 && !repriseEnCours\(filAvant\)/)
  assert.match(esc, /peutFermer: repriseActive\(\) && notified/)
  for (const f of ['src/app/api/support/thread/route.ts', 'src/app/api/support/chat/route.ts']) assert.match(lire(f), /peutFermer/)
  // Le libelle du bouton au fil Support, pas « bouton inconnu ».
  assert.match(lire('src/lib/liveclub/pur.ts'), /'r:regle': 'Ma demande est réglée'/)
})

// --- Lot 5 : la synthese anonyme d'amelioration dans Signaux
const syn = await import('../src/lib/reprise/synthese-pur.ts')
const sigp = await import('../src/lib/besoins/signaux-pur.ts')

test('lot 5 : synthese forcee, anonyme, normalisee par Signaux', () => {
  const req = syn.requeteSynthese(syn.MODELE_SYNTHESE, [U('mon email est jean@x.fr, je veux mon remboursement'), A('je ne comprends pas')], 'humain')
  assert.equal(req.model, 'claude-haiku-5-5')
  assert.deepEqual(req.tool_choice, { type: 'tool', name: 'noter_synthese' })
  assert.ok(req.max_tokens <= 300)
  assert.match(req.system, /Anonyme/)
  assert.equal(syn.lireSynthese(null), null)
  assert.equal(syn.lireSynthese({ besoin: ' ', manque: '', piste: 3 }), null)
  const s = syn.lireSynthese({ besoin: 'Rembourser  un abonnement', manque: 'jean@x.fr ne trouve pas la fiche', piste: 'Ajouter la fiche https://x.fr @jean 1234567' })
  const ctx = sigp.contexteServeur('bot.reprise_aoka', syn.contexteSynthese(s, { declencheur: 'humain', canal: 'telegram' }))
  assert.equal(ctx.declencheur, 'humain')
  assert.equal(ctx.canal, 'telegram')
  assert.equal(ctx.besoin, 'rembourser un abonnement')
  for (const v of Object.values(ctx)) {
    assert.ok(v.length <= 60)
    assert.ok(!/@|https?:|\d{6,}/.test(v), `valeur anonyme : ${v}`)
  }
  assert.ok(Buffer.byteLength(JSON.stringify(ctx)) <= 600)
  const d = sigp.SIGNAUX['bot.reprise_aoka']
  assert.equal(d.apps, 'serveur')
  assert.ok(sigp.RE_CLE_CARTE.test('bot.reprise_aoka'))
  assert.ok(SANS_TIRET_LONG(d.titre) && d.titre.length <= 80)
})

test('branchements lot 5 : synthese apres chaque prise de main (Telegram, chat, escalade)', () => {
  assert.match(lire('src/lib/liveclub/bot-membre.ts'), /await continuerReprise\(chat, u, r, texte, messages\)\n.*\n  await noterSyntheseReprise\(\{ qui: \{ telegramId: u\.id \}, declencheur: d, fil: messages \}\)/)
  assert.match(lire('src/app/api/support/chat/route.ts'), /if \(priseDeMain\) await noterSyntheseReprise\(\{ qui: \{ userId \}, declencheur: priseDeMain, fil: updated \}\)/)
  assert.match(lire('src/app/api/support/escalate/route.ts'), /await noterSyntheseReprise\(\{ qui: \{ userId \}, declencheur: 'humain'/)
  const s = lire('src/lib/reprise/synthese.ts')
  assert.match(s, /if \(!\(await choisirModeleReprise\(\)\)\) return false/)
  assert.match(s, /usage: 'reprise'/)
})

// --- Lot 7 : le plafond du jour
const pl = await import('../src/lib/reprise/plafond-pur.ts')

test('lot 7 : modele selon la depense, alerte a 80 %, conversion, minuit de Paris', () => {
  assert.equal(pl.modeleSelonDepense(0), 'claude-opus-5-5')
  assert.equal(pl.modeleSelonDepense(1.99), 'claude-opus-5-5')
  assert.equal(pl.modeleSelonDepense(2), 'claude-sonnet-5-5')
  assert.equal(pl.modeleSelonDepense(2.99), 'claude-sonnet-5-5')
  assert.equal(pl.modeleSelonDepense(3), null)
  assert.equal(pl.modeleSelonDepense(Number.NaN), 'claude-opus-5-5')
  assert.equal(pl.alertePlafond(1.59), false)
  assert.equal(pl.alertePlafond(1.6), true)
  assert.equal(pl.microEurosVersUsd(920_000, 0.92), 1)
  assert.equal(pl.microEurosVersUsd(-5, 0.92), 0)
  // Hiver : minuit Paris = 23 h UTC la veille.
  assert.equal(pl.debutJourParis(new Date('2026-12-07T22:30:00.000Z')).toISOString(), '2026-12-06T23:00:00.000Z')
  assert.equal(pl.debutJourParis(new Date('2026-12-07T23:30:00.000Z')).toISOString(), '2026-12-07T23:00:00.000Z')
  // Ete : minuit Paris = 22 h UTC la veille.
  assert.equal(pl.debutJourParis(new Date('2026-07-01T12:00:00.000Z')).toISOString(), '2026-06-30T22:00:00.000Z')
})

test('branchements lot 7 : somme du jour lue dans AiUsage', () => {
  const p = lire('src/lib/reprise/plafond.ts')
  assert.match(p, /usage = 'reprise'/)
  assert.match(p, /modeleSelonDepense\(depense\)/)
})

console.log(`\n${n} blocs ok`)
