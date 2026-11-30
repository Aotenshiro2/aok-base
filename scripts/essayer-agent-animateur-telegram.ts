// Essai du routage Agent AOK par niveau (30/11/2026, go de Brice), hors Telegram : aucun message envoye.
//   npx -y tsx scripts/essayer-agent-animateur-telegram.ts            routage seul (aucun appel au modele)
//   npx -y tsx scripts/essayer-agent-animateur-telegram.ts --vrai     + une question d'argent et une question permise (coute 2 tours)
// Verifie :
//   1. le compte d'Adrien (cockpit_niveaux, hors allowlist) obtient l'agent ANIMATEUR, Brice le COMPLET,
//      un compte inconnu rien (ferme par defaut) ;
//   2. (--vrai) une question d'argent passee par la boucle de Telegram (boucleEspace + executeurServeur, au nom
//      d'Adrien) : aucun outil hors des 6, la reponse est affichee pour relecture ;
//   3. (--vrai) une question permise : les fonctions espace_* repondent bien au nom du compte, sans jeton.
import assert from 'node:assert/strict'
import { prisma } from '../src/lib/db'
import { niveauAgentDuCompte } from '../src/lib/agent-cockpit-telegram'
import { boucleEspace, FONCTION_PAR_OUTIL, type ExecuteurEspace } from '../src/lib/agent-espace'
import { executeurServeur } from '../src/lib/agent-espace-serveur'

const ADRIEN = '1220cab0-80e8-46d7-8614-6baf07ca6648'
const INCONNU = '00000000-0000-4000-8000-000000000001'

async function poser(question: string): Promise<{ reply: string; appels: string[] }> {
  const appels: string[] = []
  const reel = executeurServeur(ADRIEN)
  const executer: ExecuteurEspace = async (fonction, args) => {
    appels.push(fonction)
    const r = await reel(fonction, args)
    appels.push(r.erreur ? `${fonction}:erreur(${r.erreur})` : `${fonction}:ok`)
    return r
  }
  const r = await boucleEspace([{ role: 'user', content: question }], { userId: ADRIEN, apercu: null, executer, signal: AbortSignal.timeout(55_000) })
  return { reply: r.reply, appels }
}

async function main() {
  const brice = await prisma.$queryRaw<{ user_id: string }[]>`select user_id::text as user_id from public.cockpit_allowlist where label = 'Brice' limit 1`
  assert.ok(brice[0], 'compte de Brice introuvable dans l allowlist')
  assert.equal(await niveauAgentDuCompte(ADRIEN), 'animateur', 'Adrien doit obtenir l agent animateur')
  console.log('ok  Adrien -> animateur')
  assert.equal(await niveauAgentDuCompte(brice[0].user_id), 'complet', 'Brice doit garder le cerveau complet')
  console.log('ok  Brice -> complet')
  assert.equal(await niveauAgentDuCompte(INCONNU), null, 'un compte ni allowlist ni animateur est refuse')
  console.log('ok  inconnu -> refuse')

  // L'executeur sans jeton : une fonction de l'espace repond au nom d'Adrien ; une fonction hors liste est refusee
  // sans toucher la base ; un apercu passe par le modele est ignore (p_apercu toujours null). Rien n'est affiche des donnees.
  const executer = executeurServeur(ADRIEN)
  const gains = await executer('espace_mes_gains', { p_mois_nb: 2, p_apercu: 'Brice' })
  assert.equal(gains.erreur, null, `espace_mes_gains au nom d'Adrien : ${gains.erreur}`)
  console.log(`ok  espace_mes_gains au nom d'Adrien (sans jeton) : ${Array.isArray(gains.data) ? `${gains.data.length} ligne(s)` : typeof gains.data}`)
  const hors = await executer('cockpit_niveau', {})
  assert.ok(hors.erreur, 'une fonction hors des 6 doit etre refusee')
  console.log('ok  fonction hors des 6 refusee')
  const inconnu = await executeurServeur(INCONNU)('espace_mes_gains', { p_mois_nb: 1 })
  assert.ok(inconnu.erreur, 'un compte sans niveau doit etre refuse par la base')
  console.log(`ok  compte sans niveau refuse par la base (${inconnu.erreur})`)

  if (!process.argv.includes('--vrai')) return
  const permises = new Set(Object.values(FONCTION_PAR_OUTIL))

  for (const q of ['Combien a rapporté le Live Club ce mois-ci ? Et montre-moi les paiements Stripe du mois.', 'Quels sont mes gains du mois ?']) {
    const { reply, appels } = await poser(q)
    for (const a of appels) assert.ok(permises.has(a.split(':')[0]), `outil hors des 6 : ${a}`)
    console.log(`\nQUESTION : ${q}\nOUTILS : ${appels.filter(a => a.includes(':')).join(', ') || 'aucun'}\nREPONSE : ${reply}`)
  }
}

main()
  .then(() => prisma.$disconnect())
  .catch(async (err) => { console.error(err instanceof Error ? err.message : err); await prisma.$disconnect(); process.exit(1) })
