// (05/12) La REPONSE d'un relais d'accueil a ses relances (relais-reponse-pur.ts),
// plus quelques controles du source (bot-membre.ts, relais.ts, relais-reponse.ts).
// Aucune base, aucun reseau.
// node scripts/verifier-relais-reponse.mjs
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import {
  aiguillageTexteRelais, alerteEquipeRelais, analyserReponseRelais, categorieInfoRelais, clavierChoixRelance, echangeClicFait,
  echangeRelanceEnvoyee, fermeLaRelance, libelleBoutonClique, lireBoutonReponseRelais, motsDuMembre, prenomRelance, texteAlerteRelais,
  texteChoixRelance, texteDuChoix, texteNoteRelais, texteReponseNote, ECRIT_PAR_SERVEUR, RUBRIQUE_NOTE_RELAIS,
} from '../src/lib/liveclub/relais-reponse-pur.ts'

let n = 0
const bloc = (nom, f) => { f(); n++; console.log(`ok  ${nom}`) }
const lire = (f) => readFileSync(new URL(`../src/lib/liveclub/${f}`, import.meta.url), 'utf8')
const sansCommentaires = (s) => s.replace(/\/\*[^]*?\*\//g, '').replace(/^\s*\/\/.*$/gm, '')

const jours = (j) => new Date(Date.now() - j * 86_400_000).toISOString()
const MAXIME = { episodeId: 43, membreId: 'm-43', motif: 'silence', nom: 'Maxime Durand', nomTelegram: 'Max D', pseudo: 'maxou_trade', envoyeLe: jours(1) }
const JEREMY = { episodeId: 24, membreId: 'm-24', motif: 'silence', nom: 'Jérémy Martin', nomTelegram: null, pseudo: null, envoyeLe: jours(26) }
const TEXTE_04_12 = "Pour Maxime je l'avais déjà eu au téléphone le 26 octobre pour me dire qu'il se plaisait beaucoup dans le live club mais que son boulot ne lui permettait pas d'être présent"

bloc('une seule relance ouverte : notee sur elle, sans nom', () => {
  const d = analyserReponseRelais("Je l'ai contacté hier, il m'a dit que tout va bien", [MAXIME])
  assert.equal(d.type, 'noter')
  assert.equal(d.relance.episodeId, 43)
  assert.equal(d.categorie, 'a_repondu')
  assert.ok(fermeLaRelance(d.categorie))
  assert.equal(analyserReponseRelais("Je lui ai écrit ce matin", [MAXIME]).categorie, 'contacte')
})

bloc('deux relances, un prenom qui tranche (cas du 04/12)', () => {
  const d = analyserReponseRelais(TEXTE_04_12, [JEREMY, MAXIME])
  assert.equal(d.type, 'noter')
  assert.equal(d.relance.episodeId, 43)
  assert.ok(fermeLaRelance(d.categorie), d.categorie)
  // Par le @ ou le nom Telegram aussi, accents et casse ignores.
  assert.equal(analyserReponseRelais('@maxou_trade ne répond pas', [JEREMY, MAXIME]).relance.episodeId, 43)
  assert.equal(analyserReponseRelais('jeremy ne repond pas', [JEREMY, MAXIME]).relance.episodeId, 24)
  assert.deepEqual(motsDuMembre(MAXIME).sort(), ['durand', 'max', 'maxime', 'maxou_trade'])
})

bloc('deux relances sans indice : boutons, le bot ne devine pas', () => {
  const d = analyserReponseRelais('Il ne répond pas', [JEREMY, MAXIME])
  assert.equal(d.type, 'choisir')
  assert.deepEqual(d.relances.map(r => r.episodeId), [24, 43])
  assert.equal(d.categorie, 'ne_repond_pas')
  const clavier = clavierChoixRelance(d.relances)
  assert.equal(clavier.length, 3)
  assert.deepEqual(clavier.map(l => l[0].data), ['rr:24', 'rr:43', 'rr:0'])
  assert.match(clavier[1][0].texte, /^Maxime Durand \(relance du \d\d\/\d\d\)$/)
  assert.ok(clavier.flat().every(b => Buffer.byteLength(b.data) <= 64))
  // Le clic relit le texte cite dans la question : aucun etat a garder.
  assert.equal(texteDuChoix(texteChoixRelance('Il ne répond pas')), 'Il ne répond pas')
  assert.equal(texteDuChoix('autre chose'), null)
  assert.equal(lireBoutonReponseRelais('rr:43'), 43)
  assert.equal(lireBoutonReponseRelais('rr:0'), 0)
  assert.equal(lireBoutonReponseRelais('rr:x'), null)
  assert.equal(lireBoutonReponseRelais('rl:43'), null)
  // Deux membres au meme prenom : le choix entre eux seulement.
  const autreMaxime = { ...JEREMY, episodeId: 50, nom: 'Maxime Petit' }
  const d2 = analyserReponseRelais('Maxime ne répond pas', [JEREMY, MAXIME, autreMaxime])
  assert.equal(d2.type, 'choisir')
  assert.deepEqual(d2.relances.map(r => r.episodeId), [43, 50])
})

bloc("fil en attente d'un humain : la reponse a une relance ne tombe pas dans la phrase d'attente", () => {
  const d = analyserReponseRelais(TEXTE_04_12, [JEREMY, MAXIME])
  assert.equal(aiguillageTexteRelais({ estRelais: true, decision: d, filEnAttente: true }), 'reponse_relais')
  assert.equal(aiguillageTexteRelais({ estRelais: true, decision: d, filEnAttente: false }), 'reponse_relais')
  // Dans le bot : traiterReponseRelais passe AVANT traiterTexteLibre (ou vit la phrase d'attente).
  const bot = lire('bot-membre.ts')
  const debut = bot.indexOf('export async function traiterMessagePrive')
  const fin = bot.indexOf('\n}\n', debut)
  const corps = bot.slice(debut, fin)
  const i = corps.indexOf('await traiterReponseRelais(chat, u.id')
  assert.ok(i > 0 && i < corps.indexOf('await traiterTexteLibre('), 'traiterReponseRelais avant traiterTexteLibre')
  // L'attente de l'autre sujet n'est pas levee : aucun veutHumain, aucune main rendue, aucun role humain.
  const serveur = sansCommentaires(lire('relais-reponse.ts'))
  assert.ok(!/veutHumain\s*:|rendreLaMainAuBot|marquerFilTraite|annulerDemandeEquipe|role: 'humain'/.test(serveur))
})

bloc('relance vieille de 5 jours : comptee (aucune fenetre de 48 h)', () => {
  const vieille = { ...MAXIME, envoyeLe: jours(5) }
  const d = analyserReponseRelais("Je l'ai eu au téléphone, il va revenir la semaine prochaine", [vieille])
  assert.equal(d.type, 'noter')
  assert.equal(d.categorie, 'a_repondu')
  const s = lire('relais-reponse.ts')
  const lecture = s.slice(s.indexOf('export async function lireRelancesOuvertes'), s.indexOf('export type IssueInfoRelais'))
  assert.ok(!/interval|hours|48/.test(lecture), 'pas de fenetre de temps sur les relances ouvertes')
  assert.match(lecture, /e\.fait_le is null/)
})

bloc("« veut arreter » : note et alerte a l'equipe, aucun geste", () => {
  const d = analyserReponseRelais("Je l'ai eu, il veut arrêter le live club", [MAXIME])
  assert.equal(d.type, 'noter')
  assert.equal(d.categorie, 'veut_arreter')
  assert.ok(fermeLaRelance('veut_arreter') && alerteEquipeRelais('veut_arreter'))
  assert.match(texteReponseNote({ prenom: 'Maxime', categorie: 'veut_arreter', fermee: true }), /^Noté pour Maxime : .*L'équipe est prévenue/)
  assert.match(texteAlerteRelais({ nomRelais: 'Alex', nomMembre: 'Maxime Durand', categorie: 'veut_arreter', texte: 'il veut arrêter' }), /Aucun geste fait/)
  assert.equal(categorieInfoRelais('Il a un problème de carte, son paiement est refusé'), 'paiement')
  assert.ok(alerteEquipeRelais('paiement') && fermeLaRelance('paiement'))
  // « ne veut pas arreter » n'est pas « veut arreter ».
  assert.notEqual(categorieInfoRelais("il ne veut pas arrêter, il est juste occupé"), 'veut_arreter')
  // Le serveur ne touche a rien d'autre qu'une note et la relance du relais.
  const s = lire('relais-reponse.ts')
  assert.ok(!/stripe|from '\.\/(actions-membre|droits|acces|pause-depot|passage|changement-formule)'|update public\.cockpit_(membres|liveclub_rattachements|telegram_membres)\b|banChatMember|unbanChatMember/i.test(s))
  assert.match(s, /alerterEquipeTexte\(texteAlerteRelais/)
})

bloc('ne repond pas, absent, texte libre : relance laissee ouverte', () => {
  assert.ok(!fermeLaRelance('ne_repond_pas') && !fermeLaRelance('absent') && !fermeLaRelance('libre'))
  assert.equal(categorieInfoRelais('Il est en déplacement jusqu’à lundi'), 'absent')
  assert.equal(categorieInfoRelais("Pas de réponse de sa part"), 'ne_repond_pas')
  assert.match(texteReponseNote({ prenom: 'Maxime', categorie: 'ne_repond_pas', fermee: false }), /laisse sa relance ouverte/)
  const d = analyserReponseRelais('Maxime préfère les lives du soir à ceux du matin', [JEREMY, MAXIME])
  assert.equal(d.type, 'noter')
  assert.equal(d.categorie, 'libre')
})

bloc("message d'un relais sans rapport avec une relance : parcours d'avant", () => {
  for (const t of [
    'Salut, comment je regarde les replays ?',
    'Merci pour hier',
    "Je n'ai pas reçu mon paiement de commission",
    'Est-ce que Maxime a répondu ?',
    'Maxime',
    "J'ai écrit mon pseudo TradingView",
  ]) {
    const d = analyserReponseRelais(t, [MAXIME])
    assert.equal(d.type, 'sans_rapport', t)
    assert.equal(aiguillageTexteRelais({ estRelais: true, decision: d, filEnAttente: true }), 'parcours_habituel', t)
  }
  // Aucune relance ouverte : rien a noter.
  assert.equal(analyserReponseRelais('Il ne répond pas', []).type, 'sans_rapport')
})

bloc("message d'un non-relais : inchange", () => {
  const d = analyserReponseRelais('Il ne répond pas', [MAXIME])
  assert.equal(aiguillageTexteRelais({ estRelais: false, decision: d }), 'parcours_habituel')
  assert.equal(aiguillageTexteRelais({ estRelais: false, decision: null, filEnAttente: true }), 'parcours_habituel')
  const s = lire('relais-reponse.ts')
  const f = s.slice(s.indexOf('export async function traiterReponseRelais'))
  assert.match(f, /^[^]*?\{\n  if \(!\(await estRelaisActif\(telegramId\)\)\) return false\n/)
})

bloc('la note : deterministe (idempotente), rubrique relais, relais auteur', () => {
  const o = { nomRelais: 'Alex', quand: '2026-12-04T10:12:27.594Z', relance: { motif: 'silence', envoyeLe: '2026-12-04T07:13:57.922Z' }, categorie: 'a_repondu', texte: TEXTE_04_12 }
  const a = texteNoteRelais(o)
  assert.equal(a, texteNoteRelais({ ...o }))
  assert.match(a, /^Relais Alex, 04\/12\/2026 11:12 \(relance silence du 04\/12\/2026\) : a répondu ou va revenir\. « Pour Maxime/)
  assert.equal(RUBRIQUE_NOTE_RELAIS, 'relais')
  assert.match(ECRIT_PAR_SERVEUR, /^[0-9a-f-]{36}$/)
  assert.equal(prenomRelance(MAXIME), 'Maxime')
  assert.equal(prenomRelance({ nom: null, nomTelegram: null, pseudo: 'abc_de' }), '@abc_de')
  assert.match(texteReponseNote({ prenom: 'Maxime', categorie: 'contacte', fermee: true }), /^Noté pour Maxime : tu as déjà pris contact\. Je retire sa relance de ta liste\.$/)
  assert.match(texteReponseNote({ prenom: 'Maxime', categorie: 'contacte', fermee: true, dejaNote: true }), /^C'est déjà noté pour Maxime/)
  const s = lire('relais-reponse.ts')
  assert.match(s, /where not exists \(\n\s+select 1 from public\.cockpit_membre_notes/)
  assert.match(s, /on conflict \(membre_id, motif\) do nothing/)
  assert.match(s, /set fait_le = now\(\)\n\s+where episode_id = \$\{o\.episodeId\} and fait_le is null/)
})

bloc("historique de l'agent : la liste envoyee et le clic « C'est fait » (meme chemin que afd9fc6)", () => {
  const e = echangeRelanceEnvoyee('1. Maxime (Max D, @maxou_trade) : plus de message depuis 15 jours\n\n<a href="tg://user?id=1">Jé &amp; Co</a>')
  assert.equal(e.question, '[envoi du bot : relances du jour]')
  assert.ok(!/<|&amp;/.test(e.reponse) && /Jé & Co/.test(e.reponse))
  const clavier = { inline_keyboard: [[{ text: "C'est fait : 1. Maxime", callback_data: 'rl:43' }], [{ text: "C'est fait : 2. Jérémy", callback_data: 'rl:24' }]] }
  assert.equal(libelleBoutonClique(clavier, 'rl:24'), "C'est fait : 2. Jérémy")
  assert.equal(libelleBoutonClique(null, 'rl:24'), null)
  assert.deepEqual(echangeClicFait("C'est fait : 1. Maxime", 'Noté, merci !'), { question: "[bouton] C'est fait : 1. Maxime", reponse: 'Noté, merci !' })
  const relais = lire('relais.ts')
  const liste = relais.slice(relais.indexOf('async function envoyerListe'), relais.indexOf('export async function relaisDuMatin'))
  assert.ok(liste.indexOf('noterAHistorique(r.telegramId, echangeRelanceEnvoyee(m.texte))') > liste.indexOf('set envoye_le = now()'))
  const bouton = relais.slice(relais.indexOf('export async function traiterBoutonRelais'))
  assert.match(bouton, /noterAHistorique\(bouton\.from\.id, echangeClicFait\(libelleBoutonClique\(bouton\.message\?\.reply_markup, data\), texteBouton\)\)/)
  // Le clic d'un choix (rr:) est traite par le bot avant le rattachement, comme rl:.
  const bot = lire('bot-membre.ts')
  const j = bot.indexOf('if (estBoutonReponseRelais(data))')
  assert.ok(j > 0 && j < bot.indexOf('const r = await rattachementOuNull(u.id)', j))
})

console.log(`\n${n} blocs ok`)
