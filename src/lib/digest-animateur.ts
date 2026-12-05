// (05/12/2026, Brice) LE POINT DU MATIN D'UN COMPTE DU NIVEAU ANIMATEUR (chantier espace-adrien).
// « Adrien avait bien parlé avec le bot, il peut désormais lui envoyer son Digest. »
//
// QUI : tout compte d'Agent AOK (cockpit_telegram_comptes) dont le compte AOK est du niveau
// animateur (cockpit_niveaux) et HORS cockpit_allowlist (la meme regle que niveauAgentTelegram :
// l'allowlist l'emporte). Aucun code propre a une personne.
//
// QUOI : digest-animateur-pur.ts. Les donnees sont lues EN SON NOM, avec exactement les droits de
// son navigateur (claims du JWT, role authenticated, comme executeurServeur) :
//   - espace_mon_mois (lives comptes, gains, filleuls) par executeurServeur ;
//   - la vue cockpit_support_threads (ouverte a son niveau) et cockpit_telegram_membres (policy
//     _select_niveau) pour les fils qui attendent un humain et le nom du membre.
// Seule lecture hors de son perimetre : les comptes d'Agent AOK (qui recoit, et l'equipe a exclure
// des fils, comme le resume du matin). Elle ne part jamais dans le texte.
//
// QUAND : le cron du Live Club (/api/cron/liveclub, 7 h UTC), APRES le passage et donc apres le
// resume de l'equipe, jamais bloquant. UNE FOIS PAR JOUR ET PAR COMPTE : table
// cockpit_digest_animateur_envois (migration 20261205150000), ligne reservee AVANT l'envoi. Table
// absente = aucun envoi (jamais deux plutot qu'un de trop).
//
// INTERRUPTEUR : DIGEST_ANIMATEUR=0 coupe tout (rien n'est lu ni ecrit).
//
// Le texte entre dans l'historique de SA conversation avec l'agent (une question posee dessous s'y
// rapporte). Les logs ne portent que des comptes et des codes : jamais un nom, un texte, un montant
// ni un identifiant Telegram.

import { prisma } from '@/lib/db'
import { ajouterAHistoriqueAgent, tgCockpit } from '@/lib/agent-cockpit-telegram'
import { executeurServeur } from '@/lib/agent-espace-serveur'
import { referenceFil } from '@/lib/alerte-equipe-telegram-pur'
import { politesseSeule } from '@/lib/liveclub/phrase-attente-pur'
import { attentesHorsEquipe } from '@/lib/liveclub/resume-pur'
import { messageErreur, relationAbsente } from '@/lib/liveclub/pur'
import {
  composerDigestAnimateur, controlerDigest, entreesHistoriqueDigest, jourAvant, jourDeParis, lireMonMois, moisDuPoint,
  type Controle, type FilAttente, type MonMois,
} from './digest-animateur-pur'

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

/** DIGEST_ANIMATEUR=0 coupe le point du matin des animateurs. Absent ou autre valeur : il tourne. */
export function digestAnimateurActif(): boolean {
  return process.env.DIGEST_ANIMATEUR?.trim() !== '0'
}

export type CompteAgent = { user_id: string; telegram_id: number }
export type ComptesAgent = { animateurs: CompteAgent[]; equipe: number[] }

/**
 * Les comptes d'Agent AOK : ceux du niveau animateur (destinataires) et tous les comptes (l'equipe,
 * exclue des fils du support comme dans le resume du matin). Une seule lecture. Jette si la base ne
 * repond pas.
 */
export async function lireComptesAgent(): Promise<ComptesAgent> {
  const lignes = await prisma.$queryRaw<{ user_id: string; telegram_id: bigint; animateur: boolean }[]>`
    select c.user_id::text as user_id, c.telegram_id, (n.user_id is not null and a.user_id is null) as animateur
    from public.cockpit_telegram_comptes c
    left join public.cockpit_niveaux n on n.user_id = c.user_id and n.niveau = 'animateur'
    left join public.cockpit_allowlist a on a.user_id = c.user_id
    order by c.cree_le`
  const animateurs: CompteAgent[] = []
  const equipe: number[] = []
  for (const l of lignes) {
    const tid = Number(l.telegram_id)
    if (!Number.isSafeInteger(tid) || tid <= 0) continue
    equipe.push(tid)
    if (l.animateur && UUID.test(l.user_id)) animateurs.push({ user_id: l.user_id, telegram_id: tid })
  }
  return { animateurs, equipe }
}

/**
 * Les fils du support qui attendent un humain, lus EN SON NOM (la vue cockpit_support_threads et
 * cockpit_telegram_membres, avec ses droits) : meme regle que le resume du matin (escalade posee,
 * equipe exclue, fil ou le membre n'a dit depuis la reponse qu'un merci exclu).
 */
async function lireFilsEnAttente(userId: string, equipe: readonly number[]): Promise<FilAttente[]> {
  const claims = JSON.stringify({ sub: userId, role: 'authenticated' })
  const { fils, noms } = await prisma.$transaction(async (tx) => {
    await tx.$executeRawUnsafe(`select set_config('request.jwt.claims', $1, true)`, claims)
    await tx.$executeRawUnsafe(`set local role authenticated`)
    await tx.$executeRawUnsafe(`set local statement_timeout = '20s'`)
    const fils = await tx.$queryRaw<{ id: string; app: string | null; telegram_id: string | null; messages: unknown }[]>`
      select t.id::text as id, t.app, t.telegram_id::text as telegram_id, t.messages
      from public.cockpit_support_threads t
      where t.escalated_at is not null
      order by t.escalated_at
      limit 50`
    const ids = [...new Set(fils.map(f => f.telegram_id).filter((x): x is string => typeof x === 'string' && /^\d+$/.test(x)))]
    const noms = ids.length === 0 ? [] : await tx.$queryRaw<{ telegram_id: string; nom_affiche: string | null; pseudo: string | null }[]>`
      select m.telegram_id::text as telegram_id, m.nom_affiche, m.pseudo
      from public.cockpit_telegram_membres m
      where m.telegram_id::text = any(${ids}::text[])`
    return { fils, noms }
  }, { timeout: 25_000 })
  const nomPar = new Map(noms.map(n => [n.telegram_id, n.nom_affiche?.trim() || (n.pseudo ? `@${n.pseudo}` : null)]))
  const enAttente = attentesHorsEquipe(
    fils.map(f => ({ ...f, telegram_id: f.telegram_id && /^\d+$/.test(f.telegram_id) ? Number(f.telegram_id) : null })),
    equipe,
  ).filter(f => !politesseSeule(f.messages))
  const sortie: FilAttente[] = []
  for (const f of enAttente) {
    const ref = referenceFil(f.id)
    if (!ref) continue
    const nom = f.telegram_id !== null ? nomPar.get(String(f.telegram_id)) ?? null : null
    sortie.push({ ref, nom: nom ?? (f.app && f.app !== 'telegram' ? 'Un membre du site' : null) })
  }
  return sortie
}

export type Preparation = { jour: string; texte: string | null; controle: Controle | null; lectures: string[] }

/**
 * Le point du matin d'un compte, compose et controle, SANS rien ecrire ni envoyer (l'essai a blanc
 * l'appelle tel quel). `lectures` : les codes des lectures qui ont manque (le point part sans elles).
 */
export async function preparerDigestAnimateur(userId: string, equipe: readonly number[], maintenant: Date = new Date()): Promise<Preparation> {
  const jour = jourDeParis(maintenant)
  const veille = jourAvant(jour)
  const lectures: string[] = []

  let monMois: MonMois | null = null
  try {
    const r = await executeurServeur(userId)('espace_mon_mois', { p_mois: moisDuPoint(veille) })
    if (r.erreur) lectures.push('mon_mois_refuse')
    else monMois = lireMonMois(r.data)
  } catch (err) {
    lectures.push('mon_mois')
    console.warn(`[digest-animateur] mon_mois illisible : ${messageErreur(err).slice(0, 120)}`)
  }

  let fils: FilAttente[] = []
  try {
    fils = await lireFilsEnAttente(userId, equipe)
  } catch (err) {
    lectures.push('support')
    console.warn(`[digest-animateur] support illisible : ${messageErreur(err).slice(0, 120)}`)
  }

  const { texte, montants } = composerDigestAnimateur({ jour, veille, monMois, fils })
  return { jour, texte, controle: texte ? controlerDigest(texte, montants) : null, lectures }
}

export type EtatDigest = 'coupe' | 'sans_destinataire' | 'fait' | 'table_absente' | 'panne'
export type BilanDigest = { etat: EtatDigest; comptes: number; envoyes: number; rien: number; deja: number; refuses: number; echecs: number }

const bilan = (etat: EtatDigest, extra: Partial<BilanDigest> = {}): BilanDigest =>
  ({ etat, comptes: 0, envoyes: 0, rien: 0, deja: 0, refuses: 0, echecs: 0, ...extra })

/** Reserve la ligne du jour d'un compte. false = deja la. Jette (table absente comprise). */
async function reserver(jour: string, userId: string): Promise<boolean> {
  const n = await prisma.$executeRaw`
    insert into public.cockpit_digest_animateur_envois (jour, user_id, statut)
    values (${jour}::date, ${userId}::uuid, 'en_cours')
    on conflict (jour, user_id) do nothing`
  return n > 0
}

async function clore(jour: string, userId: string, statut: 'envoye' | 'echec', messages: number): Promise<void> {
  try {
    await prisma.$executeRaw`
      update public.cockpit_digest_animateur_envois
      set statut = ${statut}, messages = ${messages}, maj_le = now()
      where jour = ${jour}::date and user_id = ${userId}::uuid`
  } catch (err) {
    console.warn(`[digest-animateur] ligne du jour non close : ${messageErreur(err).slice(0, 120)}`)
  }
}

/**
 * Le point du matin de chaque compte du niveau animateur. Ne jette jamais : une panne rend
 * l'etat 'panne' et ne touche ni au passage ni au resume de l'equipe.
 */
export async function digestAnimateurs(o: { maintenant?: Date } = {}): Promise<BilanDigest> {
  if (!digestAnimateurActif()) return bilan('coupe')
  try {
    const comptes = await lireComptesAgent()
    if (comptes.animateurs.length === 0) return bilan('sans_destinataire')
    const b = bilan('fait', { comptes: comptes.animateurs.length })
    for (const c of comptes.animateurs) {
      const p = await preparerDigestAnimateur(c.user_id, comptes.equipe, o.maintenant)
      if (!p.texte) { b.rien++; continue }
      if (!p.controle?.ok) {
        b.refuses++
        console.warn(`[digest-animateur] texte refuse par le garde-fou (${p.controle && !p.controle.ok ? p.controle.raison : '?'}), rien n'est parti`)
        continue
      }
      // La ligne du jour, AVANT l'envoi : un rejeu du cron ne renvoie rien.
      let reserve: boolean
      try {
        reserve = await reserver(p.jour, c.user_id)
      } catch (err) {
        if (relationAbsente(err)) {
          console.warn('[digest-animateur] table cockpit_digest_animateur_envois absente : aucun envoi')
          return { ...b, etat: 'table_absente' }
        }
        throw err
      }
      if (!reserve) { b.deja++; continue }
      const ok = await tgCockpit('sendMessage', { chat_id: c.telegram_id, text: p.texte, link_preview_options: { is_disabled: true } })
      await clore(p.jour, c.user_id, ok ? 'envoye' : 'echec', ok ? 1 : 0)
      if (!ok) { b.echecs++; continue }
      b.envoyes++
      try {
        await ajouterAHistoriqueAgent(c.telegram_id, c.telegram_id, entreesHistoriqueDigest(p.texte, p.jour))
      } catch (err) {
        console.warn(`[digest-animateur] historique de l'agent non complete : ${messageErreur(err).slice(0, 120)}`)
      }
    }
    console.log(`[digest-animateur] ${b.envoyes}/${b.comptes} envoye(s), ${b.rien} sans rien a dire, ${b.deja} deja fait(s), ${b.refuses} refuse(s), ${b.echecs} echec(s)`)
    return b
  } catch (err) {
    console.warn(`[digest-animateur] point du matin impossible : ${messageErreur(err).slice(0, 160)}`)
    return bilan('panne')
  }
}
