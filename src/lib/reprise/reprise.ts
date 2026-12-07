// La reprise, lot 2 : l'appel d'Aoka (Opus 5.5), cote serveur. Utilise par le
// bot du Live Club (bot-membre.ts) et par le chat support du site
// (/api/support/chat, /api/support/escalate). Derriere REPRISE_ACTIVE : les
// appelants ne viennent ici qu'interrupteur allume.
//
// Cle : celle du support (ANTHROPIC_API_KEY_SUPPORT), CHOIX REVERSIBLE (pas de
// cle dediee tant que Brice n'en cree pas). Chaque appel est trace dans
// AiUsage (produit 'support', usage 'reprise') : c'est l'assiette du plafond
// du jour (lot 7) et de l'ecran Depense IA.
//
// Ne jette jamais : une panne rend null, l'appelant garde T1 ou T2 seul (la
// demande est deja ouverte pour l'equipe). Jamais de texte de message dans un log.

import { randomUUID } from 'node:crypto'
import type Anthropic from '@anthropic-ai/sdk'
import { aiClient, logAiUsage, textOf } from '@/lib/ai'
import { filtrerSortie } from '@/lib/politique-information'
import { choisirModeleReprise } from './plafond'
import {
  MAX_TOURS_REPRISE, NOM_OUTIL_GESTE, filetReprise, lireGeste, messagesReprise, requeteReprise, texteReponseReprise,
  type GestePrepare,
} from './consigne-pur'

export type ReponseReprise = {
  /** Le texte a envoyer (filtre, T5 ajoute si un geste est prepare). */
  texte: string
  geste: GestePrepare | null
  modele: string
}

/**
 * Une reponse d'Aoka. `compte` : l'identifiant d'usage (uuid du compte du site,
 * ou 'telegram:<id>'). `fil` : les messages du fil Support (echange prive
 * seulement). `texte` : le message qui arrive ('' a la prise de main).
 */
export async function repondreEnReprise(o: {
  compte: string
  fil: readonly unknown[]
  texte: string
}): Promise<ReponseReprise | null> {
  try {
    const modele = await choisirModeleReprise()
    if (!modele) return null
    const client = aiClient('support')
    const messages = messagesReprise(o.fil, o.texte)
    const echange = randomUUID()
    let geste: GestePrepare | null = null
    // Le texte de CHAQUE tour : le modele ecrit souvent sa reponse a cote de l'appel d'outil.
    const textes: string[] = []
    for (let tour = 0; tour < MAX_TOURS_REPRISE; tour++) {
      const r = await client.messages.create(requeteReprise(modele, messages))
      await logAiUsage(o.compte, 'support', modele, r.usage, null, { usage: 'reprise', echange })
      const texteTour = textOf(r).trim()
      if (texteTour) textes.push(texteTour)
      if (r.stop_reason !== 'tool_use') break
      messages.push({ role: 'assistant', content: r.content })
      const resultats: Anthropic.ToolResultBlockParam[] = []
      for (const bloc of r.content) {
        if (bloc.type !== 'tool_use') continue
        const g = bloc.name === NOM_OUTIL_GESTE ? lireGeste(bloc.input) : null
        if (g && !geste) geste = g
        resultats.push({
          type: 'tool_result', tool_use_id: bloc.id,
          content: g ? "Préparé pour l'équipe. Le serveur dit lui-même à la personne qu'un humain va regarder : ne le répète pas, ne promets rien." : 'Outil inconnu ou entrée invalide.',
          ...(g ? {} : { is_error: true }),
        })
      }
      messages.push({ role: 'user', content: resultats })
    }
    // Ce que la personne a ecrit ou deja recu de l'equipe : le filet commun le laisse passer.
    const textesDuMembre = [o.texte, ...o.fil
      .map(m => m as { role?: unknown; content?: unknown })
      .filter(m => (m?.role === 'user' || m?.role === 'human') && typeof m.content === 'string')
      .map(m => m.content as string)]
    const brut = textes.join('\n\n')
    const commun = filtrerSortie(brut, textesDuMembre)
    const filet = filetReprise(commun.texte)
    if (commun.retraits + filet.retraits) console.warn(`[reprise] ${commun.retraits + filet.retraits} passage(s) retire(s) de la reponse`)
    const texte = texteReponseReprise(filet.texte, geste)
    return texte ? { texte, geste, modele } : null
  } catch (err) {
    console.warn(`[reprise] reponse impossible : ${err instanceof Error ? err.name : 'erreur'}`)
    return null
  }
}
