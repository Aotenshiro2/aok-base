import { prisma } from '@/lib/db'
import { lireDemandeGeneration } from '@/lib/generation-pur'
import { genererPost, type OrigineGeneration } from '@/lib/generation'
import { accesCreationCockpit } from '@/lib/acces-creation-cockpit'
import { MAX_REDACTIONS_PAR_JOUR, TEXTE_REDACTION_PLAFOND, demandeRedactionEspace } from '@/lib/agent-espace-pur'

// (08/12/2026, go de Brice) L'outil rediger_post de l'agent bride, cote serveur (voir agent-espace-pur.ts).
// Meme garde que POST /api/cockpit/generation (accesCreationCockpit : allowlist ou niveau animateur),
// meme fonction (genererPost : fiche de style, inspirations, appel au modele, logAiUsage, rangement dans
// cockpit_generations). La personne est forcee a Adrien par demandeRedactionEspace. Aucun cout dans ce
// qui revient au modele (cout_micros n'est pas rendu au niveau restreint, comme la route).
// Ne jette pas : le resultat est le contenu du tool_result, en JSON.

const erreur = (texte: string) => ({ contenu: JSON.stringify({ erreur: texte }), erreur: true })

export async function redigerPostEspace(
  entree: unknown,
  userId: string,
  origine: Extract<OrigineGeneration, 'agent_telegram' | 'agent_cockpit'>,
): Promise<{ contenu: string; erreur: boolean }> {
  try {
    const acces = await accesCreationCockpit(userId)
    if (!acces) return erreur("Rédiger un brouillon n'est pas ouvert à ce compte.")

    const [n] = await prisma.$queryRaw<{ n: number }[]>`
      select count(*)::int as n from public.cockpit_generations
      where cree_par = ${userId}::uuid and origine in ('agent_telegram', 'agent_cockpit')
        and cree_le > now() - interval '24 hours'`
    if ((n?.n ?? 0) >= MAX_REDACTIONS_PAR_JOUR) return erreur(TEXTE_REDACTION_PLAFOND)

    const demande = lireDemandeGeneration(demandeRedactionEspace(entree))
    if (typeof demande === 'string') return erreur(`Demande incomplète (${demande}) : demande-lui le sujet du post.`)

    const r = await genererPost(demande, userId, origine)
    if (!r.ok) return erreur(`Le brouillon n'a pas pu s'écrire (${r.erreur.slice(0, 200)}).`)
    return {
      contenu: JSON.stringify({
        brouillon: r.contenu.brouillon,
        format: r.contenu.format,
        debordement: r.contenu.debordement,
        questions: r.contenu.questions,
        risques: r.contenu.risques,
        a_faire: "Recopie le brouillon TEL QUEL, sans y toucher, entre deux lignes vides, puis en dessous et en peu de mots : les questions et les risques s'il y en a. Ne poste rien, nulle part. Il est aussi rangé dans ses brouillons du Cockpit (onglet Création).",
      }),
      erreur: false,
    }
  } catch (err) {
    console.error('[agent-espace] rediger_post', err instanceof Error ? err.message.split('\n')[0].slice(0, 160) : '?')
    return erreur("Le brouillon n'a pas pu s'écrire (erreur du serveur).")
  }
}
