// (28/11/2026, Brice) Les LECTURES de la tete du resume du matin : Argent, Du
// ce mois, Audience (regles et texte dans resume-entete-pur.ts). Chaque bloc
// est lu a part : une table absente ou illisible fait sauter CE bloc (un code
// dans les erreurs du resume), jamais le resume.
//
// SOURCES
// - Argent : cockpit_paiements (Stripe melanie chaque jour, Stripe
//   aoknowledge, PayPal une fois par semaine : une vente PayPal arrive dans le
//   cumul du mois a sa synchro, pas forcement dans « hier »), cockpit_offres
//   pour le nom, cockpit_litiges.
// - Du ce mois : les lives de la vue cockpit_lives_detectes au tarif de la
//   repartition (repartition/serveur.ts, livesDuMoisParIntervenant) et les
//   commissions de parrainage (parrainage.ts, lireEtatDeclaration). Aucun
//   second calcul ici.
// - Audience : cockpit_social_jour (Instagram, Facebook), cockpit_kpis
//   (yt_abonnes_total, une fois par semaine), et deux releves faits ici
//   chaque matin, gardes dans cockpit_releves_audience (cle primaire
//   releve_date, plateforme, compte) : le total des abonnes actifs Kit
//   (newsletter) et le followerCount de la page publique TikTok. Un releve
//   rate : rien n'est enregistre, le canal est omis.
//
// L'apercu (resumeDuMatin({ apercu: true })) lit les releves Kit et TikTok
// mais ne les enregistre jamais : enregistrerReleves n'est appele que sur le
// chemin d'envoi.
//
// Jamais de nom ni d'email dans un log : des comptes et des codes seulement.

import { prisma } from '@/lib/db'
import { cleKit } from '@/lib/kit'
import { lireEtatDeclaration } from './parrainage'
import { messageErreur, relationAbsente } from './pur'
import {
  abonnesTikTokDe, composerEntete, joursCouverts, libelleFenetre, totalKitDe, ventesSansAllerRetour,
  type ArgentResume, type CanalAudience, type DuResume, type LitigeResume, type RemboursementResume, type VenteResume,
} from './resume-entete-pur'

/** Le compte TikTok d'AOK (celui des commentaires suivis, cockpit_handles_sociaux). */
export const COMPTE_TIKTOK = 'bricedlb'
/** Le compte Kit de la newsletter (un seul compte, la cle CONVERTKIT_API_KEY). */
export const COMPTE_KIT = 'aoknowledge'
const DELAI_RELEVE_MS = 6000
const UA_NAVIGATEUR = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36'

export type ReleveAudience = { plateforme: 'kit' | 'tiktok'; compte: string; abonnes: number; source: string }

const centimes = (euros: number | null | undefined) => Math.round(Number(euros ?? 0) * 100)

/** Une lecture de bloc : panne ou table absente = null, et un code dans les erreurs du resume. */
async function bloc<T>(code: string, erreurs: string[], f: () => Promise<T>): Promise<T | null> {
  try {
    return await f()
  } catch (err) {
    if (!relationAbsente(err)) console.warn(`[liveclub/resume] ${code} illisible : ${messageErreur(err).slice(0, 160)}`)
    erreurs.push(code)
    return null
  }
}

// ---------------------------------------------------------------------------
// Argent
// ---------------------------------------------------------------------------

async function lireArgent(depuis: Date, jusqua: Date, jours: string[], fenetre: string): Promise<ArgentResume> {
  const dernier = jours[jours.length - 1]
  const debutMois = `${dernier.slice(0, 7)}-01`
  const plancher = jours[0] < debutMois ? jours[0] : debutMois
  const lues = await prisma.$queryRaw<{
    source: string | null; offre_id: string | null; offre: string | null; libelle_source: string | null; payeur_nom: string | null
    montant: number; devise: string; jour: string
  }[]>`
    select p.source, p.offre_id, o.nom as offre, p.libelle_source, p.payeur_nom, p.montant::float8 as montant,
      coalesce(p.devise, 'EUR') as devise,
      coalesce((p.horodatage at time zone 'Europe/Paris')::date, p.date_paiement)::text as jour
    from public.cockpit_paiements p
    left join public.cockpit_offres o on o.offre_id = p.offre_id
    where p.montant <> 0 and p.date_paiement between (${plancher}::date - 1) and (${dernier}::date + 1)`
  // Les ventes : les montants positifs, sans les allers-retours du meme jour (conversions PayPal).
  const ventes = ventesSansAllerRetour(lues.map(v => ({ ...v, centimes: centimes(v.montant) })))
  const couverts = new Set(jours)
  const versVente = (v: (typeof ventes)[number]): VenteResume => ({
    offreId: v.offre_id, offre: v.offre ?? v.libelle_source, payeur: v.payeur_nom, centimes: v.centimes, devise: v.devise,
  })
  const remboursements = await prisma.$queryRaw<{ offre: string | null; libelle_source: string | null; payeur_nom: string | null; montant: number; devise: string }[]>`
    select o.nom as offre, p.libelle_source, p.payeur_nom,
      coalesce(nullif(p.montant_rembourse, 0), p.montant)::float8 as montant, coalesce(p.devise, 'EUR') as devise
    from public.cockpit_paiements p
    left join public.cockpit_offres o on o.offre_id = p.offre_id
    where p.rembourse_le > ${depuis} and p.rembourse_le <= ${jusqua}
    order by p.rembourse_le`
  const litiges = await prisma.$queryRaw<{
    statut: string; montant: number; devise: string | null; ouvert_le: Date; clos_le: Date | null
    offre: string | null; libelle_source: string | null; payeur_nom: string | null
  }[]>`
    select l.statut, l.montant::float8 as montant, l.devise, l.ouvert_le, l.clos_le,
      o.nom as offre, p.libelle_source, p.payeur_nom
    from public.cockpit_litiges l
    left join public.cockpit_paiements p on p.paiement_id = l.paiement_id
    left join public.cockpit_offres o on o.offre_id = p.offre_id
    where (l.ouvert_le > ${depuis} and l.ouvert_le <= ${jusqua}) or (l.clos_le > ${depuis} and l.clos_le <= ${jusqua})
    order by l.ouvert_le`
  const lignesLitiges: LitigeResume[] = []
  for (const l of litiges) {
    const base = { statut: l.statut ?? '', offre: l.offre ?? l.libelle_source, payeur: l.payeur_nom, centimes: centimes(l.montant), devise: l.devise ?? 'EUR' }
    if (l.ouvert_le > depuis && l.ouvert_le <= jusqua) lignesLitiges.push({ genre: 'ouvert', ...base })
    if (l.clos_le && l.clos_le > depuis && l.clos_le <= jusqua) lignesLitiges.push({ genre: 'clos', ...base })
  }
  return {
    ventes: ventes.filter(v => couverts.has(v.jour)).map(versVente),
    mois: ventes.filter(v => v.jour >= debutMois && v.jour <= dernier).map(v => ({ centimes: v.centimes, devise: v.devise })),
    remboursements: remboursements.map((r): RemboursementResume => ({
      offre: r.offre ?? r.libelle_source, payeur: r.payeur_nom, centimes: centimes(r.montant), devise: r.devise,
    })),
    litiges: lignesLitiges,
    fenetre,
  }
}

// ---------------------------------------------------------------------------
// Du ce mois
// ---------------------------------------------------------------------------

async function lireDus(depuis: Date, jours: string[], erreurs: string[]): Promise<DuResume[]> {
  const dernier = jours[jours.length - 1]
  const mois = dernier.slice(0, 7)
  const couverts = new Set(jours)
  const dus: DuResume[] = []
  // Les intervenants : leurs lives du mois jusqu'au dernier jour couvert, au tarif du mois.
  const lives = await bloc('dus_lives', erreurs, async () => {
    const { livesDuMoisParIntervenant } = await import('@/lib/repartition/serveur')
    return livesDuMoisParIntervenant(mois)
  })
  for (const l of lives ?? []) {
    const faits = l.jours.filter(j => j <= dernier)
    if (faits.length === 0) continue
    if (l.prixUnitaire === null) {
      console.warn('[liveclub/resume] dus_lives : un intervenant sans tarif unique ce mois, omis')
      continue
    }
    dus.push({
      nom: l.intervenant, genre: 'lives', nombre: faits.length, centimes: faits.length * l.prixUnitaire,
      ajout: faits.filter(j => couverts.has(j)).length * l.prixUnitaire,
    })
  }
  // Les parrains : les commissions du mois, et celles d'avant la fenetre pour l'ajout.
  const maintenant = await lireEtatDeclaration(mois)
  const avant = maintenant ? await lireEtatDeclaration(mois, prisma, { payeJusquau: depuis }) : null
  if (!maintenant) erreurs.push('dus_parrains')
  const parParrain = (e: typeof maintenant) => {
    const m = new Map<string, { n: number; c: number }>()
    for (const f of e?.dus ?? []) {
      const nom = f.parrain.trim()
      const x = m.get(nom) ?? { n: 0, c: 0 }
      m.set(nom, { n: x.n + 1, c: x.c + f.commission })
    }
    return m
  }
  const avantPar = parParrain(avant)
  for (const [nom, x] of parParrain(maintenant)) {
    dus.push({ nom, genre: 'parrain', nombre: x.n, centimes: x.c, ajout: avant ? x.c - (avantPar.get(nom)?.c ?? 0) : 0 })
  }
  return dus
}

// ---------------------------------------------------------------------------
// Audience
// ---------------------------------------------------------------------------

/** Le total des abonnes actifs Kit (un appel, include_total_count), ou null. */
export async function releveKit(f: typeof fetch = fetch): Promise<number | null> {
  const cle = cleKit()
  if (!cle) return null
  try {
    const r = await f('https://api.kit.com/v4/subscribers?status=active&include_total_count=true&per_page=1', {
      headers: { Accept: 'application/json', 'X-Kit-Api-Key': cle },
      signal: AbortSignal.timeout(DELAI_RELEVE_MS), cache: 'no-store',
    })
    if (!r.ok) { console.warn(`[liveclub/resume] releve Kit : HTTP ${r.status}`); return null }
    return totalKitDe(await r.json().catch(() => null))
  } catch (err) {
    console.warn(`[liveclub/resume] releve Kit impossible : ${messageErreur(err).slice(0, 120)}`)
    return null
  }
}

/** Le nombre d'abonnes de la page publique TikTok, ou null (bloque, delai, format change). */
export async function releveTikTok(compte = COMPTE_TIKTOK, f: typeof fetch = fetch): Promise<number | null> {
  try {
    const r = await f(`https://www.tiktok.com/@${encodeURIComponent(compte)}`, {
      headers: { 'User-Agent': UA_NAVIGATEUR, Accept: 'text/html', 'Accept-Language': 'fr-FR,fr;q=0.9' },
      signal: AbortSignal.timeout(DELAI_RELEVE_MS), cache: 'no-store', redirect: 'follow',
    })
    if (!r.ok) { console.warn(`[liveclub/resume] releve TikTok : HTTP ${r.status}`); return null }
    const n = abonnesTikTokDe(await r.text())
    if (n === null) console.warn('[liveclub/resume] releve TikTok : nombre absent de la page')
    return n
  } catch (err) {
    console.warn(`[liveclub/resume] releve TikTok impossible : ${messageErreur(err).slice(0, 120)}`)
    return null
  }
}

/** Le dernier releve garde avant ce jour (cockpit_releves_audience), ou null. */
async function relevePrecedent(plateforme: string, compte: string, jour: string): Promise<number | null> {
  const l = await prisma.$queryRaw<{ abonnes: number }[]>`
    select abonnes from public.cockpit_releves_audience
    where plateforme = ${plateforme} and compte = ${compte} and releve_date < ${jour}::date
    order by releve_date desc limit 1`
  return l[0] ? Number(l[0].abonnes) : null
}

async function lireAudience(jours: string[], jour: string, erreurs: string[], releves: ReleveAudience[]): Promise<CanalAudience[]> {
  const canaux: CanalAudience[] = []
  const premier = jours[0]
  const social = await bloc('audience_social', erreurs, () => prisma.$queryRaw<{ plateforme: string; jour: string; abonnes: number; rn: number }[]>`
    select plateforme, jour::text as jour, abonnes::float8 as abonnes, rn::int as rn from (
      select plateforme, jour, abonnes, row_number() over (partition by plateforme order by jour desc) as rn
      from public.cockpit_social_jour where abonnes > 0 and jour >= current_date - 14
    ) x where rn <= 2`)
  for (const [plateforme, nom] of [['instagram', 'Instagram'], ['facebook', 'Facebook']] as const) {
    const l = (social ?? []).filter(s => s.plateforme === plateforme).sort((a, b) => a.rn - b.rn)
    if (!l[0]) continue
    canaux.push({ nom, abonnes: Number(l[0].abonnes), precedent: l[1] ? Number(l[1].abonnes) : null, ancien: l[0].jour < premier })
  }
  const yt = await bloc('audience_youtube', erreurs, () => prisma.$queryRaw<{ jour: string; v: number }[]>`
    select snapshot_date::text as jour, value_num::float8 as v from public.cockpit_kpis
    where key = 'yt_abonnes_total' and value_num > 0 order by snapshot_date desc limit 2`)
  if (yt?.[0]) {
    const ecartJours = yt[1] ? (Date.parse(yt[0].jour) - Date.parse(yt[1].jour)) / 86_400_000 : 0
    canaux.push({
      nom: 'YouTube', abonnes: Number(yt[0].v), precedent: yt[1] ? Number(yt[1].v) : null,
      surLaSemaine: ecartJours >= 6, ancien: yt[0].jour < premier,
    })
  }
  // Les releves du matin : lus en parallele, gardes par l'appelant (jamais en apercu).
  const [kit, tiktok] = await Promise.all([releveKit(), releveTikTok()])
  for (const [plateforme, compte, nom, n] of [['kit', COMPTE_KIT, 'Newsletter', kit], ['tiktok', COMPTE_TIKTOK, 'TikTok', tiktok]] as const) {
    if (n === null) continue
    releves.push({ plateforme, compte, abonnes: n, source: 'resume_du_matin' })
    const precedent = await bloc(`audience_${plateforme}`, erreurs, () => relevePrecedent(plateforme, compte, jour))
    canaux.push({ nom, abonnes: n, precedent })
  }
  return canaux
}

/** Garde les releves du jour (un par plateforme et compte, le dernier l'emporte). Ne jette pas. */
export async function enregistrerReleves(releves: readonly ReleveAudience[], jour: string): Promise<number> {
  let n = 0
  for (const r of releves) {
    try {
      await prisma.$executeRaw`
        insert into public.cockpit_releves_audience (releve_date, plateforme, compte, abonnes, source, recu_le)
        values (${jour}::date, ${r.plateforme}, ${r.compte}, ${r.abonnes}, ${r.source}, now())
        on conflict (releve_date, plateforme, compte) do update
          set abonnes = excluded.abonnes, source = excluded.source, recu_le = excluded.recu_le`
      n++
    } catch (err) {
      console.warn(`[liveclub/resume] releve ${r.plateforme} non garde : ${messageErreur(err).slice(0, 120)}`)
    }
  }
  return n
}

// ---------------------------------------------------------------------------
// La tete
// ---------------------------------------------------------------------------

/**
 * Les blocs de tete du resume (Argent, Du ce mois, Audience), le mouvement
 * qu'ils portent, et les releves du matin a garder. Ne jette pas.
 */
export async function lireEntete(o: { depuis: Date; jusqua: Date; jour: string; erreurs: string[] }): Promise<{
  blocs: string[]; mouvement: boolean; releves: ReleveAudience[]
}> {
  const releves: ReleveAudience[] = []
  try {
    const jours = joursCouverts(o.depuis.toISOString(), o.jusqua.toISOString())
    const fenetre = libelleFenetre(jours)
    const argent = await bloc('argent', o.erreurs, () => lireArgent(o.depuis, o.jusqua, jours, fenetre))
    const dus = await bloc('dus', o.erreurs, () => lireDus(o.depuis, jours, o.erreurs))
    const audience = await bloc('audience', o.erreurs, () => lireAudience(jours, o.jour, o.erreurs, releves))
    return { ...composerEntete({ argent, dus, audience, fenetre }), releves }
  } catch (err) {
    console.warn(`[liveclub/resume] tete du resume impossible : ${messageErreur(err).slice(0, 160)}`)
    o.erreurs.push('entete')
    return { blocs: [], mouvement: false, releves }
  }
}
