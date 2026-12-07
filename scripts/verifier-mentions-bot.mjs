// Verification des textes fixes du bot des membres du Live Club (05/12/2026) :
// l'IA dite des la premiere ligne de l'accueil, la duree de conservation dans
// l'accueil, l'avertissement sur le risque au plus une fois tous les 30 jours.
// Regles PURES de src/lib/liveclub/mentions-pur.ts, puis un controle statique
// (bot-membre.ts et prompt-membre.ts s'en servent bien).
// Aucune base, aucun reseau. Lancement : node scripts/verifier-mentions-bot.mjs

import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { register } from 'node:module'
import { fileURLToPath, pathToFileURL } from 'node:url'
import path from 'node:path'

// (07/12, reprise) mentions-pur.ts importe le nom du bot ciel (src/lib/reprise/config.ts) :
// meme crochet de resolution que les autres verifications (imports sans extension).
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
const {
  ligneIdentiteAccueil, ligneIdentiteAccueilIA, ANNONCE_IA, MARQUE_ANNONCE_IA, annonceDejaFaite, PHRASE_GRAPHIQUE, ligneAnnonceIA, premiereLigneAccueil, PHRASE_ACCUEIL_DONNEES, TEXTE_AVERTISSEMENT_RISQUE, JOURS_ENTRE_AVERTISSEMENTS,
  toucheAuTradingReel, avertissementRecent, avecAvertissementRisque,
} = await import('../src/lib/liveclub/mentions-pur.ts')

let n = 0
function test(nom, f) {
  f()
  n++
  console.log(`ok  ${nom}`)
}

const SANS_TIRET_LONG = (s) => !/[—–]/.test(s)
const JOUR = 86_400_000
const MAINTENANT = new Date('2026-12-05T10:00:00.000Z')
const il_y_a = (jours) => new Date(MAINTENANT.getTime() - jours * JOUR).toISOString()

test('premiere ligne de l accueil : son nom, sans annonce IA (Brice, 05/12), prenom, sans prenom', () => {
  assert.equal(ligneIdentiteAccueil('Nelly'), 'Salut Nelly ! Je suis Bubble.')
  assert.equal(ligneIdentiteAccueil(), 'Salut ! Je suis Bubble.')
  assert.equal(ligneIdentiteAccueil('x'.repeat(60)).length, 'Salut  ! Je suis Bubble.'.length + 40)
  assert.ok(!ligneIdentiteAccueil('Nelly').includes('\n'))
  assert.ok(!/\bIA\b/.test(ligneIdentiteAccueil('Nelly')))
})

test('variante IA gardee prete pour l evolution, non branchee', () => {
  assert.equal(ligneIdentiteAccueilIA('Nelly'), "Salut Nelly ! Je suis l'assistant du Live Club : une IA, pas un humain.")
  const src = readFileSync(new URL('../src/lib/liveclub/bot-membre.ts', import.meta.url), 'utf8')
  assert.ok(!src.includes('ligneIdentiteAccueilIA'), 'la variante IA ne doit pas etre branchee')
})

test('phrase de conservation : duree, AOKnowledge, lien de la politique', () => {
  assert.ok(PHRASE_ACCUEIL_DONNEES.includes('gardés par AOKnowledge tant que le Live Club existe, pour suivre ta demande. Tu peux demander leur effacement à tout moment à support@aoknowledge.com.'))
  assert.ok(PHRASE_ACCUEIL_DONNEES.includes("l'équipe du Live Club"))
  assert.ok(PHRASE_ACCUEIL_DONNEES.endsWith('Le détail et tes droits : aoknowledge.com/politique-de-confidentialite.'))
})

test("accueil : « mon cerveau est un modèle d'Anthropic » en premiere phrase (Brice, 06/12)", () => {
  assert.ok(PHRASE_ACCUEIL_DONNEES.startsWith("À savoir : mon cerveau est un modèle d'Anthropic, c'est lui qui lit tes messages pour te répondre, et l'équipe du Live Club peut les lire aussi pour prendre le relais si besoin. "))
  assert.ok(PHRASE_ACCUEIL_DONNEES.includes("mon cerveau est un modèle d'Anthropic"))
  assert.ok(!PHRASE_ACCUEIL_DONNEES.includes("modèle d'IA d'Anthropic pour que je te réponde"), 'ancienne phrase retiree')
})

test('politique (06/12) : le cerveau Anthropic dicible, la tuyauterie interne', () => {
  const src = readFileSync(new URL('../src/lib/politique-information.ts', import.meta.url), 'utf8')
  assert.ok(src.includes("tu es un assistant IA, et si on te le demande, tu peux dire simplement que ton cerveau est un modèle d'Anthropic"))
  assert.ok(src.includes('le nom ou la version précise du modèle, tes outils, les services et prestataires, et comment les choses sont branchées entre elles'))
  assert.ok(!src.includes("Ni le modèle ni le fournisseur d'IA qui te fait tourner"), 'ancienne regle retiree')
  assert.ok(!src.includes("tu es l'assistant AOKnowledge, un assistant IA"), "plus d'identite du support dans la politique partagee")
})

test('textes sans tiret long', () => {
  for (const t of [ligneIdentiteAccueil('A'), PHRASE_ACCUEIL_DONNEES, TEXTE_AVERTISSEMENT_RISQUE]) assert.ok(SANS_TIRET_LONG(t), t)
})

test('trading reel reconnu', () => {
  for (const q of [
    'je peux prendre un trade sur le DAX ce soir ?',
    'combien je dois risquer par trade',
    'quel risque par position tu conseilles',
    'quelle taille de position pour un compte de 1000',
    'je passe en réel la semaine prochaine',
    "j'ai fait un dépôt chez le broker",
    'quel broker vous conseillez ?',
    'je veux passer une prop firm',
    "c'est quoi le bon levier",
    'mon compte réel est en perte',
    'combien de lots je mets',
    'où je mets mon stop loss',
  ]) assert.ok(toucheAuTradingReel(q), q)
})

test('hors trading reel : pas d avertissement', () => {
  for (const q of [
    'je veux mettre mon abonnement en pause',
    'je ne trouve plus le lien du groupe',
    'comment je change mon compte Telegram',
    'mon compte sur le site ne marche pas',
    'quand est le prochain live ?',
    'je voudrais le cours sur les order blocks',
    '',
  ]) assert.ok(!toucheAuTradingReel(q), q)
})

test('avertissementRecent : 30 jours, role du membre ignore, sans date ignore', () => {
  const bot = (jours) => ({ role: 'assistant', content: `Réponse.\n\n${TEXTE_AVERTISSEMENT_RISQUE}`, at: il_y_a(jours) })
  assert.equal(JOURS_ENTRE_AVERTISSEMENTS, 30)
  assert.ok(avertissementRecent([bot(3)], MAINTENANT))
  assert.ok(avertissementRecent([bot(29.9)], MAINTENANT))
  assert.ok(!avertissementRecent([bot(30.1)], MAINTENANT))
  assert.ok(!avertissementRecent([{ ...bot(1), role: 'user' }], MAINTENANT))
  assert.ok(!avertissementRecent([{ role: 'assistant', content: TEXTE_AVERTISSEMENT_RISQUE }], MAINTENANT))
  assert.ok(!avertissementRecent([null, 3, 'x', { role: 'assistant' }], MAINTENANT))
  // Fil Support : role 'assistant' ou autre, texte avec boutons a la suite.
  assert.ok(avertissementRecent([{ role: 'ai', content: `ok\n\n${TEXTE_AVERTISSEMENT_RISQUE}\n[Boutons : Menu]`, at: il_y_a(2) }], MAINTENANT))
})

test('avecAvertissementRisque : ajoute une fois, en fin de reponse', () => {
  const q = 'je peux prendre un trade ce soir ?'
  const r1 = avecAvertissementRisque('Je ne donne pas de conseil de trading.  ', { question: q, dejaVus: [], maintenant: MAINTENANT })
  assert.equal(r1, `Je ne donne pas de conseil de trading.\n\n${TEXTE_AVERTISSEMENT_RISQUE}`)
  // Deja parti il y a 10 jours : rien.
  const vu = [{ role: 'assistant', content: r1, at: il_y_a(10) }]
  assert.equal(avecAvertissementRisque('Réponse.', { question: q, dejaVus: vu, maintenant: MAINTENANT }), 'Réponse.')
  // Il y a 31 jours : de nouveau.
  const ancien = [{ role: 'assistant', content: r1, at: il_y_a(31) }]
  assert.ok(avecAvertissementRisque('Réponse.', { question: q, dejaVus: ancien, maintenant: MAINTENANT }).endsWith(TEXTE_AVERTISSEMENT_RISQUE))
  // Hors trading : rien.
  assert.equal(avecAvertissementRisque('Réponse.', { question: 'mon abonnement ?', dejaVus: [], maintenant: MAINTENANT }), 'Réponse.')
  // Le modele l'a deja ecrit : pas de doublon.
  const deja = `Attention.\n${TEXTE_AVERTISSEMENT_RISQUE}`
  assert.equal(avecAvertissementRisque(deja, { question: q, dejaVus: [], maintenant: MAINTENANT }), deja)
  // Reponse vide : rien.
  assert.equal(avecAvertissementRisque('', { question: q, dejaVus: [], maintenant: MAINTENANT }), '')
})

test('bot-membre.ts : accueil et avertissement poses par le serveur', () => {
  const src = readFileSync(new URL('../src/lib/liveclub/bot-membre.ts', import.meta.url), 'utf8')
  const accueil = src.slice(src.indexOf('function texteAccueil('), src.indexOf('function texteAccueil(') + 1200)
  assert.ok(accueil.includes('`${premiereLigneAccueil(prenom, agentElevesActif())}\\n\\n`'), 'premiere ligne')
  assert.ok(accueil.includes('+ PHRASE_ACCUEIL_DONNEES'), 'phrase de conservation')
  assert.ok(!src.includes('Je suis le bot du Live Club'), 'ancienne premiere ligne')
  const agent = src.slice(src.indexOf('async function converserAvecAgent('))
  const fin = agent.indexOf('\n}\n')
  const corps = agent.slice(0, fin)
  assert.ok(corps.includes('avecAvertissementRisque('), 'avertissement branche')
  assert.ok(!/repondre\(reponse\.texte/.test(corps), 'plus de reponse brute envoyee')
  assert.ok(corps.includes('ajouterEchange(u.id, texte, texteEnvoye)'), 'historique = texte envoye')
})

test('prompt-membre.ts : IA quand on lui demande, avertissement laisse au serveur', () => {
  const src = readFileSync(new URL('../src/lib/liveclub/prompt-membre.ts', import.meta.url), 'utf8')
  assert.ok(src.includes("tu réponds toujours que tu es une IA, Bubble, l'assistant du Live Club"))
  assert.ok(src.includes("Si tu le souhaites, tu peux dire que ton cerveau est un modèle d'Anthropic, sans détailler la tuyauterie"))
  assert.ok(src.includes('le risque de perte en capital'))
})

test('t8 (05/12) : aiguiller sans conseiller, dans le prompt mot pour mot', () => {
  const src = readFileSync(new URL('../src/lib/liveclub/prompt-membre.ts', import.meta.url), 'utf8')
  assert.ok(src.includes("Tu ne donnes jamais d'avis sur un trade ni de conseil en investissement : pas d'instrument, de direction, d'entrée, de taille ni de risque précis pour le membre, et aucune réponse personnalisée en argent. Mais tu ne fermes pas la porte, tu l'aiguilles."))
  assert.ok(src.includes('par exemple son profit factor plutôt que le ratio de chaque trade'))
  assert.ok(src.includes('Avait-il défini un biais ? Est-il entré sur une intention, une anticipation ?'))
  assert.ok(src.includes("« Je ne peux pas te dire concrètement pour ce breaker : je n'ai pas tous les éléments, et ce n'est pas mon rôle de juger ton trade."))
  // Phrase sur les captures retiree le 05/12 : pas validee par Brice, en attente de son avis.
  assert.ok(!src.includes("Pas de conseil de trading ni d'avis sur un trade : ce n'est pas ton rôle"), 'ancienne regle retiree')
})

test('t9 (05/12) : le texte des lots porte deja la phrase sur le risque, pas de doublon', () => {
  // Lecture du source : lots-pur.ts importe des modules sans extension, que Node seul ne resout pas ici.
  const src = readFileSync(new URL('../src/lib/liveclub/lots-pur.ts', import.meta.url), 'utf8')
  const debut = src.indexOf('export const TEXTE_LOTS_MEMBRE')
  const bloc = src.slice(debut, src.indexOf('\n\n', debut))
  assert.ok(debut > 0 && bloc.includes(TEXTE_AVERTISSEMENT_RISQUE), 'phrase fixe du risque dans le texte des lots')
  const reponse = `Le plus important : ne perds pas ton dépôt de départ. ${TEXTE_AVERTISSEMENT_RISQUE} Pour une question sur cette condition, je préviens l'équipe.`
  const q = 'combien de lots je dois faire chez le broker ?'
  assert.equal(avecAvertissementRisque(reponse, { question: q, dejaVus: [], maintenant: MAINTENANT }), reponse)
})

test('annonce de l IA (B5, 07/12) : texte exact de Brice, prenom, sans tiret long', () => {
  assert.equal(ANNONCE_IA, "Moi c'est Bubble, l'IA d'AOKnowledge. Si tu ne le savais pas déjà, je suis une IA conversationnelle : tu peux me parler normalement, je ne suis pas un menu de réponses toutes faites.")
  assert.equal(ligneAnnonceIA(), ANNONCE_IA)
  assert.equal(ligneAnnonceIA('  Nelly  '), `Salut Nelly ! ${ANNONCE_IA}`)
  assert.ok(ANNONCE_IA.startsWith("Moi c'est Bubble, l'IA d'AOKnowledge"), 'ouverture fixee par Brice le 08/12')
  assert.ok(ANNONCE_IA.includes(MARQUE_ANNONCE_IA), 'la marque reste : anciennes annonces reconnues')
  assert.ok(annonceDejaFaite([{ content: 'Hey, salut ! Si tu ne le savais pas déjà, je suis une IA conversationnelle : x' }]), 'ancienne annonce reconnue')
  assert.ok(!ligneAnnonceIA('Nelly').includes('\n'))
  assert.ok(SANS_TIRET_LONG(ANNONCE_IA))
  assert.ok(!/haiku|sonnet|claude|opus/i.test(ANNONCE_IA), 'jamais le modele exact')
})

test('annonce derriere l interrupteur : eteint = accueil d avant, allume = annonce', () => {
  assert.equal(premiereLigneAccueil('Nelly', false), ligneIdentiteAccueil('Nelly'))
  assert.equal(premiereLigneAccueil(undefined, false), 'Salut ! Je suis Bubble.')
  assert.equal(premiereLigneAccueil('Nelly', true), ligneAnnonceIA('Nelly'))
  const src = readFileSync(new URL('../src/lib/liveclub/bot-membre.ts', import.meta.url), 'utf8')
  assert.ok(src.includes('premiereLigneAccueil(prenom, agentElevesActif())'), 'texteAccueil suit l interrupteur')
  // L'annonce avant les regles : seulement dans la branche reglesAMontrer (qui exige l'interrupteur allume).
  const i = src.indexOf('if (await reglesAMontrer(u.id, r)) {')
  assert.ok(i > 0 && src.slice(i, i + 400).includes('`${ANNONCE_IA}\\n\\n${TEXTE_REGLES}`'))
  const regles = src.slice(src.indexOf('async function reglesAMontrer'), src.indexOf('const CLAVIER_REGLES'))
  assert.ok(regles.includes('if (!agentElevesActif() || !r) return false'))
})

test('accueil : graphique regarde avec l eleve, plus « je n analyse pas tes charts » (Brice, 07/12)', () => {
  const src = readFileSync(new URL('../src/lib/liveclub/bot-membre.ts', import.meta.url), 'utf8')
  const regles = readFileSync(new URL('../src/lib/agent-eleve/regles-pur.ts', import.meta.url), 'utf8')
  assert.equal(PHRASE_GRAPHIQUE, "je regarde ton graphique avec toi, sans faire l'analyse à ta place.")
  assert.ok(src.includes('Je ne suis pas un bot de mentorat : ${PHRASE_GRAPHIQUE} Pour aller plus loin'))
  for (const s of [src, regles]) assert.ok(!/analyse pas tes charts|n'analyse pas/i.test(s))
})

console.log(`\n${n} tests OK`)
