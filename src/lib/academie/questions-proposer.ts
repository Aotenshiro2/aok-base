// « Proposer une reponse » aux questions des lecons, partie SERVEUR (01/12/2026). La logique pure (themes,
// choix des passages, consigne) : questions-proposer-pur.ts. Ici : lire la question et sa lecon, lire les
// themes et les passages candidats (academie_themes, academie_passages), appeler le modele avec la cle du
// Cockpit seulement, tracer le cout dans Depense IA. Rien n'est ecrit sur la question : le brouillon revient
// a l'ecran, Brice corrige puis choisit Publier, Repondre en prive ou Ecarter.
import type Anthropic from '@anthropic-ai/sdk'
import { aiClient, aiErrorMessage, logAiUsage } from '@/lib/ai'
import { coutMicroEuros } from '@/lib/ia-prix'
import {
  CONSIGNE_SYSTEME, choisirPassages, compilerThemes, messageUtilisateur, nettoyerBrouillon, reference, termesDe, themesDe,
  type LeconQuestion, type Passage, type Theme,
} from './questions-proposer-pur'

type Db = { $queryRawUnsafe<T = unknown>(sql: string, ...v: unknown[]): Promise<T> }

/** Haiku 5.5 (decision du brief : environ 0,1 centime par brouillon), surchargeable sans redeployer de code. */
export const MODELE_PROPOSER = process.env.AI_MODEL_QUESTIONS ?? 'claude-haiku-5-5'

const SQL_QUESTION = `
  select q.id, q.question, q.statut,
         l.slug as lecon_slug, l.titre as lecon_titre, coalesce(l.ordre, 0)::int as lecon_ordre,
         m.slug as module_slug, m.titre as module_titre, coalesce(m.ordre, 0)::int as module_ordre
    from public.academie_questions_lecons q
    join public.academie_lecons l on l.id = q.lecon_id
    join public.academie_modules m on m.id = l.module_id
   where q.id = $1::uuid`

const SQL_THEMES = `select slug, titre, motifs from public.academie_themes order by ordre`

// Les candidats : les passages qui partagent un theme avec la question, et toujours ceux de la lecon de la
// question. Plafond large ; le tri fin se fait en memoire (choisirPassages).
const SQL_CANDIDATS = `
  select id, module_slug, module_titre, module_ordre, lecon_slug, lecon_titre, lecon_ordre, source, document,
         page, debut_s, fin_s, texte, themes
    from public.academie_passages
   where themes && $1::text[] or (module_slug = $2 and lecon_slug = $3)
   order by cardinality(array(select unnest(themes) intersect select unnest($1::text[]))) desc, module_ordre, lecon_ordre
   limit 2500`

export type ResultatProposer =
  | { ok: true; brouillon: string; sources: string[]; themes: string[]; cout_micros: number; modele: string }
  | { ok: false; status: number; erreur: string }

/** La question, ses themes et les passages choisis, sans appel au modele (aussi pour un essai a blanc). */
export async function preparerProposition(db: Db, id: string) {
  const lignes = await db.$queryRawUnsafe<(LeconQuestion & { id: string; question: string; statut: string })[]>(SQL_QUESTION, id)
  const q = lignes[0]
  if (!q) return null
  const themes = await db.$queryRawUnsafe<Theme[]>(SQL_THEMES)
  const themesQ = themesDe(`${q.question} ${q.lecon_titre}`, compilerThemes(themes))
  const termes = termesDe(q.question, q.lecon_titre)
  const candidats = await db.$queryRawUnsafe<Passage[]>(SQL_CANDIDATS, themesQ, q.module_slug, q.lecon_slug)
  return { q, themesQ, termes, candidats: candidats.length, choisis: choisirPassages(candidats, q, themesQ, termes) }
}

export async function proposerReponse(db: Db, id: string, userId: string): Promise<ResultatProposer> {
  const prep = await preparerProposition(db, id)
  if (!prep) return { ok: false, status: 404, erreur: 'Question introuvable.' }
  const { q, themesQ, choisis } = prep

  let reponse: Anthropic.Message
  try {
    reponse = await aiClient('cockpit').messages.create({
      model: MODELE_PROPOSER,
      max_tokens: 4000,
      system: CONSIGNE_SYSTEME,
      messages: [{ role: 'user', content: messageUtilisateur(q, q.question, choisis) }],
      output_config: { effort: 'low' },
    })
  } catch (err) {
    console.error(`[cockpit/questions-lecons] proposer ${id.slice(0, 8)} : appel en echec (${err instanceof Error ? err.name : 'erreur'})`)
    return { ok: false, status: 502, erreur: aiErrorMessage(err, 'ANTHROPIC_API_KEY_COCKPIT') }
  }
  await logAiUsage(userId, 'cockpit', MODELE_PROPOSER, reponse.usage, null, { usage: 'questions_proposer', echange: id })
  const cout = coutMicroEuros(MODELE_PROPOSER, reponse.usage)

  if (reponse.stop_reason === 'refusal') return { ok: false, status: 502, erreur: 'Le modèle a refusé de proposer une réponse.' }
  const texte = reponse.content
    .filter((b): b is Anthropic.TextBlock => b.type === 'text')
    .map((b) => b.text)
    .join('')
  const brouillon = nettoyerBrouillon(texte)
  if (!brouillon) return { ok: false, status: 502, erreur: 'Le modèle n\'a rien proposé : réessaie.' }
  return { ok: true, brouillon, sources: choisis.map(reference), themes: themesQ, cout_micros: cout, modele: MODELE_PROPOSER }
}
