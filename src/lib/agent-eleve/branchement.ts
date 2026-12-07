// Le branchement de l'agent eleves dans la conversation du bot du Live Club
// (cartes bot.droits_par_forfait et bot.regles_offre, go de Brice du 06/12).
//
// Derriere un interrupteur : AGENT_ELEVES_ACTIF=1. Eteint (par defaut), le bot
// fait exactement ce qu'il fait aujourd'hui. L'allumer est le go a part de
// Brice sur les droits (ils touchent aux acces), apres sa relecture du 07/12.
//
// Allume, pour un membre rattache :
// - plafond du jour ou du mois atteint selon son forfait : un texte fixe du
//   serveur, sans appel au modele ;
// - sinon : la consigne de ses droits (acces lu en base, avis sur ses trades,
//   hors perimetre, proposition d'offre) s'ajoute au contexte de l'agent.
// Base illisible : rien ne change (jamais un faux « non », jamais de blocage).
// Ne logue jamais un email ni un nom.

import { prisma } from '@/lib/db'
import { droitsAgentEleve } from './droits'
import { consigneDroits, textePlafondAtteint, type Forfait } from './droits-pur'

export function agentElevesActif(env: Record<string, string | undefined> = process.env): boolean {
  return env.AGENT_ELEVES_ACTIF === '1'
}

export type PreparationAgentEleve = {
  /** Texte fixe a envoyer a la place de la reponse de l'agent (plafond atteint). */
  bloque: string | null
  /** Bloc a ajouter au contexte de l'agent. */
  consigne: string | null
  /** (07/12) Le forfait lu ; null si eteint, non rattache ou droits illisibles. */
  forfait: Forfait | null
}

const RIEN: PreparationAgentEleve = { bloque: null, consigne: null, forfait: null }

/** Les emails connus d'un membre rattache : celui du rattachement et ceux de sa fiche du cockpit. */
async function emailsConnus(r: { email: string | null; membre_id: string | null }): Promise<string[]> {
  const emails = r.email ? [r.email] : []
  if (r.membre_id) {
    const lignes = await prisma.$queryRaw<{ email: string }[]>`
      select email from public.cockpit_membre_emails where membre_id = ${r.membre_id}::uuid`
    for (const l of lignes) emails.push(l.email)
  }
  return emails
}

export async function preparerAgentEleve(
  telegramId: number,
  r: { email: string | null; membre_id: string | null } | null,
  env: Record<string, string | undefined> = process.env,
): Promise<PreparationAgentEleve> {
  if (!agentElevesActif(env) || !r) return RIEN
  try {
    const d = await droitsAgentEleve(telegramId, await emailsConnus(r))
    if (d.etatPlafond !== 'ok') return { bloque: textePlafondAtteint(d.etatPlafond), consigne: null, forfait: d.forfait }
    return { bloque: null, consigne: consigneDroits(d), forfait: d.forfait }
  } catch (err) {
    console.warn(`[agent-eleve] droits illisibles, comportement d'avant : ${err instanceof Error ? err.name : 'erreur'}`)
    return RIEN
  }
}
