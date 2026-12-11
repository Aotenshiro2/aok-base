// LE CODE PERSONNEL DE LA SEANCE OFFERTE : LES REQUETES (offre Noel 2026).
// Brief D:\7_Agents\briefs\2026-12-08-noel-code-seance-offerte.md, migration
// sites/Aoknowledgecom/supabase/migrations/20261211120000_coaching_codes_offerts.sql.
//
// Toutes les ecritures de coaching_codes_offerts passent par ici, avec le role
// postgres du journal (RLS fermee, aucune ecriture navigateur). Aucun import de
// valeur (seulement des types) : le script de rattrapage
// (scripts/rattrapage-codes-noel.mjs) charge ce fichier tel quel sous Node.
//
// Le droit d'un code : une ligne de coaching_droits (source 'offert', 60 min,
// reference = le code, coach brice tant qu'Adrien n'a pas de Cal), posee dans la
// MEME requete que le code. Pas de colonne de lien : le droit se retrouve par
// (source 'offert', reference = code), unique par index.

import type { ClientSql } from './base'
import type { CodeAReserver, CodeDuMembre } from './codes-noel-pur'
import type { Coach } from './pur'

/**
 * Un code par achat, une seule fois (index unique sur reference) : $1 = code
 * neuf, $2 = email ou null (repli : l'email du compte $3), $3 = user_id ou null,
 * $4 = offre, $5 = source (paypal | stripe | rattrapage), $6 = reference de
 * l'achat, $7 = coach du droit. Rend { code, cree } : cree = false si l'achat
 * avait deja son code (le code rendu est alors l'ancien).
 */
export const SQL_EMETTRE_CODE = `
with deja as (
  select code from public.coaching_codes_offerts where reference = $6::text
),
mail as (
  select coalesce($2::text, (select lower(btrim(u.email)) from auth.users u where u.id = $3::uuid)) as email
),
ins as (
  insert into public.coaching_codes_offerts (code, email, user_id, offre, source, reference)
  select $1::text, mail.email, $3::uuid, $4::text, $5::text, $6::text from mail
   where not exists (select 1 from deja) and mail.email is not null
  on conflict (reference) do nothing
  returning code, email, user_id
),
droit as (
  insert into public.coaching_droits (email, user_id, coach, minutes, source, reference, pose_par, note)
  select ins.email, ins.user_id, $7::text, 60, 'offert', ins.code, 'noel-2026', 'Séance offerte de Noël (achat de la partie 2)'
    from ins
  on conflict (source, reference) where reference is not null do nothing
  returning id
)
select code, true as cree from ins
union all
select code, false as cree from deja
`

export type IssueEmission = { code: string; cree: boolean } | null

/** Pose le code d'un achat (et son droit). null : pas d'email connu, rien n'est pose. */
export async function emettreCodeNoel(
  c: ClientSql,
  d: { code: () => string; email: string | null; userId: string | null; offre: string; source: 'paypal' | 'stripe' | 'rattrapage'; reference: string; coach: Coach },
): Promise<IssueEmission> {
  let derniere: unknown = null
  // Un code deja pris (1 chance sur 10^12) : un autre, trois essais.
  for (let i = 0; i < 3; i++) {
    try {
      const r = await c.$queryRawUnsafe<{ code: string; cree: boolean }[]>(
        SQL_EMETTRE_CODE, d.code(), d.email, d.userId, d.offre, d.source, d.reference, d.coach)
      return r[0] ? { code: r[0].code, cree: r[0].cree } : null
    } catch (err) {
      derniere = err
      if (!/coaching_codes_offerts_code_key|coaching_droits_reference_idx/.test(String(err))) throw err
    }
  }
  throw derniere
}

/** $1 = code. Le code a reserver, verrouille pour la transaction du webhook. */
const SQL_CODE_A_RESERVER = `
select k.id::text as id, k.code, k.reservation_uid, k.retire_le,
       (select d.id::text from public.coaching_droits d where d.source = 'offert' and d.reference = k.code) as droit_id
  from public.coaching_codes_offerts k
 where k.code = $1::text
 for update of k
`

export async function lireCodeAReserver(c: ClientSql, code: string): Promise<CodeAReserver | null> {
  const r = await c.$queryRawUnsafe<CodeAReserver[]>(SQL_CODE_A_RESERVER, code)
  return r[0] ?? null
}

/**
 * Le code est pris par le rendez-vous $2 (uid Cal) : utilise_le garde sa date
 * si c'est le meme rendez-vous (evenement rejoue). Le droit du code passe au
 * coach du type d'evenement ($3) et la seance s'y lie (elle prend d'abord sur lui).
 */
export async function marquerCodeUtilise(
  c: ClientSql, ligne: CodeAReserver, uid: string, seanceId: string, coach: Coach,
): Promise<void> {
  await c.$executeRawUnsafe(
    `update public.coaching_codes_offerts
        set utilise_le = case when reservation_uid = $2::text and utilise_le is not null then utilise_le else now() end,
            reservation_uid = $2::text
      where id = $1::uuid`, ligne.id, uid)
  if (!ligne.droit_id) return
  await c.$executeRawUnsafe(
    `update public.coaching_droits set coach = $2::text, maj_le = now() where id = $1::uuid and coach <> $2::text`, ligne.droit_id, coach)
  await c.$executeRawUnsafe(
    `update public.coaching_seances set droit_id = $2::uuid where id = $1::uuid and droit_id is distinct from $2::uuid`, seanceId, ligne.droit_id)
}

/** Une annulation du rendez-vous $1 libere son code (le membre peut reserver de nouveau). Rend le nombre de codes liberes. */
export async function libererCode(c: ClientSql, uid: string): Promise<number> {
  return c.$executeRawUnsafe(
    `update public.coaching_codes_offerts set utilise_le = null, reservation_uid = null
      where reservation_uid = $1::text and retire_le is null`, uid)
}

/** $1 = compte du jeton. Ses codes non retires (son uuid ou l'un de ses emails verifies), le plus ancien d'abord. */
const SQL_CODES_DU_COMPTE = `
select k.code, k.utilise_le, coalesce(d.coach, 'brice') as coach
  from public.coaching_codes_offerts k
  left join public.coaching_droits d on d.source = 'offert' and d.reference = k.code
 where k.retire_le is null
   and (k.user_id = $1::uuid or k.email = any(public.aok_emails_verifies($1::uuid)))
 order by k.cree_le, k.code
`

export async function codesDuCompte(c: ClientSql, userId: string): Promise<CodeDuMembre[]> {
  return c.$queryRawUnsafe<CodeDuMembre[]>(SQL_CODES_DU_COMPTE, userId)
}

/**
 * Les achats de la partie 2 faits dans la fenetre (14/12 00:00 au 24/12 23:59,
 * heure de Paris, par academie_acces.debut) qui n'ont pas encore de code. $1 =
 * slug de l'offre. La reference rendue est celle des chemins d'achat
 * (« paypal:<commande> », « stripe:<cs_...> ») : jamais deux codes pour un achat.
 */
export const SQL_ACHATS_SANS_CODE = `
select a.id::text as acces_id, a.user_id::text as user_id, a.email, a.source, a.source || ':' || a.reference as reference,
       a.debut, a.note
  from public.academie_acces a
  join public.academie_offres o on o.id = a.offre_id
 where o.slug = $1::text
   and a.source in ('paypal', 'stripe') and a.reference is not null and a.retire_le is null
   and a.debut >= timestamptz '2026-12-14 00:00:00 Europe/Paris'
   and a.debut <  timestamptz '2026-12-25 00:00:00 Europe/Paris'
   and not exists (select 1 from public.coaching_codes_offerts k where k.reference = a.source || ':' || a.reference)
 order by a.debut
`

/**
 * Annule une reservation chez Cal (API v2) quand son code n'est pas valable.
 * null : pas de cle CAL_API_KEY (l'equipe annule a la main) ; true : annulee ;
 * false : l'appel a echoue. Ne jette jamais.
 */
export async function annulerReservationCal(uid: string): Promise<boolean | null> {
  const cle = process.env.CAL_API_KEY?.trim()
  if (!cle) return null
  try {
    const r = await fetch(`https://api.cal.com/v2/bookings/${encodeURIComponent(uid)}/cancel`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${cle}`, 'cal-api-version': '2024-08-13', 'Content-Type': 'application/json' },
      body: JSON.stringify({ cancellationReason: 'Code de séance offerte invalide ou déjà utilisé.' }),
      signal: AbortSignal.timeout(8000),
    })
    return r.ok
  } catch {
    return false
  }
}
