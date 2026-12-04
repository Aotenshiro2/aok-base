import { randomUUID } from 'node:crypto'
import { NextRequest, NextResponse } from 'next/server'
import { prisma } from '@/lib/db'
import { getUserId } from '@/lib/api-auth'
import { aiClient, AI_MODEL, logAiUsage, textOf, aiErrorMessage } from '@/lib/ai'
import { corsHeaders, corsPreflight } from '@/lib/support-cors'
import {
  APP_ACCUEIL, ERREUR_FILS_MOIS, ERREUR_FIL_PLEIN, MAX_TOKENS_ACCUEIL, NOM_OUTIL_PROPOSER, OUTIL_PROPOSER_PROFIL,
  REPONSE_PROPOSITION_PAR_DEFAUT, debutMoisParis, filPlein, filsDuMoisAtteints, lireCorps, nettoyerProposition,
  promptSysteme, versMessages, type MessageFil, type PropositionProfil,
} from '@/lib/pilotage-accueil-pur'

// Accueil par dialogue de Pilotage, lot 1 (04/12/2026). Sur le modele du chat
// support (src/app/api/support/chat/route.ts) : Bearer Supabase, CORS
// *.aoknowledge.com, non streame. L'IA pose les questions du profil une a une
// et, quand elle a assez d'elements, appelle proposer_profil. La route RENVOIE
// la proposition ; elle n'ecrit jamais le profil du membre (Pilotage le fait au
// clic « Valider mon profil »). Le fil est garde dans SupportThread (app
// pilotage-accueil) pour la reprise. Plafonds : 20 messages par fil, 3 nouveaux
// fils par mois (heure de Paris) et par membre, 1 000 caracteres par message.
export const maxDuration = 60

export function OPTIONS(req: NextRequest) {
  return corsPreflight(req)
}

export async function POST(req: NextRequest) {
  const cors = corsHeaders(req)
  const userId = await getUserId(req)
  if (!userId) return NextResponse.json({ error: 'Connecte-toi à ton compte AOK pour continuer.' }, { status: 401, headers: cors })

  let brut: unknown = null
  try { brut = await req.json() } catch { brut = null }
  const corps = lireCorps(brut)
  if (!corps.ok) return NextResponse.json({ error: corps.erreur }, { status: 400, headers: cors })
  const { message, threadId } = corps

  // Fil existant, au proprietaire et a cette app seulement. Un NOUVEAU fil
  // n'est cree qu'apres une reponse reussie (comme le support).
  const thread = threadId
    ? await prisma.supportThread.findFirst({ where: { id: threadId, userId, app: APP_ACCUEIL } })
    : null
  const historique = (Array.isArray(thread?.messages) ? thread!.messages : []) as unknown as MessageFil[]

  if (thread && filPlein(historique)) {
    return NextResponse.json({ error: ERREUR_FIL_PLEIN, code: 'fil_plein' }, { status: 429, headers: cors })
  }
  const maintenant = new Date()
  if (!thread) {
    const filsDuMois = await prisma.supportThread.count({
      where: { userId, app: APP_ACCUEIL, createdAt: { gte: debutMoisParis(maintenant) } },
    })
    if (filsDuMoisAtteints(filsDuMois)) {
      return NextResponse.json({ error: ERREUR_FILS_MOIS, code: 'fils_du_mois' }, { status: 429, headers: cors })
    }
  }

  let client
  try {
    client = aiClient('pilotage')
  } catch (err) {
    return NextResponse.json({ error: err instanceof Error ? err.message : 'Clé API absente' }, { status: 503, headers: cors })
  }

  try {
    const model = AI_MODEL.pilotageAccueil
    const response = await client.messages.create({
      model,
      max_tokens: MAX_TOKENS_ACCUEIL,
      // Haiku 5.5 reflechit par defaut (effort medium) : une question a la fois n'en a pas besoin.
      output_config: { effort: 'low' },
      system: promptSysteme(maintenant),
      tools: [OUTIL_PROPOSER_PROFIL],
      messages: versMessages(historique, message),
    })
    await logAiUsage(userId, 'pilotage', model, response.usage, null, { usage: 'pilotage_accueil', echange: randomUUID() })

    let proposition: PropositionProfil | null = null
    for (const bloc of response.content) {
      if (bloc.type === 'tool_use' && bloc.name === NOM_OUTIL_PROPOSER) proposition = nettoyerProposition(bloc.input) ?? proposition
    }
    const texte = textOf(response).trim()
    const reply = texte || (proposition ? REPONSE_PROPOSITION_PAR_DEFAUT : "Je n'ai pas bien compris. Tu peux reformuler ?")

    const now = maintenant.toISOString()
    const misAJour: MessageFil[] = [
      ...historique,
      { role: 'user', content: message, at: now },
      { role: 'assistant', content: reply, at: now, ...(proposition ? { proposition } : {}) },
    ]
    const saved = thread
      ? await prisma.supportThread.update({ where: { id: thread.id }, data: { messages: misAJour as unknown as object[] } })
      : await prisma.supportThread.create({ data: { userId, app: APP_ACCUEIL, messages: misAJour as unknown as object[] } })

    return NextResponse.json(
      { threadId: saved.id, reply, ...(proposition ? { proposition } : {}) },
      { headers: cors },
    )
  } catch (err) {
    console.error('[pilotage/accueil]', err)
    return NextResponse.json({ error: aiErrorMessage(err, 'ANTHROPIC_API_KEY_PILOTAGE') }, { status: 502, headers: cors })
  }
}
