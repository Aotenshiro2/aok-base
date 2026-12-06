import { NextRequest, NextResponse } from 'next/server'
import { timingSafeEqual } from 'node:crypto'
import { passageQuotidien } from '@/lib/liveclub/passage'
import { veilleBunny } from '@/lib/veille-bunny'
import { resumeMensuel } from '@/lib/liveclub/resume-mensuel'
import { digestAnimateurs } from '@/lib/digest-animateur'

/**
 * GET /api/cron/liveclub : le passage quotidien du Live Club (29/09), lance
 * par le cron Vercel (vercel.json, 7 h UTC). Pauses, acces broker,
 * desabonnes (SIMULES tant que LIVECLUB_SORTIES_ACTIVES n'est pas '1'),
 * rappel J-3 avant chaque prelevement, sorties abusives de Metricgram
 * (signalees, lien de retour en prive), purge des conversations, et depuis le
 * 09/11 les points par jour du classement de l'academie : toute la
 * logique vit dans
 * src/lib/liveclub/passage.ts.
 *
 * Garde : en-tete Authorization: Bearer <CRON_SECRET>, que Vercel envoie tout
 * seul quand CRON_SECRET est pose sur le projet. Sans la variable, tout est
 * refuse. Le middleware laisse passer un Bearer, c'est ici qu'il est verifie.
 *
 * Reponse : la synthese du passage, en comptes seulement (jamais un email,
 * un nom ou un lien).
 */

export const maxDuration = 300
export const dynamic = 'force-dynamic'

function autorise(req: NextRequest): boolean {
  const secret = process.env.CRON_SECRET?.trim()
  if (!secret) {
    console.warn('[cron/liveclub] CRON_SECRET absent du projet journal : passage refuse.')
    return false
  }
  const recu = Buffer.from(req.headers.get('authorization') ?? '')
  const attendu = Buffer.from(`Bearer ${secret}`)
  return recu.length === attendu.length && timingSafeEqual(recu, attendu)
}

export async function GET(req: NextRequest) {
  if (!autorise(req)) return NextResponse.json({ ok: false, erreur: 'Unauthorized' }, { status: 401 })
  const debut = Date.now()
  try {
    // (30/11) Le 1er du mois (jour de Paris), le resume du mois qui vient de finir, en un message a
    // part, AVANT le passage : quelques secondes, hors du budget du passage. Les autres jours, il ne
    // lit rien (etat 'pas_le_1er'). Une fois par mois (cockpit_resumes_mensuels), jamais bloquant.
    // Au plus 20 s d'attente : au-dela le passage demarre (l'envoi en cours continue de son cote).
    const mensuel = await Promise.race<{ etat: string }>([
      resumeMensuel().catch(() => ({ etat: 'panne' })),
      new Promise(r => setTimeout(() => r({ etat: 'delai' }), 20_000)),
    ])
    const synthese = await passageQuotidien()
    // (05/12) Le point du matin de chaque compte du niveau animateur (digest-animateur.ts), APRES le
    // passage, donc apres le resume de l'equipe. Jamais bloquant : il ne jette pas, et au plus 20 s
    // (moins s'il reste moins de temps a la route) ; au-dela la route repond, l'envoi en cours
    // continue de son cote. Une fois par jour et par compte, DIGEST_ANIMATEUR=0 le coupe.
    const resteMs = Math.min(20_000, 285_000 - (Date.now() - debut))
    const digest = resteMs < 2_000 ? { etat: 'reporte' } : await Promise.race<{ etat: string; envoyes?: number; comptes?: number }>([
      digestAnimateurs().catch(() => ({ etat: 'panne' })),
      new Promise(r => setTimeout(() => r({ etat: 'delai' }), resteMs)),
    ])
    // (21/11) La veille Bunny : solde prepaye sous le seuil, ou suivi qui ne lit plus le solde =
    // message a l'equipe par Agent AOK, au plus une fois par jour et par type.
    const bunny = await veilleBunny().catch(() => ({ lu: false, alerte: false, panne: false, livres: 0, deja: 0 }))
    return NextResponse.json({
      ...synthese, bunny, mensuel: { etat: mensuel.etat },
      digest_animateur: { etat: digest.etat, envoyes: digest.envoyes ?? 0, comptes: digest.comptes ?? 0 },
    })
  } catch (err) {
    // Filet : passageQuotidien rend ses erreurs dans la synthese.
    console.error(`[cron/liveclub] passage interrompu : ${(err instanceof Error ? err.message : String(err)).split('\n')[0].slice(0, 200)}`)
    return NextResponse.json({ ok: false, erreur: 'Passage interrompu, voir les logs.' }, { status: 500 })
  }
}
