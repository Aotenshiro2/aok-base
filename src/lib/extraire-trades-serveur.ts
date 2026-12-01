// « Captures TradingView en trades à noter » (Carnet 1.13.0) côté serveur :
// la capture relue dans le dossier du membre, puis l'appel à l'IA. Même moteur
// que lire-ordre-serveur.ts (produit 'pilotage', AI_MODEL.pilotage, outil
// forcé). Le poste dépend de la nature lue : 'document' pour un graphique (le
// compteur des paliers, comme une lecture de document), 'capture_classement'
// pour un relevé ou une autre capture (hors compteur, coût suivi). Les règles
// sont dans extraire-trades-pur.ts.

import Anthropic from '@anthropic-ai/sdk'
import { aiClient, aiErrorMessage, AI_MODEL, logAiUsage } from '@/lib/ai'
import { typeImageDe } from '@/lib/lire-ordre-pur'
import {
  DELAI_CAPTURE_MS, MAX_JETONS_CAPTURE, OCTETS_MAX_CAPTURE, OUTIL_CAPTURE, PROMPT_CAPTURE,
  compteAuQuota, contenuCapture, lectureCaptureDepuisIA, type LectureCapture,
} from '@/lib/extraire-trades-pur'

type Echec = { erreur: string; statut: number; indisponible?: boolean }

/** La capture du membre, relue depuis l'url reconstruite par le serveur (jamais celle reçue). */
export async function imageDuMembre(userId: string, fichier: string): Promise<{ media: string; data: string } | Echec> {
  const base = (process.env.NEXT_PUBLIC_SUPABASE_URL ?? '').replace(/\/+$/, '')
  if (!base) return { erreur: 'Stockage indisponible.', statut: 503, indisponible: true }
  const url = `${base}/storage/v1/object/public/extension-images/${encodeURIComponent(userId)}/images/${encodeURIComponent(fichier)}`
  let res: Response
  try {
    res = await fetch(url, { signal: AbortSignal.timeout(10_000), cache: 'no-store' })
  } catch {
    return { erreur: 'Capture introuvable pour le moment, réessaie.', statut: 502 }
  }
  if (res.status === 404 || res.status === 400) return { erreur: 'Capture introuvable : renvoie-la par upload-image.', statut: 400 }
  if (!res.ok) return { erreur: 'Capture introuvable pour le moment, réessaie.', statut: 502 }
  if (Number(res.headers.get('content-length') ?? 0) > OCTETS_MAX_CAPTURE) return trop()
  const octets = Buffer.from(await res.arrayBuffer())
  if (octets.length > OCTETS_MAX_CAPTURE) return trop()
  const data = octets.toString('base64')
  const media = typeImageDe(data)
  if (!media) return { erreur: 'Une capture PNG, JPEG, WebP ou GIF.', statut: 400 }
  return { media, data }
}

const trop = (): Echec => ({ erreur: 'Capture trop lourde : compresse-la (JPEG ou WebP, 2000 px de large au plus).', statut: 413 })

export async function lireCaptureParIA(
  userId: string, media: string, data: string, messageRef: string,
): Promise<{ lecture: LectureCapture } | Echec> {
  let ia
  try {
    ia = aiClient('pilotage')
  } catch (err) {
    return { erreur: err instanceof Error ? err.message : 'Lecture indisponible', statut: 503, indisponible: true }
  }
  try {
    const model = AI_MODEL.pilotage
    const reponse = await ia.messages.create({
      model,
      max_tokens: MAX_JETONS_CAPTURE,
      system: [{ type: 'text', text: PROMPT_CAPTURE, cache_control: { type: 'ephemeral' } }],
      tools: [OUTIL_CAPTURE],
      tool_choice: { type: 'tool', name: OUTIL_CAPTURE.name },
      messages: [{ role: 'user', content: contenuCapture(media, data) }],
    } as never, { timeout: DELAI_CAPTURE_MS, maxRetries: 0 })
    const entree = (reponse.content.find((c: { type: string }) => c.type === 'tool_use') as { input?: unknown } | undefined)?.input
    const lecture = lectureCaptureDepuisIA(entree, messageRef)
    // Le poste suit la nature : seul un graphique compte une lecture du palier.
    await logAiUsage(userId, 'pilotage', model, reponse.usage, null, { usage: compteAuQuota(lecture.nature) ? 'document' : 'capture_classement' })
    if (reponse.stop_reason === 'max_tokens') {
      for (const t of lecture.trades) {
        t.confiance = Math.min(t.confiance, 0.5)
        t.doutes = ['Lecture coupée : vérifie chaque champ.', ...(t.doutes ?? [])].slice(0, 5)
      }
    }
    return { lecture }
  } catch (err) {
    console.error('[carnet/extraire-trades]', err instanceof Error ? err.message : err)
    if (err instanceof Anthropic.APIConnectionTimeoutError) {
      return { erreur: 'La lecture a pris trop de temps : réessaie, ou recadre la capture sur les positions.', statut: 504 }
    }
    return { erreur: aiErrorMessage(err, 'ANTHROPIC_API_KEY_PILOTAGE'), statut: 502 }
  }
}
