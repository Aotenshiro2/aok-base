import { NextResponse } from 'next/server'
import { lirePrixReferenceForfait3Mois } from '@/lib/cockpit-gestes-membre'
import { messageErreur } from '@/lib/liveclub/pur'

/**
 * GET /api/liveclub/prix-reference : le test de la cle Stripe de LECTURE du
 * bot Live Club (07/12/2026, Brice : « il te suffit de lancer un test pour
 * savoir si elle est capable d'avoir l'info »). Lance la MEME lecture que le
 * passage du mensuel au forfait de 3 mois (lirePrixReferenceForfait3Mois :
 * prix a la cle liveclub_forfait_3_mois, sinon le 267 EUR par son id) et rend
 * le verdict : le prix retenu, ou le motif (archive, illisible, cle absente).
 *
 * Lecture seule, aucune entree, aucune ecriture. Rend le NOM de la variable
 * de cle utilisee, jamais sa valeur ; toute chaine qui ressemble a une cle
 * Stripe est masquee dans un message d'erreur. Le resultat est garde
 * 10 minutes en memoire de l'instance : au plus deux appels Stripe par
 * instance et par fenetre, quel que soit le nombre de visites.
 */

export const dynamic = 'force-dynamic'
export const maxDuration = 30

const GARDE_MS = 10 * 60 * 1000
let dernier: { a: number; corps: Record<string, unknown> } | null = null

function nomDeLaCle(): string | null {
  if (process.env.STRIPE_READ_KEY_MELANIE?.trim()) return 'STRIPE_READ_KEY_MELANIE'
  if (process.env.STRIPE_AGENT_KEY_MELANIE?.trim()) return 'STRIPE_AGENT_KEY_MELANIE'
  return null
}

function masquer(texte: string): string {
  return texte.replace(/\b(?:sk|rk|pk)_(?:live|test)_[A-Za-z0-9*]+/g, '[cle masquee]').slice(0, 200)
}

export async function GET() {
  const maintenant = Date.now()
  if (dernier && maintenant - dernier.a < GARDE_MS) {
    return NextResponse.json({ ...dernier.corps, garde: true }, { headers: { 'Cache-Control': 'no-store' } })
  }
  const cle = nomDeLaCle()
  let corps: Record<string, unknown>
  try {
    const lu = await lirePrixReferenceForfait3Mois()
    corps = { ok: true, cle, lu_le: new Date(maintenant).toISOString(), ...lu }
  } catch (err) {
    corps = { ok: false, cle, lu_le: new Date(maintenant).toISOString(), erreur: masquer(messageErreur(err)) }
  }
  dernier = { a: maintenant, corps }
  console.info(`[liveclub/prix-reference] ok=${corps.ok} cle=${cle ?? 'aucune'}`)
  return NextResponse.json(corps, { headers: { 'Cache-Control': 'no-store' } })
}
