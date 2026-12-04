#!/usr/bin/env node
// Verifie src/lib/academie/replays-zoom-pur.ts (28/11/2026) : sans base ni reseau.
//   node scripts/verifier-replays-zoom.mjs
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import * as R from '../src/lib/academie/replays-zoom-pur.ts'

let n = 0
const ok = (nom, f) => { f(); n++; console.log(`ok ${nom}`) }

const infos = { titre: 'Session Londres', animateur: 'Mélanie', debut: '2026-11-17T08:00:00Z', duree_s: 3840, participants: 14, nature: 'live_club', nature_raison: 'Analyse de marche devant plusieurs membres.' }

ok('signal rouge : aucun pour un live normal', () => assert.deepEqual(R.signauxRouges(infos), []))
ok('signal rouge : les trois raisons', () => assert.deepEqual(
  R.signauxRouges({ duree_s: 19 * 60, participants: 2, nature: 'coaching' }),
  ['moins de 20 min', 'moins de 3 participants', 'la transcription ressemble à un coaching']))
ok('signal rouge : 20 min et 3 participants pile ne sonnent pas', () => assert.deepEqual(R.signauxRouges({ duree_s: 1200, participants: 3, nature: 'live_club' }), []))
ok('signal rouge : inconnu ne sonne pas', () => assert.deepEqual(R.signauxRouges({ duree_s: null, participants: null, nature: null }), []))

ok('heure de Paris (hiver)', () => assert.equal(R.quandParis('2026-11-17T08:00:00Z'), 'mardi 17/11 à 09:00'))
ok('heure de Paris (ete)', () => assert.equal(R.quandParis('2026-07-01T08:00:00Z'), 'mercredi 01/07 à 10:00'))
ok('duree', () => { assert.equal(R.dureeTexte(3840), '1 h 04'); assert.equal(R.dureeTexte(600), '10 min'); assert.equal(R.dureeTexte(null), 'durée inconnue') })

ok('demande : lignes et pas de signal', () => {
  const t = R.texteDemande(infos)
  assert.ok(t.startsWith('Replay à poster dans le sujet Replay : Session Londres'))
  assert.ok(!t.includes('Pas au calendrier.') && !t.includes('Masterclass') && !t.includes('Contrôle'))
  assert.ok(t.includes('Mélanie, mardi 17/11 à 09:00, 1 h 04, 14 participants.'))
  assert.ok(t.includes('Nature estimée : live de groupe du Live Club. Analyse'))
  assert.ok(t.includes("\nLa leçon est déjà en ligne à l'Académie.\n"))
  assert.ok(t.includes('\nPublier : la vidéo part dans le sujet Replay du Live Club.\n'))
  assert.ok(t.includes('\nNe pas publier : pas de post, la leçon reste en ligne.\n'))
  assert.ok(!/passe en ligne/.test(t), 'le clic ne decide plus de la lecon')
  assert.ok(t.endsWith('Sans réponse, rien ne part dans le sujet Replay. Le premier qui répond tranche.'))
  assert.ok(!t.includes('SIGNAL ROUGE'))
})
ok('demande : lien de la lecon et constats du controle (30/11 soir)', () => {
  const lien = 'https://aoknowledge.com/academie/rediffusion-des-lives/live-club-26-11-2026'
  const t = R.texteDemande({ ...infos, lien, controle: 'mise en cause à 1:19:55, nom complet à 1:11:10' })
  assert.ok(t.includes(`\nLa leçon est déjà en ligne à l'Académie : ${lien}\n`))
  assert.ok(t.includes('\nContrôle : mise en cause à 1:19:55, nom complet à 1:11:10.\n'))
  assert.ok(t.indexOf('Contrôle') < t.indexOf('Publier :'))
  for (const mauvais of ['http://aoknowledge.com/academie/a/b', 'https://evil.com/academie/a/b', 'https://aoknowledge.com/academie/a', 'https://aoknowledge.com/academie/a/b?x=1', 42]) {
    assert.equal(R.lienAcademie(mauvais), null)
    assert.ok(R.texteDemande({ ...infos, lien: mauvais }).includes("\nLa leçon est déjà en ligne à l'Académie.\n"))
  }
})
ok('relance : sur le post seulement', () => {
  const t = R.texteRelance(infos)
  assert.ok(t.includes('dans le sujet Replay attend toujours une réponse.'))
  assert.ok(t.endsWith("Sans réponse, la vidéo ne part pas dans le sujet Replay (la leçon reste en ligne à l'Académie). Pas d'autre relance."))
})
ok('demande : signal rouge en tete', () => assert.ok(R.texteDemande({ ...infos, participants: 2, nature: 'coaching' }).startsWith('🔴 SIGNAL ROUGE : moins de 3 participants, la transcription ressemble à un coaching.')))
ok('demande : nature non analysee = pas de ligne', () => assert.ok(!R.texteDemande({ ...infos, nature: null }).includes('Nature estimée')))
ok('demande : hors calendrier', () => assert.ok(R.texteDemande({ ...infos, hors_calendrier: true }).includes('\nPas au calendrier.\n')))
ok('demande : deja dans Masterclass', () => assert.ok(R.texteDemande({ ...infos, masterclass: 'A3 Black Friday' }).includes('Déjà en ligne dans Masterclass (A3 Black Friday) : à poster aussi dans le sujet Replay ?')))
ok('aucun tiret cadratin, meme venu du modele', () => {
  const t = [R.texteDemande({ ...infos, nature_raison: 'un live — de groupe', titre: 'A – B', controle: 'x — y' }), R.texteRelance(infos),
    R.texteDejaDecide(infos, 'valide', 'Brice'), R.texteDejaDecide(infos, 'refuse', 'Adrien'),
    R.texteConfirmation(infos, 'publier'), R.texteConfirmation(infos, 'ne_pas_publier')].join('\n')
  assert.ok(!/[—–]/.test(t))
})
ok('deja tranche', () => {
  assert.equal(R.texteDejaDecide(infos, 'valide', 'Brice'), 'Déjà validé par Brice : le replay du 17/11 (Session Londres) part dans le sujet Replay. Rien d\'autre à faire.')
  assert.equal(R.texteDejaDecide(infos, 'refuse', 'Mélanie'), 'Déjà refusé par Mélanie : le replay du 17/11 (Session Londres) ne part pas dans le sujet Replay. La leçon reste en ligne à l\'Académie.')
  assert.equal(R.texteConfirmation(infos, 'publier'), 'C\'est noté : le replay du 17/11 (Session Londres) part dans le sujet Replay dans la demi-heure.')
  assert.ok(R.texteConfirmation(infos, 'ne_pas_publier').endsWith('la leçon reste en ligne à l\'Académie.'))
})

ok('Adrien hors boucle : la liste en tete de scripts/replays-zoom.mjs, appliquee aux demandes et a la relance', () => {
  const src = readFileSync(new URL('./replays-zoom.mjs', import.meta.url), 'utf8')
  assert.ok(src.includes("const DESTINATAIRES_ACTIFS = ['Brice', 'Mélanie']"))
  assert.ok(src.includes('return actifs(out)'))
  assert.ok(src.includes('destinataires: actifs(R.lireDestinataires(l.destinataires))'))
})

ok('boutons : aller et retour', () => {
  const k = R.clavierDemande(42)
  assert.deepEqual(k[0].map(b => b.text), ['Publier', 'Ne pas publier'])
  assert.deepEqual(R.lireBoutonReplayZoom(k[0][0].callback_data), { id: 42, verbe: 'publier' })
  assert.deepEqual(R.lireBoutonReplayZoom(k[0][1].callback_data), { id: 42, verbe: 'ne_pas_publier' })
  for (const mauvais of ['rz:x:1', 'rz:p:0', 'rz:p:-1', 'rz:p:1a', 'lt:o:1', '', null, 'rz:p:9999999999999999']) assert.equal(R.lireBoutonReplayZoom(mauvais), null)
})

ok('destinataires relus champ par champ, la porte du clic', () => {
  const d = R.lireDestinataires([{ qui: 'Brice', telegram_id: 1, message_id: 5 }, { qui: '', telegram_id: 2 }, { qui: 'X', telegram_id: 'abc' }, null, { qui: 'Adrien', telegram_id: 3 }])
  assert.deepEqual(d, [{ qui: 'Brice', telegram_id: 1, message_id: 5 }, { qui: 'Adrien', telegram_id: 3, message_id: null }])
  assert.equal(R.destinataireDuClic(d, 3)?.qui, 'Adrien')
  assert.equal(R.destinataireDuClic(d, 4), null)
  assert.equal(R.destinataireDuClic(R.lireDestinataires('pas un tableau'), 1), null)
})

ok('animateurs du circuit', () => {
  assert.equal(R.animateurDuCircuit('Mel'), 'Mélanie')
  assert.equal(R.animateurDuCircuit('Adrien et Mel'), 'Mélanie et Adrien')
  assert.equal(R.animateurDuCircuit('Adrien'), 'Adrien')
  assert.equal(R.animateurDuCircuit('Brice'), null)
  assert.equal(R.animateurDuCircuit(null), null)
})

ok('fenetre : debut + 1 h pendant 2 h', () => {
  const f = R.fenetreSurveillance('2026-11-17T08:00:00Z')
  assert.equal(new Date(f.du).toISOString(), '2026-11-17T09:00:00.000Z')
  assert.equal(new Date(f.au).toISOString(), '2026-11-17T11:00:00.000Z')
})

ok('rapprochement : le plus proche, un pour un, hors calendrier a part', () => {
  const lives = [
    { cle: 'a', debut: '2026-11-20T10:00:00Z', animateur: 'Adrien', titre: 'Revue', source: 'programme' },
    { cle: 'b', debut: '2026-11-20T14:15:00Z', animateur: 'Mélanie', titre: 'AM', source: 'programme' },
    { cle: 'c', debut: '2026-11-21T08:00:00Z', animateur: 'Mélanie', titre: 'Rien', source: 'programme' },
  ]
  const enr = [
    { uuid: 'u1', debut: '2026-11-20T10:01:00Z', duree_min: 71 },
    { uuid: 'u2', debut: '2026-11-20T14:05:00Z', duree_min: 52 },
    { uuid: 'u3', debut: '2026-11-20T10:20:00Z', duree_min: 5 },
    { uuid: 'u4', debut: '2026-11-12T09:51:00Z', duree_min: 84 },
  ]
  const r = R.rapprocher(lives, enr)
  assert.deepEqual(r.paires.map(p => [p.live.cle, p.enr.uuid, p.ecart_min]), [['a', 'u1', 1], ['b', 'u2', -10]])
  assert.deepEqual(r.sansLive.map(e => e.uuid), ['u3', 'u4'])
  assert.deepEqual(r.sansEnr.map(l => l.cle), ['c'])
  assert.equal(R.rapprocher(lives, [{ uuid: 'u5', debut: '2026-11-20T10:31:00Z', duree_min: 60 }]).paires.length, 0)
})

ok('le clic du bot passe avant le verrou du compte, et par sa propre porte', () => {
  const src = readFileSync(new URL('../src/lib/agent-cockpit-telegram.ts', import.meta.url), 'utf8')
  const i = src.indexOf('lireBoutonReplayZoom(donnee)')
  const j = src.indexOf('await compteCockpitTelegram(telegramId)', src.indexOf('export async function traiterClicAgentTelegram'))
  assert.ok(i > 0 && j > 0 && i < j)
  const s = readFileSync(new URL('../src/lib/academie/replays-zoom.ts', import.meta.url), 'utf8')
  assert.ok(s.includes("where id = ${bouton.id} and statut = 'en_attente_validation'"))
  assert.ok(s.includes('destinataireDuClic(dest, telegramId)'))
})

// (04/12) lives Google Meet de Brice : meme demande, sans participants, lecon parfois en brouillon
ok('meet : la ligne dit live Google Meet, pas participants inconnus', () => {
  const t = R.texteDemande({ ...infos, animateur: 'Brice', participants: null, nature: null, meet: true })
  assert.ok(t.includes('Brice, mardi 17/11 à 09:00, 1 h 04, live Google Meet.'))
  assert.ok(!t.includes('participants inconnus'))
})
ok('meet : brouillon = pas en ligne, le controle est donne', () => {
  const t = R.texteDemande({ ...infos, participants: null, meet: true, brouillon: true, controle: 'mot de passe à 1:08:19', lien: 'https://aoknowledge.com/academie/rediffusion-des-lives/x' })
  assert.ok(t.includes('\nContrôle : mot de passe à 1:08:19.\n'))
  assert.ok(t.includes("La leçon est en brouillon à l'Académie"))
  assert.ok(!t.includes('déjà en ligne'))
  assert.ok(t.includes('\nNe pas publier : pas de post.\n'))
  assert.ok(R.texteRelance({ ...infos, brouillon: true }).includes('reste en brouillon'))
  assert.ok(R.texteRelance(infos).includes('reste en ligne'))
})
ok('meet : animateur Brice', () => {
  assert.equal(R.animateurBrice('Brice'), 'Brice')
  assert.equal(R.animateurBrice('Mel'), null)
  assert.equal(R.animateurDuCircuit('Brice'), null)
})
ok('meet : demande-creer accepte DRV- sans zoom_uuid, LCZ- toujours avec', () => {
  const s = readFileSync(new URL('./replays-zoom.mjs', import.meta.url), 'utf8')
  const m = s.match(/const CLE_MEET = (\/.+\/)\n/)
  const re = new RegExp(m[1].slice(1, -1))
  assert.ok(re.test('DRV-2026-12-03-puw-dvyy-cft'))
  assert.ok(!re.test('DRV-2026-12-03-puw-dvyy-cf'))
  assert.ok(s.includes('(CLE_ZOOM.test(cle) && zoomUuid) || CLE_MEET.test(cle)'))
  assert.ok(s.includes('textes({ ...infos, ...infosLigne(l) }, id)'))
})

console.log(`${n} verifications passees`)
