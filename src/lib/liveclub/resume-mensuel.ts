// (30/11/2026, Brice) Le RESUME DU MOIS : « au 1er du mois, on a ce qu'il
// s'est passe le mois precedent ». Regles et texte dans resume-mensuel-pur.ts.
//
// QUAND : le 1er de chaque mois (jour de Paris), lance par le cron du passage
// du matin (/api/cron/liveclub, 7 h UTC), AVANT le passage : il ne prend que
// quelques secondes et ne depend pas du budget du passage. Aucun cron de plus.
//
// A QUI : les memes destinataires que le resume du matin
// (cockpit_telegram_comptes, diffusion 'equipe'), par Agent AOK, en un message
// a part (le resume du jour part ensuite, inchange). Le resume du matin ne
// filtre pas l'argent selon le destinataire : celui-ci non plus.
//
// UNE FOIS PAR MOIS : table cockpit_resumes_mensuels (migration
// 20261130200000), une ligne par mois resume (cle primaire), reservee AVANT
// l'envoi. Un cron rejoue ou lance a la main ne renvoie rien. Table absente =
// aucun envoi (jamais deux plutot qu'un de trop).
//
// INTERRUPTEURS : LIVECLUB_DIGEST=0 (coupe aussi le resume du matin) ou
// RESUME_MENSUEL=0 (celui-ci seul).
//
// SOURCES (lecture seule, chaque bloc a part : illisible = « non mesuré »)
// - Membres : cockpit_telegram_membres (registre du groupe : entre_le,
//   sorti_le, present), hors comptes de l'equipe (cockpit_telegram_comptes).
// - Argent : cockpit_paiements (comme la tete du resume du matin, memes
//   allers-retours PayPal retires), cockpit_offres pour le nom.
// - Portes d'entree : cockpit_liveclub_filleuls (code de parrainage, commission
//   due au parrain), cockpit_liveclub_acces motif 'broker', cockpit_commissions
//   nature 'depot' (dues hors 'perdue', et perdues).
// - Academie : academie_progression (terminee_le, suivie depuis novembre 2026 :
//   avant, « non mesuré »), academie_acces (debut) en personnes, vendus
//   (paiement_id) a part des acces rouverts ou repris sans vente du mois.
// - Audience : cockpit_kpis audience_cumul (abonnements cumules tous reseaux,
//   releve hebdomadaire) : dernier releve du mois contre celui du mois d'avant.
//   Instagram (saisi a la main dans le CSV) remplace par cockpit_social_jour,
//   TikTok ajoute depuis cockpit_releves_audience.
// - Comptes AOK : auth.users (comptes a la fin du mois, crees dans le mois, connectes sur
//   30 jours mesures seulement juste apres la fin du mois).
// - Support : "SupportThread" (createdAt). Fils passes a l'equipe ou sans
//   reponse : non mesures (escalatedAt n'est pas rempli en base).
//
// Jamais de nom ni d'email : des comptes et des montants seulement.

import { prisma } from '@/lib/db'
import { ajouterAHistoriqueAgent, tgCockpit } from '@/lib/agent-cockpit-telegram'
import { messageErreur, relationAbsente } from './pur'
import { decouperResume } from './resume-pur'
import { ventesSansAllerRetour } from './resume-entete-pur'
import {
  CHIFFRES_VIDES, INSTAGRAM_SAISIE_CSV, SUIVI_LECONS_DEPUIS, composerResumeMensuel, entreesHistoriqueMensuel, estPremierDuMoisParis, moisAResumer,
  type BornesMois, type ChiffresMois, type Montant,
} from './resume-mensuel-pur'

export type EtatResumeMensuel =
  | 'coupe' | 'pas_le_1er' | 'deja_fait' | 'table_absente' | 'envoye' | 'echec' | 'sans_destinataire' | 'panne' | 'apercu'

export type BilanResumeMensuel = {
  etat: EtatResumeMensuel; mois: string | null; destinataires: number; livres: number; messages: number
  erreurs: string[]
  /** Le texte compose, en apercu seulement. */
  texte?: string | null
}

/** LIVECLUB_DIGEST=0 ou RESUME_MENSUEL=0 coupent le resume du mois. */
export function resumeMensuelActif(): boolean {
  return process.env.LIVECLUB_DIGEST?.trim() !== '0' && process.env.RESUME_MENSUEL?.trim() !== '0'
}

const centimes = (n: number | string | null | undefined) => Math.round(Number(n ?? 0) * 100)

/** Une lecture de bloc : panne ou table absente = null (« non mesuré »), et un code dans les erreurs. */
async function bloc<T>(code: string, erreurs: string[], f: () => Promise<T>): Promise<T | null> {
  try {
    return await f()
  } catch (err) {
    if (!relationAbsente(err)) console.warn(`[liveclub/resume-mensuel] ${code} illisible : ${messageErreur(err).slice(0, 160)}`)
    erreurs.push(code)
    return null
  }
}

type LigneMontant = { devise: string | null; montant: number | null }
const versMontants = (l: readonly LigneMontant[]): Montant[] =>
  l.map(x => ({ centimes: centimes(x.montant), devise: (x.devise || 'EUR').toUpperCase() }))

/** Les chiffres d'un mois. Bornes en jours de Paris : [debut 00 h, fin 00 h[. */
export async function lireChiffresMois(b: BornesMois, erreurs: string[]): Promise<ChiffresMois> {
  const { debut, fin } = b
  const [membres, argent, portes, academie, audience, comptes, support] = await Promise.all([
    bloc(`membres_${b.mois}`, erreurs, async () => {
      const r = await prisma.$queryRaw<{ entres: number; sortis: number; fin: number }[]>`
        with d as (select (${debut}::date::timestamp at time zone 'Europe/Paris') as d, (${fin}::date::timestamp at time zone 'Europe/Paris') as f),
        t as (select m.* from public.cockpit_telegram_membres m
              where not exists (select 1 from public.cockpit_telegram_comptes c where c.telegram_id = m.telegram_id))
        select
          (select count(*)::int from t, d where t.entre_le >= d.d and t.entre_le < d.f) as entres,
          (select count(*)::int from t, d where t.sorti_le >= d.d and t.sorti_le < d.f) as sortis,
          (select count(*)::int from t, d where (t.entre_le is null or t.entre_le < d.f)
             and (t.sorti_le is null or t.sorti_le >= d.f) and (t.present or t.sorti_le is not null)) as fin`
      return r[0] ?? null
    }),
    bloc(`argent_${b.mois}`, erreurs, async () => {
      const lues = await prisma.$queryRaw<{ source: string | null; offre: string | null; montant: number; devise: string; jour: string }[]>`
        select p.source, o.nom as offre, p.montant::float8 as montant, upper(coalesce(p.devise, 'EUR')) as devise,
          coalesce((p.horodatage at time zone 'Europe/Paris')::date, p.date_paiement)::text as jour
        from public.cockpit_paiements p
        left join public.cockpit_offres o on o.offre_id = p.offre_id
        where p.montant <> 0 and p.date_paiement between (${debut}::date - 1) and ${fin}::date`
      const ventes = ventesSansAllerRetour(lues.map(v => ({ ...v, centimes: centimes(v.montant) })))
        .filter(v => v.jour >= debut && v.jour < fin)
        .map(v => ({ offre: v.offre?.trim() || 'Sans offre reconnue', centimes: v.centimes, devise: v.devise }))
      const rembourses = await prisma.$queryRaw<LigneMontant[]>`
        select upper(coalesce(devise, 'EUR')) as devise, coalesce(nullif(montant_rembourse, 0), montant)::float8 as montant
        from public.cockpit_paiements
        where rembourse_le >= (${debut}::date::timestamp at time zone 'Europe/Paris')
          and rembourse_le < (${fin}::date::timestamp at time zone 'Europe/Paris')`
      const paypal = await prisma.$queryRaw<{ jour: string | null }[]>`
        select max(date_paiement)::text as jour from public.cockpit_paiements where source = 'paypal'`
      return { ventes, rembourses: versMontants(rembourses), paypalJusquau: paypal[0]?.jour ?? null }
    }),
    bloc(`portes_${b.mois}`, erreurs, async () => {
      const filleuls = await prisma.$queryRaw<LigneMontant[]>`
        select devise, commission::float8 as montant from public.cockpit_liveclub_filleuls
        where annulee_le is null
          and paye_le >= (${debut}::date::timestamp at time zone 'Europe/Paris')
          and paye_le < (${fin}::date::timestamp at time zone 'Europe/Paris')`
      const broker = await prisma.$queryRaw<{ n: number }[]>`
        select count(*)::int as n from public.cockpit_liveclub_acces
        where motif = 'broker'
          and pose_le >= (${debut}::date::timestamp at time zone 'Europe/Paris')
          and pose_le < (${fin}::date::timestamp at time zone 'Europe/Paris')`
      const commissions = await prisma.$queryRaw<(LigneMontant & { statut: string })[]>`
        select statut, devise, commission_attendue::float8 as montant from public.cockpit_commissions
        where nature = 'depot' and le >= ${debut}::date and le < ${fin}::date`
      const perdues = commissions.filter(c => c.statut === 'perdue')
      return {
        parrainages: filleuls.length,
        commissionsParrains: versMontants(filleuls),
        accesBroker: Number(broker[0]?.n ?? 0),
        commissionsBroker: versMontants(commissions.filter(c => c.statut !== 'perdue')),
        depotsPerdus: perdues.length,
        montantPerdu: versMontants(perdues),
      }
    }),
    bloc(`academie_${b.mois}`, erreurs, async () => {
      // Acces comptes en personnes (user_id, sinon email) : un eleve repris de Skool a une ligne par cours.
      // Vendu = rattache a un paiement ; le reste (reprise Skool, promo d'ete 2025 rouverte le 29/11/2026)
      // n'est pas une vente du mois.
      const r = await prisma.$queryRaw<{ lecons: number; eleves: number; vendus: number; rouverts: number }[]>`
        with d as (select (${debut}::date::timestamp at time zone 'Europe/Paris') as d, (${fin}::date::timestamp at time zone 'Europe/Paris') as f),
        a as (select coalesce(x.user_id::text, lower(x.email)) as qui, x.paiement_id from public.academie_acces x, d
              where x.retire_le is null and x.debut >= d.d and x.debut < d.f)
        select
          (select count(*)::int from public.academie_progression p, d where p.terminee_le >= d.d and p.terminee_le < d.f) as lecons,
          (select count(distinct p.user_id)::int from public.academie_progression p, d where p.terminee_le >= d.d and p.terminee_le < d.f) as eleves,
          (select count(distinct qui)::int from a where paiement_id is not null) as vendus,
          (select count(distinct qui)::int from a where paiement_id is null
             and qui not in (select qui from a where paiement_id is not null and qui is not null)) as rouverts`
      const l = r[0]
      if (!l) return null
      const suivi = b.mois >= SUIVI_LECONS_DEPUIS
      return {
        leconsTerminees: suivi ? l.lecons : null,
        eleves: suivi ? l.eleves : null,
        vendus: l.vendus,
        rouverts: l.rouverts,
      }
    }),
    bloc(`audience_${b.mois}`, erreurs, async () => {
      // Deux regles de calcul de audience_cumul. Depuis le 30/11/2026 (kpi audience_regle = 'base'),
      // cockpit_data.py lit Instagram en base et compte TikTok : le cumul est pris tel quel, c'est le
      // chiffre de la carte du Cockpit. Avant, le cumul portait un Instagram saisi a la main le
      // 10/07/2026 et pas TikTok : on remplace Instagram par le releve en base (cockpit_social_jour)
      // et on ajoute TikTok (cockpit_releves_audience), pris au plus 7 jours avant la date.
      const r = await prisma.$queryRaw<{
        releve: string | null; total: number | null; avant_date: string | null; avant: number | null
        ig: number | null; ig_avant: number | null; tt: number | null; tt_avant: number | null
        sk_lu: number | null; sk_ns2: number | null; sk_lu_avant: number | null; sk_ns2_avant: number | null
        regle: string | null; regle_avant: string | null; tt_lu: number | null; tt_lu_avant: number | null
      }[]>`
        with c as (select snapshot_date, value_num::float8 as v from public.cockpit_kpis where key = 'audience_cumul'),
        maintenant as (select snapshot_date, v from c where snapshot_date < ${fin}::date order by snapshot_date desc limit 1),
        avant as (select snapshot_date, v from c where snapshot_date < ${debut}::date order by snapshot_date desc limit 1)
        select
          (select snapshot_date::text from maintenant) as releve,
          (select v from maintenant) as total,
          (select snapshot_date::text from avant) as avant_date,
          (select v from avant) as avant,
          (select j.abonnes::float8 from public.cockpit_social_jour j, maintenant m where j.plateforme = 'instagram' and j.abonnes is not null
             and j.jour <= m.snapshot_date and j.jour > m.snapshot_date - 7 order by j.jour desc limit 1) as ig,
          (select j.abonnes::float8 from public.cockpit_social_jour j, avant m where j.plateforme = 'instagram' and j.abonnes is not null
             and j.jour <= m.snapshot_date and j.jour > m.snapshot_date - 7 order by j.jour desc limit 1) as ig_avant,
          (select t.abonnes::float8 from public.cockpit_releves_audience t, maintenant m where t.plateforme = 'tiktok'
             and t.releve_date <= m.snapshot_date and t.releve_date > m.snapshot_date - 7 order by t.releve_date desc limit 1) as tt,
          (select t.abonnes::float8 from public.cockpit_releves_audience t, avant m where t.plateforme = 'tiktok'
             and t.releve_date <= m.snapshot_date and t.releve_date > m.snapshot_date - 7 order by t.releve_date desc limit 1) as tt_avant,
          (select k.value_num::float8 from public.cockpit_kpis k, maintenant m where k.key = 'audience_skool' and k.snapshot_date = m.snapshot_date) as sk_lu,
          (select k.value_num::float8 from public.cockpit_kpis k, maintenant m where k.key = 'ns2_skool_cumul' and k.snapshot_date = m.snapshot_date) as sk_ns2,
          (select k.value_num::float8 from public.cockpit_kpis k, avant m where k.key = 'audience_skool' and k.snapshot_date = m.snapshot_date) as sk_lu_avant,
          (select k.value_num::float8 from public.cockpit_kpis k, avant m where k.key = 'ns2_skool_cumul' and k.snapshot_date = m.snapshot_date) as sk_ns2_avant,
          (select k.value_text from public.cockpit_kpis k, maintenant m where k.key = 'audience_regle' and k.snapshot_date = m.snapshot_date) as regle,
          (select k.value_text from public.cockpit_kpis k, avant m where k.key = 'audience_regle' and k.snapshot_date = m.snapshot_date) as regle_avant,
          (select k.value_num::float8 from public.cockpit_kpis k, maintenant m where k.key = 'audience_tiktok' and k.snapshot_date = m.snapshot_date) as tt_lu,
          (select k.value_num::float8 from public.cockpit_kpis k, avant m where k.key = 'audience_tiktok' and k.snapshot_date = m.snapshot_date) as tt_lu_avant`
      const l = r[0]
      // Pas de releve dans le mois : non mesure.
      if (!l?.releve || l.total === null || l.releve < debut) return null
      // Skool hors du total (Brice, 30/11/2026). Un releve qui porte audience_skool est deja hors
      // Skool (cockpit_data.py depuis le 30/11) ; avant, le cumul l'incluait : on retire
      // ns2_skool_cumul du meme jour. Sans l'un ni l'autre, le total n'est pas mesure.
      const horsSkool = (cumul: number | null, lu: number | null, ns2: number | null) =>
        cumul === null ? null : lu !== null ? { cumul, skool: lu } : ns2 !== null ? { cumul: cumul - ns2, skool: ns2 } : null
      const hs = horsSkool(l.total, l.sk_lu, l.sk_ns2)
      const hsAvant = horsSkool(l.avant, l.sk_lu_avant, l.sk_ns2_avant)
      if (!hs) return null
      // Cumul hors TikTok, Instagram lu en base, quelle que soit la regle du releve.
      // La constante ne sert qu'aux releves d'avant le 30/11/2026 (regle absente).
      const sansTikTok = (cumul: number, base: boolean, ttLu: number | null, ig: number | null) =>
        base ? cumul - (ttLu ?? 0) : cumul - INSTAGRAM_SAISIE_CSV + (ig ?? INSTAGRAM_SAISIE_CSV)
      const base = l.regle === 'base'
      const baseAvant = l.regle_avant === 'base'
      const tt = base ? l.tt_lu : l.tt
      const ttAvant = baseAvant ? l.tt_lu_avant : l.tt_avant
      const tiktok = tt !== null
      const total = base ? hs.cumul : sansTikTok(hs.cumul, false, null, l.ig) + (tt ?? 0)
      // Ecart sur les memes comptes aux deux bouts : sans Instagram en base au depart, non mesure ;
      // TikTok seulement s'il etait deja releve au depart.
      const ecart = hsAvant === null || (!base && l.ig === null) || (!baseAvant && l.ig_avant === null)
        ? null
        : sansTikTok(hs.cumul, base, l.tt_lu, l.ig) - sansTikTok(hsAvant.cumul, baseAvant, l.tt_lu_avant, l.ig_avant)
          + (tiktok && ttAvant !== null ? tt! - ttAvant : 0)
      return {
        total: Math.round(total), ecart: ecart === null ? null : Math.round(ecart), releve: l.releve,
        tiktok, tiktokHorsEcart: tiktok && ttAvant === null && ecart !== null, skool: Math.round(hs.skool),
      }
    }),
    bloc(`comptes_${b.mois}`, erreurs, async () => {
      // Comptes AOK : auth.users. La base ne garde que la DERNIERE connexion : « connectes sur
      // 30 jours » ne se mesure que dans les 2 jours qui suivent la fin du mois, sinon null.
      const r = await prisma.$queryRaw<{ fin: number; crees: number; connectes: number | null }[]>`
        with d as (select (${debut}::date::timestamp at time zone 'Europe/Paris') as d, (${fin}::date::timestamp at time zone 'Europe/Paris') as f),
        u as (select created_at, last_sign_in_at from auth.users where deleted_at is null)
        select
          (select count(*)::int from u, d where u.created_at < d.f) as fin,
          (select count(*)::int from u, d where u.created_at >= d.d and u.created_at < d.f) as crees,
          (select case when now() >= d.f and now() - d.f < interval '2 days'
             then (select count(*)::int from u where u.last_sign_in_at > now() - interval '30 days') end from d) as connectes`
      const l = r[0]
      if (!l) return null
      return { fin: Number(l.fin), crees: Number(l.crees), connectes30j: l.connectes === null ? null : Number(l.connectes) }
    }),
    bloc(`support_${b.mois}`, erreurs, async () => {
      const r = await prisma.$queryRaw<{ n: number }[]>`
        select count(*)::int as n from public."SupportThread"
        where ("createdAt" at time zone 'UTC') >= (${debut}::date::timestamp at time zone 'Europe/Paris')
          and ("createdAt" at time zone 'UTC') < (${fin}::date::timestamp at time zone 'Europe/Paris')`
      return { fils: Number(r[0]?.n ?? 0) }
    }),
  ])
  return { ...CHIFFRES_VIDES, membres, argent, portes, academie, audience, comptes, support }
}

const bilan = (etat: EtatResumeMensuel, extra: Partial<BilanResumeMensuel> = {}): BilanResumeMensuel =>
  ({ etat, mois: null, destinataires: 0, livres: 0, messages: 0, erreurs: [], ...extra })

/**
 * Le resume du mois qui vient de finir. Ne part que le 1er (jour de Paris), une fois par mois.
 * `apercu` : compose le texte avec les vraies donnees, sans rien ecrire ni envoyer (n'importe quel jour).
 */
export async function resumeMensuel(o: { maintenant?: Date; apercu?: boolean } = {}): Promise<BilanResumeMensuel> {
  const apercu = o.apercu === true
  const maintenant = o.maintenant ?? new Date()
  if (!apercu && !resumeMensuelActif()) return bilan('coupe')
  if (!apercu && !estPremierDuMoisParis(maintenant.toISOString())) return bilan('pas_le_1er')
  const bornes = moisAResumer(maintenant.toISOString())
  const mois = bornes.courant.mois
  const erreurs: string[] = []

  try {
    if (!apercu) {
      try {
        const deja = await prisma.$queryRaw<{ n: number }[]>`
          select 1 as n from public.cockpit_resumes_mensuels where mois = ${bornes.courant.debut}::date limit 1`
        if (deja.length > 0) return bilan('deja_fait', { mois })
      } catch (err) {
        if (!relationAbsente(err)) throw err
        console.warn('[liveclub/resume-mensuel] table cockpit_resumes_mensuels absente (migration 20261130200000) : aucun envoi')
        return bilan('table_absente', { mois })
      }
    }

    const [courant, precedent] = await Promise.all([
      lireChiffresMois(bornes.courant, erreurs),
      lireChiffresMois(bornes.precedent, erreurs),
    ])
    const texte = composerResumeMensuel({ courant, precedent, bornes })
    const messages = decouperResume(texte)
    if (apercu) return bilan('apercu', { mois, texte, messages: messages.length, erreurs })

    // La ligne du mois, AVANT l'envoi : un rejeu ne renverra rien.
    const n = await prisma.$executeRaw`
      insert into public.cockpit_resumes_mensuels (mois, statut) values (${bornes.courant.debut}::date, 'en_cours')
      on conflict (mois) do nothing`
    if (n === 0) return bilan('deja_fait', { mois })

    const destinataires = await prisma.$queryRaw<{ telegram_id: bigint }[]>`
      select telegram_id from public.cockpit_telegram_comptes where diffusion = 'equipe' and user_id in (select a.user_id from public.cockpit_allowlist a) order by cree_le`
    let livres = 0
    for (const d of destinataires) {
      const chat = Number(d.telegram_id)
      if (!Number.isSafeInteger(chat) || chat <= 0) continue
      let tout = true
      for (const m of messages) {
        const ok = await tgCockpit('sendMessage', { chat_id: chat, text: m, link_preview_options: { is_disabled: true } })
        if (!ok) { tout = false; break }
      }
      if (!tout) continue
      livres++
      try {
        await ajouterAHistoriqueAgent(chat, chat, entreesHistoriqueMensuel(texte, mois))
      } catch (err) {
        console.warn(`[liveclub/resume-mensuel] historique de l'agent non complete : ${messageErreur(err).slice(0, 160)}`)
      }
    }

    const etat: EtatResumeMensuel = destinataires.length === 0 ? 'sans_destinataire' : livres > 0 ? 'envoye' : 'echec'
    try {
      await prisma.$executeRaw`
        update public.cockpit_resumes_mensuels
        set statut = ${etat === 'envoye' ? 'envoye' : 'echec'}, destinataires = ${destinataires.length}, livres = ${livres},
            messages = ${messages.length}, erreurs = ${erreurs.slice(0, 20)}::text[], maj_le = now()
        where mois = ${bornes.courant.debut}::date`
    } catch (err) {
      console.warn(`[liveclub/resume-mensuel] ligne du mois non close : ${messageErreur(err).slice(0, 160)}`)
    }
    console.log(`[liveclub/resume-mensuel] ${etat} (${mois}) : ${messages.length} message(s), ${livres}/${destinataires.length} destinataire(s)`
      + `${erreurs.length ? `, lectures manquantes : ${erreurs.join(',')}` : ''}`)
    return bilan(etat, { mois, destinataires: destinataires.length, livres, messages: messages.length, erreurs })
  } catch (err) {
    console.warn(`[liveclub/resume-mensuel] resume impossible : ${messageErreur(err).slice(0, 200)}`)
    return bilan('panne', { mois, erreurs })
  }
}
