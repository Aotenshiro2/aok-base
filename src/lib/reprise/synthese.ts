// La reprise, lot 5 : la synthese d'amelioration dans Signaux, apres chaque
// prise de main d'Aoka (bot du Live Club, chat du site, escalade du site).
// Derriere REPRISE_ACTIVE (les appelants). Ne jette jamais ; jamais le texte
// d'un message dans un log. Le plafond du jour s'applique : au-dela, pas de
// synthese (l'humain seul).

import { randomUUID } from 'node:crypto'
import { aiClient, logAiUsage } from '@/lib/ai'
import { contexteServeur } from '@/lib/besoins/signaux-pur'
import { enregistrerSignal, personneCompte, personneTelegram } from '@/lib/besoins/signaux'
import type { Declencheur } from './declencheur-pur'
import { choisirModeleReprise } from './plafond'
import { MODELE_SYNTHESE, NOM_OUTIL_SYNTHESE, contexteSynthese, lireSynthese, requeteSynthese } from './synthese-pur'

export async function noterSyntheseReprise(o: {
  qui: { telegramId: number } | { userId: string }
  declencheur: Declencheur
  fil: readonly unknown[]
}): Promise<boolean> {
  try {
    if (!(await choisirModeleReprise())) return false
    const telegram = 'telegramId' in o.qui
    const compte = telegram ? `telegram:${(o.qui as { telegramId: number }).telegramId}` : (o.qui as { userId: string }).userId
    const personne = telegram ? personneTelegram((o.qui as { telegramId: number }).telegramId) : personneCompte((o.qui as { userId: string }).userId)
    const r = await aiClient('support').messages.create(requeteSynthese(MODELE_SYNTHESE, o.fil, o.declencheur))
    await logAiUsage(compte, 'support', MODELE_SYNTHESE, r.usage, null, { usage: 'reprise', echange: randomUUID() })
    const bloc = r.content.find(b => b.type === 'tool_use' && b.name === NOM_OUTIL_SYNTHESE)
    const s = bloc && bloc.type === 'tool_use' ? lireSynthese(bloc.input) : null
    if (!s) return false
    const canal = telegram ? 'telegram' : 'site'
    const issue = await enregistrerSignal({
      app: canal, cle: 'bot.reprise_aoka', personne,
      contexte: contexteServeur('bot.reprise_aoka', contexteSynthese(s, { declencheur: o.declencheur, canal })),
    })
    return issue === 'ecrit'
  } catch (err) {
    console.warn(`[reprise] synthese non notee : ${err instanceof Error ? err.name : 'erreur'}`)
    return false
  }
}
