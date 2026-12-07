#!/usr/bin/env node
// Verifie le mentor du Carnet (07/12/2026, lots 1 a 3 de l'audit) : consigne,
// outils de renvoi sans nom, memoire courte. Module pur, sans base, sans
// reseau, sans appel au modele.
//   node scripts/verifier-mentor.mjs

import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import './resoudre-ts.mjs'

const M = await import('../src/lib/mentor-pur.ts')
const C = await import('../src/lib/contenus-melanie-pur.ts')
const lire = chemin => readFileSync(new URL(chemin, import.meta.url), 'utf8')

let ok = 0
async function bloc(nom, f) {
  await f()
  ok++
  console.log(`ok  ${nom}`)
}

await bloc('lot 1 : consigne, doctrine condensee et posture', () => {
  const p = M.SYSTEM_PROMPT_MENTOR
  for (const attendu of [
    'tu poses une question avant de conseiller',
    'changes la question plutôt que de donner la réponse',
    "tu n'en donnes qu'une, de préférence négative",
    'Tu ouvres sur le vécu',
    "C'est l'élève qui fixe l'ordre du jour",
    'deuxième problème',
    'enlève avant d\'ajouter',
    'Garde-fous',
    'Ta mémoire courte',
  ]) assert.ok(p.includes(attendu), `absent : ${attendu}`)
  // Decisions de Brice : pas de nom des educateurs, pas de promotion du Live Club, pas de regle sur les offres.
  assert.ok(!/Mélanie|Adrien|MELMOM|YesIndeed/.test(p), 'un educateur est nomme dans la consigne')
  assert.ok(!/Live Club/.test(p), 'le Live Club est mis en avant dans la consigne')
  assert.ok(!/—/.test(p), 'tiret cadratin dans la consigne')
  assert.ok(!/deux ou trois paragraphes au plus/.test(p), 'ancienne consigne de longueur')
})

await bloc('lot 1 : le plan donne une action et une contrainte', () => {
  const plan = lire('../src/app/api/mentorat/plan/route.ts')
  assert.ok(!plan.includes('3 actions maximum'))
  assert.ok(plan.includes('UNE action') && plan.includes('UNE contrainte'))
})

await bloc('lot 2 : outils branches dans le chat, cache avant le brief', () => {
  const route = lire('../src/app/api/mentorat/chat/route.ts')
  assert.ok(route.includes('tools: OUTILS_MENTOR'))
  assert.ok(route.includes('SYSTEM_PROMPT_MENTOR, cache_control'))
  assert.deepEqual(M.OUTILS_MENTOR.map(o => o.name), ['contenus_a_revoir', 'connaissances_produits'])
  assert.ok(!/Mélanie|Adrien/.test(C.OUTIL_CONTENUS_MENTOR.description))
})

await bloc('lot 2 : la consigne de l\'agent des eleves est intacte', () => {
  assert.ok(C.CONSIGNE_CONTENUS_MELANIE.includes("en disant qui l'explique"))
  assert.notEqual(C.CONSIGNE_CONTENUS_MENTOR, C.CONSIGNE_CONTENUS_MELANIE)
  assert.ok(C.CONSIGNE_CONTENUS_MENTOR.includes('Ne nomme jamais la personne'))
})

const FAUSSE_BASE = [
  { id: 'a', auteur: 'melanie', titre: 'Macro et style de breaker', type: 'video', sujet: 'Macro Breaker strat', date: '2026-09-15', duree: '37 min', lien: 'https://t.me/c/1/2/3', mots: ['macro', 'breaker'], resume: 'PDF publié par Mélanie (signé Mel-Mom-Trader), placement du stop.', points: ['[01:00] un point'] },
  { id: 'b', auteur: 'adrien', titre: 'Le breaker en tendance', type: 'video', sujet: 'Replays', date: '2026-10-01', lien: 'https://t.me/c/1/2/4', mots: ['breaker'], resume: 'Le breaker.', points: [] },
]
const FAUX_SUJETS = [{ nom: 'Breaker', mots: ['breaker'], sources: ['a', 'b'], academie: [{ titre: 'Leçon breaker', module: 'SMT', lien: 'https://aoknowledge.com/academie/m/l' }] }]

await bloc('lot 2 : le resultat du mentor ne nomme personne', () => {
  const r = C.resultatContenusMentor({ notion: 'breaker' }, FAUSSE_BASE, FAUX_SUJETS)
  const json = JSON.stringify(r)
  assert.ok(r.contenus.length >= 1)
  for (const c of r.contenus) assert.equal(c.de, undefined)
  assert.ok(!/Mélanie|Adrien|Mel-Mom/.test(json), json)
  assert.ok(json.includes('https://t.me/c/1/2/3'))
  assert.equal(r.consigne, C.CONSIGNE_CONTENUS_MENTOR)
  assert.equal(r.a_recopier_a_la_fin, undefined)
  // L'agent des eleves, lui, nomme toujours.
  const e = C.resultatContenusMelanie({ notion: 'breaker' }, FAUSSE_BASE, FAUX_SUJETS)
  assert.ok(JSON.stringify(e).includes('Mélanie'))
})

await bloc('lot 2 : aucun contenu, entree invalide, outil inconnu', () => {
  const r = C.resultatContenusMentor({ notion: 'cryptomonnaies' }, FAUSSE_BASE, FAUX_SUJETS)
  assert.deepEqual(r.contenus, [])
  assert.ok(C.resultatContenusMentor({}, FAUSSE_BASE, FAUX_SUJETS).erreur)
  assert.equal(M.resultatOutilMentor('inconnu', {}).erreur, true)
  const k = JSON.parse(M.resultatOutilMentor('connaissances_produits', { sujets: ['academie'] }).contenu)
  assert.equal(k.consigne, M.CONSIGNE_CONNAISSANCES_MENTOR)
  assert.ok(k.fiches.length === 1)
  const kErr = M.resultatOutilMentor('connaissances_produits', { sujets: ['n-existe-pas'] })
  assert.equal(kErr.erreur, true)
  // Les vraies fiches : la recherche tourne sans erreur.
  const vrai = JSON.parse(M.resultatOutilMentor('contenus_a_revoir', { notion: 'order block' }).contenu)
  assert.ok(Array.isArray(vrai.contenus))
  for (const c of vrai.contenus) assert.equal(c.de, undefined)
})

await bloc('lot 3 : extraire le bloc memoire de la reponse', () => {
  const r = M.extraireMemoire("Le trade où tu t'es mordu les doigts, c'est lequel ?\n\n<memoire>\nsujet: sur-trading\nouverture: Le trade où tu t'es mordu les doigts, c'est lequel ?\n</memoire>")
  assert.equal(r.texte, "Le trade où tu t'es mordu les doigts, c'est lequel ?")
  assert.equal(r.changements.sujet, 'sur-trading')
  assert.equal(r.changements.consigne, undefined)
  // Sans balise fermante : tout est retire quand meme.
  const s = M.extraireMemoire('Réponse.\n<memoire>\nconsigne: ne force pas')
  assert.equal(s.texte, 'Réponse.')
  assert.equal(s.changements.consigne, 'ne force pas')
  // Sans bloc : rien ne change.
  assert.deepEqual(M.extraireMemoire(' Réponse simple. '), { texte: 'Réponse simple.', changements: null })
})

await bloc('lot 3 : fusion, effacement, reserve bornee', () => {
  const avant = { sujet: 'sur-trading', ouverture: 'Qu\'est-ce qui marche pour toi ?', consigne: 'ne force pas' }
  const apres = M.fusionnerMemoire(avant, { consigne: 'aucune', reserve: '2 trades par session | relire ses C | troisième de trop' })
  assert.deepEqual(apres, { sujet: 'sur-trading', ouverture: 'Qu\'est-ce qui marche pour toi ?', reserve: ['2 trades par session', 'relire ses C'] })
  assert.deepEqual(M.fusionnerMemoire(avant, null), avant)
  assert.equal(M.fusionnerMemoire(null, { sujet: 'aucun' }), null)
})

await bloc('lot 3 : en-tete de note, aller et retour, Carnet ancien', () => {
  const m = { sujet: 'sur-trading', ouverture: 'Qu\'est-ce qui marche pour toi ?', consigne: 'ne force pas', reserve: ['a', 'b'] }
  const entete = M.memoireEnTete(m)
  assert.ok(entete.startsWith(M.TITRE_ENTETE_MEMOIRE))
  assert.deepEqual(M.lireMemoire(entete), m)
  assert.deepEqual(M.lireMemoire(m), m)
  // Un Carnet qui ne connait pas la memoire : rien, ou n'importe quoi.
  for (const x of [undefined, null, 42, [], '', 'texte sans en-tete']) assert.equal(M.lireMemoire(x), null)
  assert.equal(M.memoireEnTete(null), '')
  assert.ok(M.blocMemoirePourPrompt(null).includes('vide'))
  assert.ok(M.blocMemoirePourPrompt(m).includes('Consigne en cours : ne force pas'))
  // Bornes.
  const long = M.lireMemoire({ sujet: 'x'.repeat(1000) })
  assert.equal(long.sujet.length, M.MAX_CARACTERES_MEMOIRE)
})

await bloc('lot 3 : la route lit et rend la memoire', () => {
  const route = lire('../src/app/api/mentorat/chat/route.ts')
  assert.ok(route.includes('lireMemoire(body.memoire)'))
  assert.ok(route.includes('memoireEntete: memoireEnTete(memoire)'))
  assert.ok(route.includes('extraireMemoire('))
})

await bloc('correctif : noms et pseudos retires de l\'emplacement et des resumes', () => {
  const noms = C.nomsEducateurs()
  for (const n of ['Mélanie', 'Melanie', 'Adrien', 'Brice', 'MELMOM', 'YesIndeed', 'Mel-Mom-Trader']) assert.ok(noms.includes(n), `nom absent de la liste : ${n}`)
  assert.equal(C.sansAuteur('sujet « Core content by MELMOM » du groupe Live Club'), 'sujet « Core content » du groupe Live Club')
  assert.equal(C.sansAuteur('PDF de 26 pages publié par Mélanie (signé Mel-Mom-Trader), intitulé « Full stratégie »'), 'PDF de 26 pages publié dans le groupe, intitulé « Full stratégie »')
  assert.equal(C.sansAuteur('La vidéo de Mélanie sur le breaker, reprise par Adrien.'), 'La vidéo sur le breaker, reprise.')
  assert.equal(C.sansAuteur("Le replay d'Adrien du 3 octobre."), 'Le replay du 3 octobre.')
  assert.equal(C.sansAuteur('le cours de Brice « Maîtrise des marchés financiers »'), 'le cours « Maîtrise des marchés financiers »')
  // Un mot qui contient un nom n'est pas touche.
  assert.equal(C.sansAuteur('Bricelet et Adriennes'), 'Bricelet et Adriennes')
  // Les vraies fiches : aucun nom ni pseudo dans ce que le mentor recoit.
  const re = new RegExp(noms.map(n => n.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('|'))
  for (const notion of ['order block', 'macro breaker', 'turtle soup', 'discipline', 'breaker', 'timeframes', 'liquidité']) {
    const r = C.resultatContenusMentor({ notion })
    for (const c of r.contenus ?? []) {
      assert.ok(!re.test(c.ou), `emplacement : ${c.ou}`)
      assert.ok(!re.test(c.resume), `resume (${notion}) : ${c.resume.slice(0, 200)}`)
    }
  }
})

console.log(`\n${ok} blocs ok`)
