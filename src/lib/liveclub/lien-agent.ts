// (07/12/2026, suite du point 4 de la bouee) Le lien vers l'agent du Live
// Club donne par la bouee : PERSONNEL (jeton a l'email verifie du compte
// connecte), pour que le membre arrive au bot rattache, avec son forfait. Lu
// seulement si l'agent est allume (AGENT_ELEVES_ACTIF=1). Ne jette jamais :
// null = le lien d'accueil, comme avant.

import { prisma } from '@/lib/db'
import { SQL_IDENTITE } from '@/lib/academie/requetes'
import { agentElevesActif } from '@/lib/agent-eleve/branchement'
import { lienBot } from './config'
import { jetonDuCompte } from './jetons'

export async function lienAgentDuCompte(userId: string, env: Record<string, string | undefined> = process.env): Promise<string | null> {
  if (!agentElevesActif(env)) return null
  try {
    const ident = (await prisma.$queryRawUnsafe<{ emails: string[] | null }[]>(SQL_IDENTITE, userId))[0]
    const email = ident?.emails?.find(e => typeof e === 'string' && e.includes('@'))
    if (!email) return null
    return lienBot(await jetonDuCompte(email))
  } catch (err) {
    console.warn('[support/lien-agent] lien personnel indisponible :', err instanceof Error ? err.message.split('\n')[0].slice(0, 120) : '?')
    return null
  }
}
