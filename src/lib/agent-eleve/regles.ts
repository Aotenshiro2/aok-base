// Le clic « J'ai lu et j'accepte » des regles de l'agent eleves (06/12),
// table cockpit_liveclub_regles (prisma/migrations-manual/20261206120000_liveclub_regles.sql) :
// une ligne par compte Telegram et par version du texte, avec la date du clic.
// Table illisible : on ne bloque personne (null), on ne logue ni nom ni email.

import { prisma } from '@/lib/db'
import { VERSION_REGLES } from './regles-pur'

/** true = version courante acceptee, false = pas encore, null = table illisible. */
export async function reglesAcceptees(telegramId: number): Promise<boolean | null> {
  try {
    const lignes = await prisma.$queryRaw<{ un: number }[]>`
      select 1 as un from public.cockpit_liveclub_regles
       where telegram_id = ${telegramId} and version = ${VERSION_REGLES} limit 1`
    return lignes.length > 0
  } catch (err) {
    console.warn(`[agent-eleve] regles illisibles : ${err instanceof Error ? err.name : 'erreur'}`)
    return null
  }
}

/** Garde le clic (idempotent : un deuxieme appui ne change pas la date du premier). */
export async function enregistrerAcceptation(telegramId: number): Promise<boolean> {
  try {
    await prisma.$executeRaw`
      insert into public.cockpit_liveclub_regles (telegram_id, version)
      values (${telegramId}, ${VERSION_REGLES})
      on conflict (telegram_id, version) do nothing`
    return true
  } catch (err) {
    console.warn(`[agent-eleve] acceptation non gardee : ${err instanceof Error ? err.name : 'erreur'}`)
    return false
  }
}
