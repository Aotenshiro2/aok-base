import { NextRequest, NextResponse } from 'next/server'
import { Resend } from 'resend'
import { prisma } from '@/lib/db'
import { getUserId } from '@/lib/api-auth'
import { alerterEquipeTelegram, dernierMessageMembre } from '@/lib/alerte-equipe-telegram'
import { corsHeaders, corsPreflight } from '@/lib/support-cors'
import { PREFIXE_SYSTEME, alerteAutorisee, ligneEquipePrevenue } from '@/lib/liveclub/support-pont-pur'
// (07/12) La reprise par Aoka, derriere REPRISE_ACTIVE (src/lib/reprise/).
import { repriseActive } from '@/lib/reprise/config'
import { ligneReprise } from '@/lib/reprise/declencheur-pur'
import { reprisePresentee, textePriseDeMain } from '@/lib/reprise/textes-pur'
import { ligneGeste, repriseEnCours } from '@/lib/reprise/consigne-pur'
import { repondreEnReprise } from '@/lib/reprise/reprise'
import { noterSyntheseReprise } from '@/lib/reprise/synthese'

/**
 * POST /api/support/escalate — « je veux parler à un humain ».
 *
 * Marque le fil escaladé, puis prévient l'équipe par un VRAI email serveur
 * (Resend) : « connecte-toi au cockpit pour répondre ». Décision Brice du
 * 28/08 : notification à l'escalade seulement, à Brice ET Mélanie.
 *
 * Sans clé Resend, on retombe sur le comportement v1 : le client ouvre
 * un mailto avec la transcription. La réponse porte `notified` pour que le
 * client sache quel monde il habite.
 *
 * Env :
 * - RESEND_API_KEY_SUPPORT  la clé, scopée au périmètre support (convention
 *                           Brice : un produit = une clé = une variable dédiée,
 *                           pour tourner la clé sans rien casser d'autre ;
 *                           Resend permet plusieurs clés par compte).
 *                           RESEND_API_KEY accepté en secours.
 * - SUPPORT_ALERT_EMAILS    destinataires, séparés par des virgules.
 *                           Défaut : brice.delannay@gmail.com (seule adresse que
 *                           Resend accepte tant que le domaine n'est pas vérifié).
 * - SUPPORT_FROM_EMAIL      expéditeur. Défaut : onboarding@resend.dev (marche
 *                           sans vérification de domaine) ; passer à une adresse
 *                           @aoknowledge.com une fois le domaine vérifié.
 */

interface ThreadMessage {
  role: string
  content: string
  at?: string
}

const CONTACT_EMAIL = 'brice.d@aoknowledge.com'

export function OPTIONS(req: NextRequest) {
  return corsPreflight(req)
}

export async function POST(req: NextRequest) {
  const cors = corsHeaders(req)
  const userId = await getUserId(req)
  if (!userId) return NextResponse.json({ error: 'Unauthorized' }, { status: 401, headers: cors })

  const body = await req.json().catch(() => ({}))
  const threadId = typeof body.threadId === 'string' ? body.threadId : null
  // Visiteurs en session anonyme (MelTrade) : auth.users n'a pas d'email,
  // le widget demande une adresse de contact au moment de l'escalade.
  const contactEmail = typeof body.contactEmail === 'string' ? body.contactEmail.trim().slice(0, 200) : null

  let thread = null
  // (03/12, double ligne du 02/12 a 500 ms) Deux appels du meme fil presque
  // ensemble lisaient tous deux le fil avant la ligne « Équipe prévenue ».
  // L'escalade se prend par un update conditionnel (verrou de ligne) : un
  // second appel dans les 60 s ne change rien, ne previent personne, et le
  // widget lit notified = true. L'appel qui a pris le verrou et n'a prevenu
  // personne le rend (escalatedAt remis a sa valeur d'avant, plus bas) : un
  // doublon voit donc soit un appel encore en cours, soit un appel qui a
  // prevenu l'equipe (ligne posee, ou deja prevenue dans les 10 minutes).
  let doublon = false
  let verrou: { pose: Date; avant: Date | null } | null = null
  if (threadId) {
    thread = await prisma.supportThread.findFirst({ where: { id: threadId, userId } })
    if (thread) {
      const pose = new Date()
      const pris = await prisma.supportThread.updateMany({
        where: { id: thread.id, OR: [{ escalatedAt: null }, { escalatedAt: { lt: new Date(pose.getTime() - 60_000) } }] },
        data: { escalatedAt: pose },
      })
      doublon = pris.count === 0
      if (!doublon) verrou = { pose, avant: thread.escalatedAt }
    }
  }

  // (07/12, reprise lot 3) Le fil tel qu'avant l'escalade : Aoka ne prend la main que sur un echange deja commence.
  const filAvant = thread ? (Array.isArray(thread.messages) ? thread.messages as unknown[] : []) : null

  // ESCALADE IMMÉDIATE (« parler à un humain » sans avoir parlé à l'IA) : il
  // n'y a pas encore de fil. Il faut le CRÉER, sinon l'email part mais le
  // cockpit n'a rien à afficher — c'est le trou constaté au test d'Adil le
  // 04/09 (email reçu, onglet Support vide). Le message d'ouverture dit d'où
  // vient le fil pour que la liste du cockpit ait quelque chose à montrer.
  if (!thread) {
    // 'telegram' est reserve aux fils du bot Live Club (support-pont.ts).
    const appBrute = typeof body.app === 'string' && body.app.trim()
      ? body.app.trim().slice(0, 40)
      : 'site'
    const app = appBrute.toLowerCase() === 'telegram' ? 'site' : appBrute
    thread = await prisma.supportThread.create({
      data: {
        userId,
        app,
        escalatedAt: new Date(),
        messages: [{
          role: 'user',
          content: contactEmail
            ? `(a demandé un humain sans passer par l'IA — contact laissé : ${contactEmail})`
            : "(a demandé un humain sans passer par l'IA)",
          at: new Date().toISOString(),
        }],
      },
    })
  }

  // (20/11, alertes en triple du 11/11) Au plus une alerte par fil toutes les
  // 10 minutes, la meme regle que le bot des membres (alerteAutorisee,
  // support-pont-pur.ts) : la ligne « [système] Équipe prévenue » date la
  // derniere. Elle n'est posee qu'APRES un envoi reussi (email ou Telegram) :
  // si rien n'est parti, un nouvel essai pourra prevenir l'equipe. Deja
  // prevenue : ni email ni Telegram, et le widget lit notified = true.
  const dejaPrevenue = doublon || !alerteAutorisee(thread.messages, Date.now())

  let notified = dejaPrevenue
  const apiKey = dejaPrevenue ? undefined : process.env.RESEND_API_KEY_SUPPORT ?? process.env.RESEND_API_KEY
  if (apiKey) {
    try {
      // L'email du membre : le fil ne porte que le userId Supabase.
      const rows = await prisma.$queryRaw<{ email: string | null }[]>`
        select email from auth.users where id = ${userId}::uuid`
      const memberEmail = rows[0]?.email ?? contactEmail ?? `visiteur anonyme (${userId.slice(0, 8)}…)`

      const messages = (Array.isArray(thread?.messages) ? thread!.messages : []) as unknown as ThreadMessage[]
      const derniers = messages.slice(-6)
      const transcript = derniers.length
        ? derniers
            .map(m => `<p><strong>${m.role === 'user' ? 'Membre' : m.role === 'human' ? 'Équipe' : 'IA'}</strong> : ${
              String(m.content).replace(/&/g, '&amp;').replace(/</g, '&lt;').slice(0, 600)
            }</p>`)
            .join('\n')
        : '<p><em>Fil sans historique (escalade immédiate).</em></p>'

      const to = (process.env.SUPPORT_ALERT_EMAILS ?? 'brice.delannay@gmail.com')
        .split(',')
        .map(s => s.trim())
        .filter(Boolean)

      const resend = new Resend(apiKey)
      const { error } = await resend.emails.send({
        from: process.env.SUPPORT_FROM_EMAIL ?? 'AOK Support <onboarding@resend.dev>',
        to,
        subject: `Support : ${memberEmail} veut parler à un humain`,
        html: [
          `<p><strong>${memberEmail}</strong> a demandé un humain dans le support`,
          ` (app : ${thread?.app ?? 'inconnue'}).</p>`,
          contactEmail && rows[0]?.email && contactEmail !== rows[0].email
            ? `<p>Email de contact laissé dans le chat : ${contactEmail.replace(/&/g, '&amp;').replace(/</g, '&lt;')}</p>`
            : '',
          `<p><a href="https://cockpit.aoknowledge.com/?vue=support">Ouvrir l'onglet Support du cockpit</a> pour répondre.</p>`,
          '<hr />',
          '<p>Derniers échanges :</p>',
          transcript,
        ].join('\n'),
      })
      notified = !error
      if (error) console.error('[support/escalate] resend:', error)
    } catch (err) {
      // L'échec d'email ne doit jamais casser l'escalade elle-même.
      console.error('[support/escalate] envoi impossible:', err)
    }
  }

  // (16/10) Et un message Telegram d'Agent AOK a Brice et Mel, meme sans email.
  // Il finit par la reference du fil : ils peuvent lui repondre depuis Agent AOK.
  if (!dejaPrevenue) try {
    const rows = await prisma.$queryRaw<{ email: string | null }[]>`
      select email from auth.users where id = ${userId}::uuid`
    const messages = Array.isArray(thread?.messages) ? thread!.messages : []
    const livres = await alerterEquipeTelegram({
      origine: `support du site, app ${thread?.app ?? 'inconnue'}`,
      qui: rows[0]?.email ?? contactEmail ?? 'visiteur anonyme',
      dernierMessage: dernierMessageMembre(messages),
      reponseDans: 'son chat',
      fil: thread.id,
    })
    if (livres > 0) notified = true
  } catch (err) {
    console.error('[support/escalate] alerte Telegram impossible:', err)
  }

  // La ligne qui date l'alerte, seulement si au moins un canal a prevenu l'equipe.
  if (!dejaPrevenue && notified) {
    try {
      await prisma.$executeRaw`
        update public."SupportThread"
        set messages = coalesce(messages, '[]'::jsonb) || ${JSON.stringify([ligneEquipePrevenue(new Date().toISOString())])}::jsonb
        where id = ${thread.id}`
    } catch (err) {
      console.error('[support/escalate] ligne equipe prevenue non posee:', err)
    }
  }

  // Personne de prevenu : le verrou est rendu (escalatedAt d'avant, si personne
  // ne l'a change entre-temps), pour qu'un nouvel essai puisse prevenir.
  if (verrou && !notified) {
    await prisma.supportThread.updateMany({
      where: { id: thread.id, escalatedAt: verrou.pose },
      data: { escalatedAt: verrou.avant },
    }).catch(err => console.error('[support/escalate] verrou non rendu:', err))
  }

  // (07/12, reprise lot 3) Interrupteur allume : Aoka prend la main (T7 une fois, T1,
  // puis sa reponse) sur un echange deja commence, sans doublon. Ecrit au fil en
  // une requete (concatenation jsonb), rendu au widget dans `reprise`. Une panne
  // du modele : T1 seul. L'escalade elle-meme ne depend jamais de cette etape.
  let reprise: string | null = null
  if (repriseActive() && !doublon && filAvant && filAvant.length > 0 && !repriseEnCours(filAvant)) {
    try {
      const at = new Date().toISOString()
      const rep = await repondreEnReprise({ compte: userId, fil: filAvant, texte: '' })
      const priseDeMain = textePriseDeMain('humain', reprisePresentee(filAvant))
      reprise = rep ? `${priseDeMain}\n\n${rep.texte}` : priseDeMain
      const lignes = [
        { role: 'system', content: `${PREFIXE_SYSTEME}${ligneReprise('humain')}`, at },
        ...(rep?.geste ? [{ role: 'system', content: `${PREFIXE_SYSTEME}${ligneGeste(rep.geste)}`, at }] : []),
        { role: 'assistant', content: reprise, at, auteur: 'reprise' },
      ]
      await prisma.$executeRaw`
        update public."SupportThread"
        set messages = coalesce(messages, '[]'::jsonb) || ${JSON.stringify(lignes)}::jsonb
        where id = ${thread.id}`
      // (lot 5) La synthese anonyme d'amelioration dans Signaux.
      await noterSyntheseReprise({ qui: { userId }, declencheur: 'humain', fil: [...filAvant, ...lignes] })
    } catch (err) {
      reprise = null
      console.error('[support/escalate] reprise non ecrite:', err instanceof Error ? err.name : 'erreur')
    }
  }

  // `email` reste pour les clients v1 (mailto de secours quand notified=false).
  // `threadId` : le fil (peut-être créé à l'instant), pour que le widget
  // continue la conversation dessus au lieu d'en ouvrir un deuxième.
  return NextResponse.json(
    // (07/12, reprise lot 3) `reprise` : le texte d'Aoka (null eteint) ; `peutFermer` : le bouton T6.
    { email: CONTACT_EMAIL, notified, threadId: thread.id, reprise, peutFermer: repriseActive() && notified },
    { headers: cors },
  )
}
