// Les faits d'un eleve pour l'agent AOK ouvert aux eleves (04/12/2026). Les
// regles sont PURES (droits-pur.ts) ; ici, seulement les lectures.
//
// L'eleve qui ecrit sur Telegram n'a pas forcement de compte du site. On part
// de ses emails CONNUS (fiche du cockpit, rattachements, verifies : jamais un
// email qu'il tape dans la conversation), que l'appelant fournit :
// - s'il a un compte du site sous l'un d'eux : checkMentoratAccess, LA regle
//   des apps (equipe, ETM, acces manuel, Live Club, Skool, formation, Max, Duo,
//   Carnet Premium), sans la recopier ;
// - sinon : les memes lectures par email seulement (ETM, acces manuel, etat du
//   cockpit), Carnet Premium exclu (il se lit par le compte chez Stripe) ;
// - dans les deux cas : le Live Club en direct (liveClubDuCompte, ne jette
//   jamais) et les acces actifs de l'academie par email (modules achetes).
// L'usage : le compteur du jour du bot (cockpit_liveclub_conversations) et le
// cout du mois civil (AiUsage, utilisateur liveclub:u<telegram_id>), heure de
// Paris.
//
// Ne logue jamais un email ni un nom. Une base illisible fait jeter : la route
// garde alors son comportement d'aujourd'hui (jamais un faux « non »).
//
// PAS ENCORE BRANCHE dans bot-membre.ts : le branchement attend le choix des
// plafonds par Brice et la relecture des limites par l'Avocat.

import { prisma } from '@/lib/db'
import { checkMentoratAccess, type MentoratReason } from '@/lib/entitlements'
import { liveClubDuCompte } from '@/lib/liveclub/compte'
import { droitsAgent, type AccesOffre, type DroitsAgent, type FaitsEleve, type RaisonPalier, type UsageEleve } from './droits-pur'

const normaliser = (emails: readonly string[]) =>
  [...new Set(emails.map(e => e.toLowerCase().trim()).filter(e => e.includes('@')))].slice(0, 12)

type LigneAcces = { slug: string; titre_offre: string; titre_module: string | null; ouvre_tout: boolean; module_id: string | null }

/** Les acces actifs de l'academie par email (titre du module quand l'offre en porte un). */
async function accesParEmails(emails: string[]): Promise<AccesOffre[]> {
  if (emails.length === 0) return []
  const lignes = await prisma.$queryRawUnsafe<LigneAcces[]>(`
    select o.slug, o.titre as titre_offre, m.titre as titre_module, o.ouvre_tout, c.module_id::text as module_id
      from public.academie_acces a
      join public.academie_offres o on o.id = a.offre_id
      left join public.academie_offre_contenus c on c.offre_id = o.id
      left join public.academie_modules m on m.id = c.module_id
     where a.retire_le is null and a.debut <= now() and (a.fin is null or a.fin > now())
       and lower(a.email) = any($1::text[])`, emails)
  return lignes.map(l => ({ slug: l.slug, titre: l.titre_module ?? l.titre_offre, ouvreTout: l.ouvre_tout, moduleId: l.module_id }))
}

/** La raison payante par email seulement (pas de compte du site). */
async function raisonSansCompte(emails: string[]): Promise<RaisonPalier | null> {
  if (emails.length === 0) return null
  const [l] = await prisma.$queryRawUnsafe<{ etm: boolean; manuel: boolean; abonnement: boolean | null; tier: string | null }[]>(`
    select exists (select 1 from cockpit_statut_etm s join cockpit_membre_emails me on me.membre_id = s.membre_id
                    where s.retire_le is null and lower(me.email) = any($1::text[])) as etm,
           exists (select 1 from "MentoratGrant" g where g."revokedAt" is null and lower(g.email) = any($1::text[])) as manuel,
           (select bool_or(e.abonnement_en_cours) from cockpit_membre_emails me join cockpit_membres_etat e on e.membre_id = me.membre_id
             where lower(me.email) = any($1::text[])) as abonnement,
           (select max(e.tier_skool) filter (where e.tier_skool in ('vip', 'premium')) from cockpit_membre_emails me
              join cockpit_membres_etat e on e.membre_id = me.membre_id where lower(me.email) = any($1::text[])) as tier`, emails)
  if (!l) return null
  if (l.etm) return 'etm'
  if (l.manuel) return 'manuel'
  if (l.abonnement) return 'liveclub'
  if (l.tier === 'vip') return 'skool-vip'
  if (l.tier === 'premium') return 'skool-premium'
  return null
}

/** Le premier compte du site sous l'un des emails, ou null. */
async function compteDuSite(emails: string[]): Promise<string | null> {
  if (emails.length === 0) return null
  const [l] = await prisma.$queryRawUnsafe<{ id: string }[]>(
    `select id::text from auth.users where lower(email) = any($1::text[]) order by created_at limit 1`, emails)
  return l?.id ?? null
}

export async function lireFaitsEleve(emailsConnus: readonly string[]): Promise<FaitsEleve> {
  const emails = normaliser(emailsConnus)
  const userId = await compteDuSite(emails)
  const [raison, lc, acces] = await Promise.all([
    userId ? checkMentoratAccess(userId).then(a => (a.entitled ? a.reason : null) as MentoratReason | null) : raisonSansCompte(emails),
    liveClubDuCompte(emails),
    accesParEmails(emails),
  ])
  return { raison, liveClub: lc.statut, acces }
}

export async function lireUsageEleve(telegramId: number): Promise<UsageEleve> {
  const [l] = await prisma.$queryRaw<{ messages_jour: number | null; cout_mois: bigint | null }[]>`
    select (select c.nb_messages_jour from public.cockpit_liveclub_conversations c
             where c.telegram_id = ${telegramId} and c.jour = (now() at time zone 'Europe/Paris')::date) as messages_jour,
           (select sum(u."costMicros") from "AiUsage" u
             where u."userId" = ${`liveclub:u${telegramId}`}
               and u."createdAt" >= (date_trunc('month', now() at time zone 'Europe/Paris') at time zone 'Europe/Paris')) as cout_mois`
  return { messagesJour: Number(l?.messages_jour ?? 0), coutMoisMicros: Number(l?.cout_mois ?? 0) }
}

/** Les droits de l'agent pour cet eleve, a l'instant. Jette si la base est illisible. */
export async function droitsAgentEleve(telegramId: number, emailsConnus: readonly string[]): Promise<DroitsAgent> {
  const [faits, usage] = await Promise.all([lireFaitsEleve(emailsConnus), lireUsageEleve(telegramId)])
  return droitsAgent(faits, usage)
}
