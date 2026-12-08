// Verification HORS LIGNE (08/12/2026) de l'agent bride (espace animateur) et de son 7e outil,
// rediger_post : un brouillon de post dans la voix d'Adrien, par le generateur de l'onglet Creation.
// Fonctions PURES (src/lib/agent-espace-pur.ts, src/lib/agent-telegram-niveau-pur.ts) et lecture
// des sources : aucune base, aucun reseau, aucun appel au modele, aucune generation payante.
// Lancement (Node 22, depuis la racine du journal) : node scripts/verifier-agent-espace.mjs
// Sort en code 1 au premier ecart.

import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import {
  CANAL_DEFAUT_REDACTION, MAX_REDACTIONS_PAR_QUESTION, OUTIL_REDIGER_POST, OUTIL_REDIGER_POST_DEF, PERSONNE_REDACTION,
  TEXTE_REDACTION_APERCU, TEXTE_REDACTION_INDISPONIBLE, TEXTE_REDACTION_PLUS_LE_TEMPS, TEXTE_REDACTION_UNE_PAR_QUESTION,
  demandeRedactionEspace, refusRedaction,
} from '../src/lib/agent-espace-pur.ts'
import { TEXTE_ACCUEIL_ANIMATEUR } from '../src/lib/agent-telegram-niveau-pur.ts'

let n = 0
const bloc = (nom, f) => { f(); n++; console.log(`ok  ${nom}`) }
const lire = (chemin) => readFileSync(new URL(`../${chemin}`, import.meta.url), 'utf8')

const espace = lire('src/lib/agent-espace.ts')
const redaction = lire('src/lib/agent-espace-redaction.ts')
const routeEspace = lire('src/app/api/cockpit/agent-espace/route.ts')
const telegram = lire('src/lib/agent-cockpit-telegram.ts')
const generationPur = lire('src/lib/generation-pur.ts')

bloc('rediger_post est dans la liste fermee des outils, et seulement lui en plus des 6', () => {
  assert.equal(OUTIL_REDIGER_POST, 'rediger_post')
  assert.equal(OUTIL_REDIGER_POST_DEF.name, 'rediger_post')
  assert.match(espace, /export const OUTILS_ESPACE[\s\S]*OUTIL_REDIGER_POST_DEF,\s*\n\]/)
  const noms = [...espace.matchAll(/^\s{4}name: '([a-z_]+)'/gm)].map((m) => m[1])
  assert.deepEqual(noms, ['mon_mois', 'mes_gains', 'taux_depart', 'chercher_membre', 'ventes_recentes', 'academie'])
  // Pas de fonction de base pour lui : il ne passe jamais par l'executeur du compte.
  const table = espace.match(/FONCTION_PAR_OUTIL[^{]*\{([\s\S]*?)\n\}/)[1]
  assert.ok(!table.includes('rediger_post'))
  // La boucle traite rediger_post AVANT la table, par le refus puis o.rediger.
  assert.match(espace, /b\.name === OUTIL_REDIGER_POST[\s\S]*refusRedaction\([\s\S]*o\.rediger\(b\.input\)/)
})

bloc('le schema ne laisse pas choisir la personne', () => {
  const props = Object.keys(OUTIL_REDIGER_POST_DEF.input_schema.properties)
  assert.deepEqual(props.sort(), ['canal', 'consigne', 'objectif', 'sujet'])
  assert.deepEqual(OUTIL_REDIGER_POST_DEF.input_schema.required, ['sujet'])
})

bloc('la personne est forcee a Adrien, quoi que demande le modele', () => {
  assert.equal(PERSONNE_REDACTION, 'adrien')
  for (const personne of [undefined, 'brice', 'Brice', 'mel', 'Mélanie', 'adrien', 42]) {
    const d = demandeRedactionEspace({ sujet: 'la patience', personne })
    assert.equal(d.personne, 'adrien')
  }
  // Rien qui fasse partir une image, une retouche ou une capture reprise.
  const d = demandeRedactionEspace({ sujet: 'x', image: { media_type: 'image/png', data: 'AAAA' }, parent_id: '00000000-0000-0000-0000-000000000000', image_de: 'y' })
  assert.equal(d.image, undefined)
  assert.equal(d.parent_id, undefined)
  assert.equal(d.image_de, undefined)
  assert.equal(d.sens, 'idee')
  // Et le cote serveur ne passe que par demandeRedactionEspace (aucun lirePersonne ni allowlist).
  assert.match(redaction, /lireDemandeGeneration\(demandeRedactionEspace\(entree\)\)/)
  assert.ok(!/lirePersonne|cockpit_allowlist|personne:/.test(redaction))
  // La generation connait bien Adrien (sa fiche de style).
  assert.match(generationPur, /export type Personne = 'brice' \| 'mel' \| 'adrien'/)
})

bloc('canal par defaut Live club / Mindset, les autres canaux passent', () => {
  assert.equal(CANAL_DEFAUT_REDACTION, 'Live club / Mindset')
  assert.equal(demandeRedactionEspace({ sujet: 'x' }).canal, 'Live club / Mindset')
  assert.equal(demandeRedactionEspace({ sujet: 'x', canal: '  ' }).canal, 'Live club / Mindset')
  assert.equal(demandeRedactionEspace({ sujet: 'x', canal: 'Skool (communauté)' }).canal, 'Skool (communauté)')
  assert.equal(demandeRedactionEspace({ sujet: 'x' }).objectif, 'enseigner')
  assert.equal(demandeRedactionEspace({ sujet: 'x', objectif: 'rassurer' }).objectif, 'rassurer')
  assert.equal(demandeRedactionEspace({ sujet: 'x', objectif: 'vendre_tout' }).objectif, 'enseigner')
  const c = demandeRedactionEspace({ sujet: 'la discipline', consigne: 'court' })
  assert.match(c.idee, /^la discipline\n\nConsigne de l'auteur : court$/)
  assert.equal(c.consigne, undefined)
  assert.equal(demandeRedactionEspace({}).idee, null)
})

bloc("l'apercu refuse, avant toute generation", () => {
  assert.equal(refusRedaction({ apercu: 'Mélanie', branche: true, dejaLancees: 0, restantMs: Infinity }), TEXTE_REDACTION_APERCU)
  assert.equal(refusRedaction({ apercu: 'X', branche: false, dejaLancees: 0, restantMs: Infinity }), TEXTE_REDACTION_APERCU)
  assert.equal(refusRedaction({ apercu: null, branche: false, dejaLancees: 0, restantMs: Infinity }), TEXTE_REDACTION_INDISPONIBLE)
  assert.equal(refusRedaction({ apercu: null, branche: true, dejaLancees: MAX_REDACTIONS_PAR_QUESTION, restantMs: Infinity }), TEXTE_REDACTION_UNE_PAR_QUESTION)
  assert.equal(refusRedaction({ apercu: null, branche: true, dejaLancees: 0, restantMs: 60_000 }), TEXTE_REDACTION_PLUS_LE_TEMPS)
  assert.equal(refusRedaction({ apercu: null, branche: true, dejaLancees: 0, restantMs: 200_000 }), null)
  // La route web ne branche rediger que sans apercu ; Telegram passe toujours apercu: null.
  assert.match(routeEspace, /rediger: apercu \? undefined : \(entree\) => redigerPostEspace\(entree, user\.id, 'agent_cockpit'\)/)
  assert.match(telegram, /apercu: null, executer: executeurServeur\(compte\.user_id\)[\s\S]{0,300}rediger: \(entree\) => redigerPostEspace\(entree, compte\.user_id, 'agent_telegram'\)/)
})

bloc('garde, cout et plafond cote serveur, rien de publie', () => {
  assert.match(redaction, /accesCreationCockpit\(userId\)/)
  assert.match(redaction, /genererPost\(demande, userId, origine\)/)
  assert.match(redaction, /MAX_REDACTIONS_PAR_JOUR/)
  assert.ok(!/cout_micros/.test(redaction.replace(/\/\/.*$/gm, '')))
  assert.ok(!/sendMessage|tgCockpit|publier|programm/i.test(redaction.replace(/\/\/.*$/gm, '')))
})

bloc("l'invite et l'accueil disent le brouillon, et gardent les refus", () => {
  assert.match(espace, /BROUILLON de post dans SA voix/)
  assert.match(espace, /jamais dans celle de Brice ou de Mélanie/)
  assert.match(espace, /le chiffre d'affaires, l'encaissé/)
  assert.match(TEXTE_ACCUEIL_ANIMATEUR, /brouillon de post dans ta voix/)
  assert.ok(!/—/.test(TEXTE_ACCUEIL_ANIMATEUR + JSON.stringify(OUTIL_REDIGER_POST_DEF)))
})

console.log(`\n${n} blocs ok`)
