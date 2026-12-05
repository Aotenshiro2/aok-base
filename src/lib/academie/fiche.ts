// La fiche de cours cachee d'une lecon (05/12/2026), cote serveur : lecture
// de academie_fiches (SQL brut, la table n'est PAS au schema Prisma), compte
// du quota (meme compteur que la capture IA : AiUsage) et lecture des images
// dans Supabase Storage. Les regles sont dans fiche-pur.ts.

import { createClient, type SupabaseClient } from '@supabase/supabase-js'
import { prisma } from '@/lib/db'
import { BUCKET_IMAGES_FICHE, estTableAbsente, ligneVisible, type LigneFiche } from './fiche-pur'

const COLONNES = 'id::text as id, lecon_id::text as lecon_id, titre, contenu, images, statut, maj_le, verdict_valide'

/** La fiche d'une lecon (partie test retiree tant que le verdict n'est pas valide), null si aucune OU si la table n'existe pas encore (migration pas appliquee). Jette sur une panne. */
export async function lireFicheDeLecon(leconId: string): Promise<LigneFiche | null> {
  try {
    const lignes = await prisma.$queryRawUnsafe<LigneFiche[]>(
      `select ${COLONNES} from public.academie_fiches where lecon_id = $1::uuid limit 1`, leconId)
    return lignes[0] ? ligneVisible(lignes[0]) : null
  } catch (err) {
    if (estTableAbsente(err)) return null
    throw err
  }
}

/** Une fiche par son id, null si aucune ou table absente. Jette sur une panne. */
export async function lireFicheParId(id: string): Promise<LigneFiche | null> {
  try {
    const lignes = await prisma.$queryRawUnsafe<LigneFiche[]>(
      `select ${COLONNES} from public.academie_fiches where id = $1::uuid limit 1`, id)
    return lignes[0] ? ligneVisible(lignes[0]) : null
  } catch (err) {
    if (estTableAbsente(err)) return null
    throw err
  }
}

function micros(v: string | undefined, defaut: number): number {
  const n = Number(v)
  return Math.round((Number.isFinite(n) && n >= 0 ? n : defaut) * 1_000_000)
}

/**
 * Ce que coute UNE fiche servie dans le budget IA du membre (meme compteur,
 * meme fenetre de 30 jours, meme limite que la capture : ia-budget.ts compte
 * en euros, pas en nombre). Par defaut 0,004 EUR, le prix d'une capture Haiku
 * (commentaire de AiUsage.costMicros) ; reglable par IA_COUT_FICHE (en euros)
 * sans redeployer.
 */
export const COUT_FICHE_MICROS = micros(process.env.IA_COUT_FICHE, 0.004)

/**
 * Compte une fiche servie : une ligne AiUsage (product 'capture', usage
 * 'fiche', aucun jeton), lue ensuite par verifierBudget comme toute capture.
 * Au mieux : une panne d'ecriture ne prive pas le membre de sa fiche, elle est
 * signalee par l'appelant.
 */
export async function compterFicheServie(userId: string, niveau: string): Promise<void> {
  await prisma.aiUsage.create({
    data: {
      userId,
      product: 'capture',
      model: 'fiche-cours',
      inputTokens: 0,
      outputTokens: 0,
      costMicros: COUT_FICHE_MICROS,
      niveau,
      usage: 'fiche',
    },
  })
}

let client: SupabaseClient | null = null

function clientStockage(): SupabaseClient | null {
  if (client) return client
  const url = (process.env.NEXT_PUBLIC_SUPABASE_URL || process.env.SUPABASE_URL || '').trim()
  const cle = (process.env.SUPABASE_SERVICE_ROLE_KEY ?? '').trim()
  if (!url || !cle) return null
  client = createClient(url, cle, { auth: { persistSession: false, autoRefreshToken: false } })
  return client
}

export type ImageLue =
  | { ok: true; octets: ArrayBuffer }
  | { ok: false; erreur: 'config' | 'introuvable' | 'indisponible' }

/** Les octets d'une image de fiche dans le bucket prive. Ne verifie PAS le droit (travail de la route). */
export async function lireImageFiche(cle: string): Promise<ImageLue> {
  const s = clientStockage()
  if (!s) return { ok: false, erreur: 'config' }
  try {
    const { data, error } = await s.storage.from(BUCKET_IMAGES_FICHE).download(cle)
    if (error || !data) {
      const e = (error ?? {}) as { status?: unknown; statusCode?: unknown; message?: unknown }
      const absent = e.status === 404 || e.statusCode === '404' || e.statusCode === 404 || /not.?found/i.test(String(e.message ?? ''))
      return { ok: false, erreur: absent ? 'introuvable' : 'indisponible' }
    }
    return { ok: true, octets: await data.arrayBuffer() }
  } catch {
    return { ok: false, erreur: 'indisponible' }
  }
}
