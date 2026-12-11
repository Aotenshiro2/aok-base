// LE CODE PERSONNEL DE LA SEANCE OFFERTE : L'EMISSION A L'ACHAT (offre Noel 2026).
// Appele par les deux chemins d'achat de la partie 2 : PayPal
// (api/club/paypal/capturer) et Stripe (api/academie/achat/webhook). Un code par
// achat (idempotent sur la reference), seulement pour un achat fait du 20/12
// 00:00 au 24/12 23:59, heure de Paris. Le mail d'achat n'est pas touche.
// Le filet : scripts/rattrapage-codes-noel.mjs (achats de la fenetre sans code).

import { randomBytes } from 'node:crypto'
import { prisma } from '@/lib/db'
import { emettreCodeNoel } from './codes-noel-base'
import { COACH_CODE_DEFAUT, OFFRE_CODE, dansFenetreNoel, genererCodeNoel, referenceAchat } from './codes-noel-pur'

/** Ne jette jamais : un echec est journalise et signale a l'equipe (le rattrapage le reprendra). */
export async function codeNoelApresAchat(a: {
  source: 'paypal' | 'stripe'; reference: string; email: string | null; userId: string | null; essai: boolean; quand?: Date
}): Promise<'emis' | 'deja' | 'sans_email' | 'hors_fenetre' | 'essai' | 'echec'> {
  if (a.essai) return 'essai'
  if (!dansFenetreNoel(a.quand ?? new Date())) return 'hors_fenetre'
  const ref = referenceAchat(a.source, a.reference)
  try {
    const r = await emettreCodeNoel(prisma, {
      code: () => genererCodeNoel(randomBytes(8)), email: a.email, userId: a.userId,
      offre: OFFRE_CODE, source: a.source, reference: ref, coach: COACH_CODE_DEFAUT,
    })
    const issue = !r ? 'sans_email' : r.cree ? 'emis' : 'deja'
    console.info(`[noel/code] ${issue} achat=${ref.slice(0, 18)}`)
    if (issue === 'sans_email') await signaler(`Séance offerte de Noël : achat ${ref.slice(0, 24)} sans email connu, aucun code émis. À poser à la main.`)
    return issue
  } catch (err) {
    console.warn(`[noel/code] ECHEC achat=${ref.slice(0, 18)} : ${(err instanceof Error ? err.message : String(err)).split('\n')[0].slice(0, 120)}`)
    await signaler(`Séance offerte de Noël : le code de l'achat ${ref.slice(0, 24)} n'a pas pu être émis. Lancer scripts/rattrapage-codes-noel.mjs.`)
    return 'echec'
  }
}

async function signaler(texte: string) {
  try {
    const { alerterEquipeClub } = await import('@/lib/academie/club-paypal')
    await alerterEquipeClub(texte)
  } catch { /* jamais bloquant */ }
}
