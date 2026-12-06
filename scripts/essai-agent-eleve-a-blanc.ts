// Essai a blanc de l'agent eleves (06/12) : LECTURE SEULE. Pour les membres
// rattaches au bot, calcule ce que preparerAgentEleve ferait interrupteur
// allume, sans rien ecrire ni envoyer. N'affiche ni nom, ni email, ni
// identifiant : seulement des comptes par forfait, perimetre et plafond, et
// une consigne d'exemple par perimetre (elle ne porte que des titres de module).
//
// npx tsx scripts/essai-agent-eleve-a-blanc.ts

import { prisma } from '@/lib/db'
import { preparerAgentEleve } from '@/lib/agent-eleve/branchement'
import { droitsAgentEleve } from '@/lib/agent-eleve/droits'

async function main() {
  const rattaches = await prisma.$queryRaw<{ telegram_id: bigint; email: string | null; membre_id: string | null }[]>`
    select distinct on (telegram_id) telegram_id, email, membre_id::text as membre_id
      from public.cockpit_liveclub_rattachements
     order by telegram_id, lie_le desc`
  const compte: Record<string, number> = {}
  const exemples: Record<string, string> = {}
  let erreurs = 0
  let bloques = 0
  const t0 = Date.now()
  for (const r of rattaches) {
    const id = Number(r.telegram_id)
    const p = await preparerAgentEleve(id, r, { AGENT_ELEVES_ACTIF: '1' })
    if (!p.consigne && !p.bloque) { erreurs++; continue }
    if (p.bloque) bloques++
    const emails = [r.email, ...(r.membre_id ? (await prisma.$queryRaw<{ email: string }[]>`
      select email from public.cockpit_membre_emails where membre_id = ${r.membre_id}::uuid`).map(l => l.email) : [])]
      .filter((e): e is string => !!e)
    const d = await droitsAgentEleve(id, emails)
    const cle = `${d.forfait} / ${d.perimetre} / ${d.etatPlafond}`
    compte[cle] = (compte[cle] ?? 0) + 1
    if (p.consigne && !exemples[d.perimetre]) exemples[d.perimetre] = p.consigne
  }
  console.log(`membres rattaches : ${rattaches.length}, illisibles : ${erreurs}, bloques par le plafond : ${bloques}, ${Date.now() - t0} ms`)
  for (const [k, n] of Object.entries(compte).sort((a, b) => b[1] - a[1])) console.log(`  ${n}\t${k}`)
  console.log(`interrupteur eteint, premier membre : ${JSON.stringify(rattaches[0] ? await preparerAgentEleve(Number(rattaches[0].telegram_id), rattaches[0], {}) : null)}`)
  for (const [per, c] of Object.entries(exemples)) console.log(`\n=== consigne exemple (${per}), ${c.length} caracteres\n${c}`)
  await prisma.$disconnect()
}

main().catch(async e => { console.error(e instanceof Error ? e.message.slice(0, 300) : e); await prisma.$disconnect(); process.exit(1) })
