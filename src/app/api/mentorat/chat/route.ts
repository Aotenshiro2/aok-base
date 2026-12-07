// POST /api/mentorat/chat — le mentorat devient une CONVERSATION (1.8.1).
//
// Jusqu'ici le mode mentorat savait faire une chose : générer un plan d'un
// bloc. L'écran donnait pourtant l'impression qu'on pouvait lui répondre.
// Décision Brice du 30/08 : rendre cette impression vraie.
//
// La conversation vit dans une note ÉPINGLÉE du carnet, « Mentorat AOK ».
// C'est le client qui la tient et qui la renvoie ici : le serveur ne stocke
// pas le fil, il répond à un tour. Deux raisons — la note est déjà
// synchronisée, exportée et relisible comme n'importe quelle autre, et on
// n'invente pas un objet « conversation » qui devrait vivre en double.
//
// La règle qui compte : ÉCRIRE EST GRATUIT, DEMANDER EST UN GESTE. L'élève
// écrit autant qu'il veut dans la note sans qu'un jeton parte ; cette route
// n'est appelée que lorsqu'il clique explicitement « demander au mentor ».
// C'est la même grammaire que la capture (le secrétaire écrit, l'étude
// demande) : rien de nouveau à apprendre.
//
// (07/12/2026, lots 1 à 3 de l'audit du mentor) La consigne, les outils et la
// mémoire courte vivent dans src/lib/mentor-pur.ts :
// - la consigne porte la pédagogie et la façon de coacher de l'académie
//   (doctrine, sections 2 et 4) et la posture de Brice ;
// - deux outils renvoient aux contenus et aux fiches, sans nommer qui
//   explique ;
// - la mémoire courte (sujet, question d'ouverture, consigne en cours,
//   réserve) arrive dans body.memoire et repart dans la réponse. Un Carnet
//   qui ne la connaît pas n'envoie rien et ignore les champs ajoutés.
import { NextRequest, NextResponse } from 'next/server'
import type Anthropic from '@anthropic-ai/sdk'
import { getUserId } from '@/lib/api-auth'
import { aiClient, logAiUsage, textOf, aiErrorMessage } from '@/lib/ai'
import { buildMentoratBrief, lireCadrage } from '@/lib/mentorat-brief'
import { resoudreNiveauIA } from '@/lib/ia-niveau'
import { verifierBudget } from '@/lib/ia-budget'
import { resoudreModeleMentor, nomModele } from '@/lib/ia-modeles'
import { consigneLangue } from '@/lib/capture-prompts'
import {
  SYSTEM_PROMPT_MENTOR,
  OUTILS_MENTOR,
  resultatOutilMentor,
  lireMemoire,
  blocMemoirePourPrompt,
  extraireMemoire,
  fusionnerMemoire,
  memoireEnTete,
} from '@/lib/mentor-pur'

// Le mentor raisonne sur 90 jours de trades : au-delà des 10 s de Vercel.
export const maxDuration = 60

/** Le fil renvoyé par le client est borné : au-delà, on garde les derniers
 *  tours. Un carnet ouvert pendant des mois finirait par renvoyer un roman à
 *  chaque question, et le brief chiffré porte déjà l'historique long. */
const MAX_TOURS = 20
const MAX_CARACTERES_PAR_TOUR = 4_000
/** Appels au modèle par question : la réponse, plus deux tours d'outils au plus. */
const MAX_APPELS = 3

interface TourClient {
  role?: unknown
  content?: unknown
}

export async function POST(req: NextRequest) {
  const userId = await getUserId(req)
  if (!userId) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

  // Le mentorat suit le même palier que l'étude : payant.
  const acces = await resoudreNiveauIA(userId)
  if (!acces.etude) {
    return NextResponse.json(
      {
        error: 'mentorat_requis',
        niveau: acces.niveau,
        message:
          acces.niveau === 'libre'
            ? 'Le mode mentorat fait partie du Carnet Premium.'
            : 'Le mode mentorat est réservé aux membres Ao Knowledge.',
      },
      { status: 403 }
    )
  }

  // Même enveloppe budgétaire que la capture et l'étude : une seule fenêtre de
  // 30 jours par membre, tous produits confondus. Un mentorat bavard entame le
  // budget des études, et c'est voulu — c'est le même argent.
  const budget = await verifierBudget(userId, acces.niveau, acces.email)
  if (!budget.autorise) {
    return NextResponse.json(
      { error: budget.motif, message: budget.message, part: budget.part },
      { status: 429 }
    )
  }

  const body = await req.json().catch(() => ({}))
  const brut: TourClient[] = Array.isArray(body.messages) ? body.messages : []
  const tours = brut
    .filter(m => (m.role === 'user' || m.role === 'assistant') && typeof m.content === 'string')
    .map(m => ({
      role: m.role as 'user' | 'assistant',
      content: (m.content as string).slice(0, MAX_CARACTERES_PAR_TOUR),
    }))
    .filter(m => m.content.trim().length > 0)
    .slice(-MAX_TOURS)

  if (tours.length === 0 || tours[tours.length - 1].role !== 'user') {
    return NextResponse.json(
      { error: 'rien_a_repondre', message: 'Écris quelque chose avant de demander au mentor.' },
      { status: 422 }
    )
  }

  const raw = Number(body.days)
  const days = Number.isFinite(raw) ? Math.min(365, Math.max(7, Math.round(raw))) : 90
  const memoireAvant = lireMemoire(body.memoire)

  let client
  try {
    client = aiClient('mentorat')
  } catch (err) {
    return NextResponse.json(
      { error: 'cle_absente', message: err instanceof Error ? err.message : 'Clé API absente' },
      { status: 503 }
    )
  }

  try {
    const brief = await buildMentoratBrief(userId, days, lireCadrage(body.dossiers))
    // (07/12/2026) Le modèle suit le palier, comme l'étude : Opus 5.5 pour le
    // Max, Sonnet 5.5 au plus pour le Premium. Le Carnet propose le choix de
    // son sélecteur (body.modele), le serveur dispose.
    const model = resoudreModeleMentor(typeof body.modele === 'string' ? body.modele : null, acces.niveau)
    const system: Anthropic.TextBlockParam[] = [
      // Les outils et le cadre ne bougent jamais : c'est eux qu'on met en
      // cache (le préfixe couvre tools puis system). Le brief, qui change à
      // chaque trade documenté, et la mémoire passent après le point de cache.
      { type: 'text', text: SYSTEM_PROMPT_MENTOR, cache_control: { type: 'ephemeral' } },
      {
        type: 'text',
        text: [
          `Voici le brief chiffré de l’élève sur ${days} jours :\n\n${brief.text}`,
          blocMemoirePourPrompt(memoireAvant),
          consigneLangue(typeof body.langue === 'string' ? body.langue : null),
        ].filter(Boolean).join('\n\n'),
      },
    ]
    const messages: Anthropic.MessageParam[] = tours.map(t => ({ role: t.role, content: t.content }))

    const usage = { input_tokens: 0, output_tokens: 0, cache_creation_input_tokens: 0, cache_read_input_tokens: 0 }
    let reponse: Anthropic.Message | null = null
    for (let appel = 0; appel < MAX_APPELS; appel++) {
      const dernier = appel === MAX_APPELS - 1
      reponse = await client.messages.create({
        model,
        max_tokens: 2000,
        output_config: { effort: 'medium' },
        system,
        tools: OUTILS_MENTOR,
        // Au dernier appel, plus d'outil : il doit répondre avec ce qu'il a.
        ...(dernier ? { tool_choice: { type: 'none' as const } } : {}),
        messages,
      })
      usage.input_tokens += reponse.usage.input_tokens ?? 0
      usage.output_tokens += reponse.usage.output_tokens ?? 0
      usage.cache_creation_input_tokens += reponse.usage.cache_creation_input_tokens ?? 0
      usage.cache_read_input_tokens += reponse.usage.cache_read_input_tokens ?? 0
      if (reponse.stop_reason !== 'tool_use') break

      // Le contenu de l'assistant repart tel quel (blocs de réflexion compris).
      messages.push({ role: 'assistant', content: reponse.content })
      const resultats: Anthropic.ToolResultBlockParam[] = []
      for (const bloc of reponse.content) {
        if (bloc.type !== 'tool_use') continue
        const r = resultatOutilMentor(bloc.name, bloc.input)
        resultats.push({ type: 'tool_result', tool_use_id: bloc.id, content: r.contenu, ...(r.erreur ? { is_error: true } : {}) })
      }
      messages.push({ role: 'user', content: resultats })
    }

    await logAiUsage(userId, 'mentorat', model, usage, acces.niveau, { usage: 'mentorat_chat' })

    const { texte: reply, changements } = extraireMemoire(reponse ? textOf(reponse) : '')
    if (!reply) {
      return NextResponse.json({ error: 'reponse_vide', message: 'Réponse vide, réessaie.' }, { status: 502 })
    }
    const memoire = fusionnerMemoire(memoireAvant, changements)
    return NextResponse.json({
      reply,
      model,
      modeleNom: nomModele(model),
      budget: { part: budget.part, sansPlafond: budget.sansPlafond, niveau: acces.niveau },
      // Lot 3 : à renvoyer tel quel au prochain appel (body.memoire), et
      // l'en-tête prêt à poser en tête de la note. null = rien à retenir.
      memoire,
      memoireEntete: memoireEnTete(memoire),
    })
  } catch (err) {
    console.error('[mentorat/chat]', err)
    return NextResponse.json(
      { error: 'ia_indisponible', message: aiErrorMessage(err, 'ANTHROPIC_API_KEY_CARNET') },
      { status: 502 }
    )
  }
}
