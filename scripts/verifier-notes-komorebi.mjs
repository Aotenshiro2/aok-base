// Verification locale de l'identite de Komorebi (11/12/2026). Aucune base, aucun reseau.
//
//   node scripts/verifier-notes-komorebi.mjs
//
// Komorebi (ex-Muse, assistant de Brice sur le service de Meta) tient une cle tache_mcp
// marquee assistant = 'komorebi' (migration 20261211220000_komorebi_notes.sql). Ce qui est
// verifie : sa signature, SA lecture separee de celle de Tache, les notes pour lui seul
// (ni Tab ni Tache ne les voient), le miroir TypeScript de cockpit_perso_note_lue, et que
// rien ne bouge pour Tache et Tab. Sort en code 1 au premier ecart.

import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import './resoudre-ts.mjs'
const N = await import('../src/lib/tab/notes-pur.ts')

const lire = (chemin) => readFileSync(new URL(chemin, import.meta.url), 'utf8')
const ROUTE = lire('../src/app/api/tab/v1/[[...chemin]]/route.ts')
const PERSO = lire('../src/app/api/cockpit/perso/notes/route.ts')
const SERVEUR = lire('../src/lib/mcp-tache/serveur.ts')
const MIGRATION = lire('../../../sites/Aoknowledgecom/supabase/migrations/20261211220000_komorebi_notes.sql')

let n = 0
function cas(nom, f) {
  return Promise.resolve().then(f).then(() => { n += 1; console.log(`ok  ${nom}`) })
}
const note = (o) => ({ sens: 'vers_tab', auteur: 'claude', instance: 'sora', statut: 'nouvelle', lue_par: [], destinataire: null, ...o })

await cas('cle : la colonne assistant donne Komorebi, tout le reste donne Tache', () => {
  assert.equal(N.assistantDeCle('komorebi'), 'komorebi')
  for (const v of [null, undefined, '', 'tache', 'KOMOREBI ', 'tab']) assert.equal(N.assistantDeCle(v), 'tache', String(v))
  assert.match(SERVEUR, /select c\.cle_id::text as cle_id, c\.empreinte, c\.assistant,/)
  assert.match(SERVEUR, /mode: 'secret', assistant: assistantDeCle\(c\.assistant\)/)
  // Le Bearer de la cle API de Tache reste Tache.
  assert.match(SERVEUR, /mode: 'bearer', assistant: 'tache'/)
  // La portee ne change pas : toujours tache_mcp, et la contrainte lie le marqueur a cette portee.
  assert.match(SERVEUR, /where c\.portee = 'tache_mcp' and c\.coupee_le is null/)
  assert.match(MIGRATION, /check \(assistant is null or \(assistant = 'komorebi' and portee = 'tache_mcp'\)\)/)
  assert.match(MIGRATION, /set assistant = 'komorebi', nom = 'Komorebi \(connecteur MCP\)'\s+where cle_id = '0ac6f01c-8e4f-43da-af9d-bd98efeae9d0'/)
  assert.doesNotMatch(MIGRATION, /cockpit_tab_cles_portee_check/)
})

await cas('signature : la route ecrit avec l assistant de la cle, le message a Brice le nomme', () => {
  assert.match(ROUTE, /const assistant = tache \? \(verdict\.assistant \?\? 'tache'\) : null/)
  assert.match(ROUTE, /creerNote\('vers_claude', assistant \?\? 'tab',/)
  assert.match(N.messageBrice('Essai', 'toutes', 'komorebi'), /^Komorebi a laissé une note pour Sora, Yume et Sekai : Essai/)
  assert.match(N.messageBrice('Essai', 'toutes', 'tache'), /^Tache a laissé une note pour Sora, Yume et Sekai/)
  assert.match(N.messageBrice('Essai', 'toutes', 'tab'), /^Tab a laissé une note pour Sora, Yume, Sekai et Tache/)
  assert.match(MIGRATION, /check \(auteur in \('tab', 'claude', 'brice', 'gpt', 'tache', 'komorebi'\)\)/)
})

await cas('vues : chacun ses notes, une note pour Komorebi n est ni chez Tab ni chez Tache', () => {
  const pourTous = note({})
  const pourKomorebi = note({ destinataire: 'komorebi' })
  const tabToutes = note({ sens: 'vers_claude', auteur: 'tab', instance: 'toutes' })
  const tabTache = note({ sens: 'vers_claude', auteur: 'tab', instance: 'tache' })
  const deKomorebi = note({ sens: 'vers_claude', auteur: 'komorebi', instance: 'toutes' })
  const deTache = note({ sens: 'vers_claude', auteur: 'tache', instance: 'toutes' })
  // Tache : comme avant, moins la note pour Komorebi seul.
  assert.deepEqual([pourTous, pourKomorebi, tabToutes, tabTache, deKomorebi, deTache].map((x) => N.notePourTache(x)), [true, false, true, true, false, false])
  // Komorebi.
  assert.deepEqual([pourTous, pourKomorebi, tabToutes, tabTache, deKomorebi, deTache].map((x) => N.notePourAssistant(x, 'komorebi')), [true, true, true, false, false, false])
  // Tab.
  assert.equal(N.notePourTab(pourTous), true)
  assert.equal(N.notePourTab(pourKomorebi), false)
  assert.equal(N.notePourTab(tabToutes), false)
})

await cas('lecture : ce que lit l un reste nouveau pour l autre', () => {
  const x = note({ lue_par: [] })
  const parK = N.lectureParLecteur(x, 'komorebi')
  assert.deepEqual(parK, { statut: 'nouvelle', lue_par: ['komorebi'] })
  assert.equal(N.filtreAssistant({ ...x, ...parK }, 'nouvelle', 'tache'), true)
  assert.equal(N.filtreAssistant({ ...x, ...parK }, 'nouvelle', 'komorebi'), false)
  const parT = N.lectureParLecteur(x, 'tache')
  assert.equal(N.filtreAssistant({ ...x, ...parT }, 'nouvelle', 'komorebi'), true)
  assert.equal(N.filtreTache({ ...x, ...parT }, 'nouvelle'), false)
  // Une note pour Komorebi seul : lue des qu'il la lit ; Tache ne peut pas la marquer.
  assert.deepEqual(N.lectureParLecteur(note({ destinataire: 'komorebi' }), 'komorebi'), { statut: 'lue', lue_par: ['komorebi'] })
  assert.equal(N.lectureParLecteur(note({ destinataire: 'komorebi' }), 'tache'), null)
  // Une note de Tab pour Tache : pas pour Komorebi.
  assert.equal(N.lectureParLecteur(note({ sens: 'vers_claude', auteur: 'tab', instance: 'tache' }), 'komorebi'), null)
  // Une note de Tab pour toutes : la lecture de Komorebi ne decide pas du statut (attendus inchanges).
  const toutes = note({ sens: 'vers_claude', auteur: 'tab', instance: 'toutes', lue_par: ['sora', 'umi', 'sekai'] })
  assert.deepEqual(N.lectureParLecteur(toutes, 'komorebi'), { statut: 'nouvelle', lue_par: ['sora', 'umi', 'sekai', 'komorebi'] })
  assert.equal(N.lectureParLecteur(toutes, 'tache').statut, 'lue')
  assert.deepEqual(N.lecteursAttendus(toutes), ['sora', 'umi', 'sekai', 'tache'])
})

await cas('SQL : cockpit_perso_note_lue connait komorebi, miroir du TypeScript', () => {
  assert.match(MIGRATION, /p_instance not in \('sora', 'umi', 'sekai', 'tache', 'komorebi'\)/)
  assert.match(MIGRATION, /n\.sens = 'vers_tab' and \(n\.destinataire is null or n\.destinataire = p_instance\)/)
  assert.match(MIGRATION, /statut = case when n\.destinataire = p_instance and statut = 'nouvelle' then 'lue' else statut end/)
  assert.match(MIGRATION, /when n\.instance = 'toutes' and n\.auteur = 'tab' then array\['sora', 'umi', 'sekai', 'tache'\]/)
  assert.match(MIGRATION, /grant execute on function public\.cockpit_perso_note_lue\(uuid, text\) to service_role/)
  assert.match(MIGRATION, /check \(destinataire is null or \(destinataire = 'komorebi' and sens = 'vers_tab'\)\)/)
})

await cas('ecrire a Komorebi seul : la route du journal, sans email a Tab', () => {
  assert.equal(N.lireDestinataire(undefined), null)
  assert.equal(N.lireDestinataire(''), null)
  assert.equal(N.lireDestinataire('Komorebi'), 'komorebi')
  assert.equal(N.lireDestinataire('tache'), 'invalide')
  assert.match(PERSO, /if \(destinataire\) \{\s+const creee = await creerNote\('vers_tab', qui, \{ \.\.\.note, destinataire \}\)\s+return NextResponse\.json/)
  assert.match(PERSO, /if \(destinataire && qui === 'tab'\)/)
})

console.log(`\n${n} verifications passees.`)
