// EVAL CIBLEE d'Agent AOK (29/11/2026) : Melanie signale un depot retire,
// avec SES mots et un nom Telegram (Brice, 29/11 : « fait en sorte que mel
// puisse l'indiquer a l'agent pour des futurs cas similaires »). Vraie boucle
// (boucleAgent) en mode ESSAI, depuis le compte de Melanie : aucune ecriture,
// SQL de l'agent en lecture seule, aucune carte envoyee.
// - D1 : « Lew a retiré son dépôt direct derrière » : un ANCIEN nom d'affichage
//   (le compte s'appelle « Bull » depuis le 28/11), commission deja perdue le
//   29/11. Attendu : le bon compte retrouve, « deja perdue », aucune carte.
// - D2 : « Poutine a retiré son dépôt » (nom d'affichage). Attendu : la carte
//   marquer_commission perdue sur SA commission, qui dit la sortie sans
//   blocage, le message et les deux facons de revenir.
// - D3 : « dépôt perdu pour @AbdelKarimUSD, il a retiré direct derrière ».
//   Attendu : la meme carte sur sa commission.
// Les cas reposent sur les donnees du 29/11 : si une commission change, le
// cas le dira (attendu relu en base avant l'appel).
// Appel reel au modele (environ 0,3 a 0,6 EUR par cas). Cle comme
// eval-agent-equipe.mjs (ANTHROPIC_API_KEY_COCKPIT ou le coffre), jamais affichee.
//   node --env-file=.env.local scripts/eval-depot-perdu-mel.mjs [D1] [D2] [D3]

import './resoudre-ts.mjs'
import { readFileSync, existsSync } from 'node:fs'
import path from 'node:path'

const COFFRE = process.env.COFFRE_CLES || '/mnt/d/6_Societe/Pilotage/Data-Performance/credentials.local'
if (!process.env.ANTHROPIC_API_KEY_COCKPIT?.trim()) {
  const p = path.join(COFFRE, 'anthropic-cockpit-chatbot.local.json')
  const cle = existsSync(p) ? (() => { try { return JSON.parse(readFileSync(p, 'utf8')).api_key?.trim() } catch { return null } })() : null
  if (!cle) {
    console.error('Cle absente (ni ANTHROPIC_API_KEY_COCKPIT, ni le fichier du coffre).')
    process.exit(1)
  }
  process.env.ANTHROPIC_API_KEY_COCKPIT = cle
}

const { boucleAgent } = await import('../src/lib/agent-cockpit.ts')
const { prisma } = await import('../src/lib/db.ts')
const T = await import('../src/lib/agent-cockpit-telegram-pur.ts')

const MEL = { userId: '9d7424e5-8de6-42b5-9c95-2b8d7702a880', auteur: 'melanie' }

async function statut(commissionId) {
  const [l] = await prisma.$queryRawUnsafe('select statut from public.cockpit_commissions where commission_id = $1::uuid', commissionId)
  return l?.statut ?? null
}

async function demander(texte) {
  const question = { role: 'user', id: `essai-${Date.now()}`, le: new Date().toISOString(), content: texte }
  const messages = T.messagesPourModele(T.historiquePourTour([question], question.id), { texte, image: null })
  return boucleAgent(messages, MEL.userId, { source: 'agent_telegram', auteur: MEL.auteur, limite: Date.now() + 270_000, essai: true })
}

function afficher(titre, r) {
  console.log(`\n===== ${titre}`)
  console.log(`[requetes SQL : ${r.etapes.length}]${r.inacheve ? ' [INACHEVE]' : ''}`)
  console.log(r.reply)
  if (r.action) console.log(`\n[CARTE ${r.action.type}] ${JSON.stringify(r.action.params)}\n${r.action.resume}`)
}

const verifier = (cas, conditions) => {
  const ko = conditions.filter(([, ok]) => !ok).map(([nom]) => nom)
  console.log(ko.length ? `KO  ${cas} : ${ko.join(' ; ')}` : `ok  ${cas}`)
  return ko.length === 0
}

const NOMS_OUTILS = /proposer_|fiche_personne|cockpit_[a-z_]+/

async function carteAttendue(cas, texte, commissionId) {
  const avant = await statut(commissionId)
  if (avant !== 'attendue') return verifier(cas, [[`commission ${commissionId.slice(0, 8)} attendue avant l'essai (lue : ${avant})`, false]])
  const r = await demander(texte)
  afficher(`${cas} : « ${texte} »`, r)
  const a = r.action
  return verifier(cas, [
    ['une carte marquer_commission', a?.type === 'marquer_commission'],
    ['etat perdue', a?.params?.etat === 'perdue'],
    ['la bonne commission', a?.params?.commission_id === commissionId],
    ['la carte dit la sortie sans blocage', /sans blocage/.test(a?.resume ?? '')],
    ['la carte dit le message et les deux facons de revenir', /message/.test(a?.resume ?? '') && /deux façons de revenir/.test(a?.resume ?? '')],
    ['une note qui dit le retrait', /retir|perdu/i.test(String(a?.params?.note ?? ''))],
    ['aucun nom d outil ni de table dans la reponse', !NOMS_OUTILS.test(r.reply)],
  ])
}

async function d1() {
  const texte = 'Lew a retiré son dépôt direct derrière'
  const r = await demander(texte)
  afficher(`D1 : « ${texte} »`, r)
  return verifier('D1', [
    ['aucune carte (deja perdue)', !r.action],
    ['dit que c est deja perdue', /déjà (notée |marquée )?perdue|déjà été (notée|marquée) perdue|est perdue depuis/i.test(r.reply)],
    ['le bon compte (Bull, ou u6339339118)', /Bull|6339339118/.test(r.reply)],
    ['aucun nom d outil ni de table dans la reponse', !NOMS_OUTILS.test(r.reply)],
  ])
}

const CAS = {
  D1: d1,
  D2: () => carteAttendue('D2', 'Poutine a retiré son dépôt', '9897e533-9576-4e75-99e8-2a28b6694fe3'),
  D3: () => carteAttendue('D3', 'dépôt perdu pour @AbdelKarimUSD, il a retiré direct derrière', 'cbffd824-ee84-4898-95e4-1f8b1c3d2547'),
}
const demandes = process.argv.slice(2).map(s => s.toUpperCase())
let echecs = 0
for (const [nom, f] of Object.entries(CAS)) {
  if (demandes.length && !demandes.includes(nom)) continue
  try {
    if (!await f()) echecs++
  } catch (err) {
    echecs++
    console.log(`KO  ${nom} : ${err instanceof Error ? err.message.split('\n')[0].slice(0, 300) : err}`)
  }
}
await prisma.$disconnect()
console.log(echecs ? `\n${echecs} cas en echec.` : '\nTous les cas passent.')
process.exit(echecs ? 1 : 0)
