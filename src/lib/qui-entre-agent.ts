import { prisma } from '@/lib/db'

// (30/11) « Qui a fait entrer qui » pour Agent AOK : deux LECTURES sans carte, sur les vues
// de la migration 20261130130000_cockpit_qui_entre.sql (cockpit_membre_porte,
// cockpit_entrees, cockpit_portes_entree), le meme calcul que l'ecran Codes du Cockpit.
//  - code_du_membre : « quel code a utilise X ? »
//  - entrees_par_code : « qui est entre avec le code Y ? » (ou par le partenaire Y)
// Les montants ne sortent qu'avec l'acces aux fonds (comme fiche_personne).
// (30/11 au soir) « amene par » retire : un depot RaiseFx passe toujours par le lien de
// Melanie. Ce qui compte, c'est QUI EST dans les depots : la personne (prenom, pseudo, fiche
// AOK), la date, vivant ou perdu, les lots, le Live Club ; sans identite, « a identifier ».

const MAX_PERSONNES = 5
const MIGRATION = '20261130130000_cockpit_qui_entre.sql'

interface LignePersonne {
  personne_id: string
  membre_id: string | null
  prenom: string | null
  nom: string | null
  telegram: string | null
  porte_type: string
  codes_parrain: string | null
  codes_promo: string | null
  partenaires: string | null
}

interface LigneEntree {
  entree_id: string
  porte_type: string
  porte: string | null
  porte_nom: string | null
  nature: string | null
  prenom: string | null
  telegram: string | null
  telegram_id: string | null
  le: string | null
  montant: number | null
  montant_perdu: number | null
  devise: string | null
  statut: string
  perdue: boolean
  commission_due: number | null
  commission_versee: number | null
  commission_perdue: number | null
  devise_commission: string | null
  dans_liveclub: boolean
  sorti_le: string | null
  membre_id: string | null
  nom_membre: string | null
  lots_faits_le: string | null
  commission_id: string | null
  code_sans_filleul: boolean
}

interface LignePorte {
  porte_type: string
  porte: string
  porteur: string
  depuis: string | null
  actif: boolean
  membres: number
  perdues: number
  encore_dedans: number
  derniere_entree: string | null
  dernier_prenom: string | null
  a_identifier: number
  paye: Record<string, number>
  commission_due: Record<string, number>
  commission_versee: Record<string, number>
  commission_perdue: Record<string, number>
}

function vueAbsente(err: unknown): boolean {
  const t = err instanceof Error ? err.message : String(err)
  return /cockpit_(entrees|membre_porte|portes_entree)/.test(t) && /does not exist|n'existe pas|42P01/.test(t)
}

const jour = (d: string | null) => (d ? d.slice(0, 10).split('-').reverse().join('/') : '?')

function enDevise(v: number | null, devise: string | null): string {
  if (v === null || v === undefined) return ''
  return `${Number(v).toLocaleString('fr-FR', { maximumFractionDigits: 2 })} ${(devise ?? 'EUR').toUpperCase() === 'USD' ? 'USD' : 'EUR'}`
}

const parDevise = (m: Record<string, number> | null) => {
  const l = Object.entries(m ?? {}).filter(([, v]) => Number(v) !== 0)
  return l.length ? l.map(([d, v]) => enDevise(Number(v), d)).join(' + ') : '0'
}

function libellePorte(p: LignePersonne): string {
  if (p.porte_type === 'parrain') return `code de parrain ${p.codes_parrain}`
  if (p.porte_type === 'partenaire') return `dépôt broker ${p.partenaires ?? ''}`.trim()
  if (p.porte_type === 'code') return `code promo ${p.codes_promo} (pas un code de parrain)`
  if (p.porte_type === 'aucun') return 'aucun code (abonné sans code)'
  return 'aucun paiement ni dépôt connu'
}

function ligneEntree(e: LigneEntree, fonds: boolean, avecPorte: boolean): string {
  const porte = e.porte_type === 'parrain' ? `code ${e.porte} (parrain ${e.porte_nom ?? '?'})`
    : e.porte_type === 'partenaire' ? `${e.nature === 'affiliation' ? 'affiliation' : 'dépôt broker'} ${e.porte_nom ?? e.porte}`
      : e.porte_type === 'code' ? `code promo ${e.porte}` : 'sans code'
  const depot = e.porte_type === 'partenaire' && e.nature === 'depot'
  const personne = depotAIdentifier(e) ? 'À IDENTIFIER (ni prénom, ni Telegram, ni fiche AOK)'
    : (e.nom_membre ?? e.prenom ?? 'sans prénom') + (e.telegram ? ` (@${e.telegram.replace(/^@/, '')})` : e.telegram_id ? ` (u${e.telegram_id})` : '')
  const morceaux = [
    avecPorte ? porte : personne,
    `le ${jour(e.le)}`,
    e.perdue
      ? `PERDU (hors totaux)${depot && e.dans_liveclub ? ', mais encore dans le Live Club' : ''}`
      : e.dans_liveclub ? 'encore dans le Live Club' : `sorti${e.sorti_le ? ` le ${jour(e.sorti_le)}` : ''}`,
    `statut ${e.statut}`,
  ]
  if (fonds) {
    const m = e.perdue ? e.montant_perdu : e.montant
    if (m) morceaux.push(`${e.porte_type === 'partenaire' ? 'déposé' : 'payé'} ${enDevise(m, e.devise)}`)
    if (e.commission_due) morceaux.push(`commission due ${enDevise(e.commission_due, e.devise_commission)}`)
    if (e.commission_versee) morceaux.push(`commission versée ${enDevise(e.commission_versee, e.porte_type === 'partenaire' ? 'EUR' : e.devise_commission)}`)
    if (e.commission_perdue) morceaux.push(`commission perdue ${enDevise(e.commission_perdue, e.devise_commission)}`)
  }
  if (depot) {
    morceaux.push(e.membre_id ? 'compte AOK rattaché' : 'sans compte AOK')
    if (!e.perdue) morceaux.push(e.lots_faits_le ? `lots faits le ${jour(e.lots_faits_le)}` : 'lots pas encore notés faits')
    if (e.commission_id) morceaux.push(`commission_id ${e.commission_id}`)
  }
  if (e.code_sans_filleul) morceaux.push('code lu sur l\'abonnement mais pas de filleul enregistré')
  return `- ${morceaux.join(', ')}`
}

/** Un depot sans prenom, sans compte Telegram et sans fiche AOK : « a identifier », jamais devine. */
export function depotAIdentifier(e: Pick<LigneEntree, 'porte_type' | 'nature' | 'prenom' | 'telegram' | 'telegram_id' | 'membre_id'>): boolean {
  return e.porte_type === 'partenaire' && e.nature === 'depot'
    && !e.prenom?.trim() && !e.telegram && !e.telegram_id && !e.membre_id
}

const COLONNES_ENTREE = `entree_id, porte_type, porte, porte_nom, nature, prenom, telegram, telegram_id::text as telegram_id,
  le::text as le, montant::float8 as montant, montant_perdu::float8 as montant_perdu, devise, statut, perdue,
  commission_due::float8 as commission_due, commission_versee::float8 as commission_versee,
  commission_perdue::float8 as commission_perdue, devise_commission, dans_liveclub, sorti_le::text as sorti_le,
  membre_id::text as membre_id, nom_membre,
  (select c.lots_faits_le::text from public.cockpit_commissions c where c.commission_id = cockpit_entrees.commission_id) as lots_faits_le,
  commission_id::text as commission_id, code_sans_filleul`

/** « Quel code a utilise X ? » : la porte d'entree d'une personne et le detail de ses entrees. */
export async function codeDuMembrePourAgent(input: unknown, o: { fonds: boolean }): Promise<string> {
  const brut = typeof (input as { qui?: unknown } | null)?.qui === 'string' ? String((input as { qui: string }).qui) : ''
  const q = brut.replace(/\s+/g, ' ').trim().replace(/^@/, '').slice(0, 80)
  if (q.length < 2) return 'qui : un prénom, un nom, un @pseudo, un email, un numéro Telegram (u123...) ou membre:<uuid>.'
  try {
    const membre = /^membre:([0-9a-f-]{36})$/i.exec(q)?.[1] ?? null
    const tg = /^u?(\d{5,15})$/.exec(q)?.[1] ?? null
    const motif = `%${q.replace(/[%_\\]/g, ' ')}%`
    const personnes = await prisma.$queryRawUnsafe<LignePersonne[]>(
      `select personne_id, membre_id::text as membre_id, prenom, nom, telegram, porte_type, codes_parrain, codes_promo, partenaires
       from public.cockpit_membre_porte p
       where ($1::uuid is not null and p.membre_id = $1::uuid)
          or ($1::uuid is null and $2::text is null and (p.prenom ilike $3 or p.nom ilike $3 or p.telegram ilike $3 or p.emails ilike $3
              or (p.prenom || ' ' || coalesce(p.nom, '')) ilike $3))
          or p.membre_id in (
               select r.membre_id from public.cockpit_liveclub_rattachements r
               join public.cockpit_telegram_noms n on n.telegram_id = r.telegram_id
               where r.retire_le is null and ($1::uuid is null)
                 and (($2::text is not null and r.telegram_id::text = $2::text)
                      or ($2::text is null and (n.nom_affiche ilike $3 or n.pseudo ilike $3))))
          or p.personne_id in (
               select 'com:' || e.commission_id from public.cockpit_entrees e
               left join public.cockpit_telegram_noms n on n.telegram_id = e.telegram_id
               where e.membre_id is null and $1::uuid is null
                 and (($2::text is not null and e.telegram_id::text = $2::text)
                      or ($2::text is null and (e.prenom ilike $3 or n.nom_affiche ilike $3 or n.pseudo ilike $3))))
       order by p.entrees desc, p.prenom
       limit ${MAX_PERSONNES + 1}`,
      membre, tg, motif,
    )
    if (personnes.length === 0) {
      return `Personne ne correspond à « ${q} » dans les membres ni dans les dépôts broker. Essaie fiche_personne pour retrouver le compte, puis rappelle code_du_membre avec membre:<uuid>.`
    }
    const lignes: string[] = []
    if (personnes.length > MAX_PERSONNES) lignes.push(`Plus de ${MAX_PERSONNES} personnes correspondent : les ${MAX_PERSONNES} premières. Demande laquelle si ce n'est pas clair.`)
    for (const p of personnes.slice(0, MAX_PERSONNES)) {
      const nom = [p.prenom, p.nom].filter(Boolean).join(' ') || (p.telegram ? `@${p.telegram}` : 'sans nom')
      lignes.push(`${nom}${p.telegram ? ` (@${p.telegram.replace(/^@/, '')})` : ''} : ${libellePorte(p)}.`)
      const entrees = p.membre_id
        ? await prisma.$queryRawUnsafe<LigneEntree[]>(`select ${COLONNES_ENTREE} from public.cockpit_entrees where membre_id = $1::uuid order by le desc nulls last`, p.membre_id)
        : await prisma.$queryRawUnsafe<LigneEntree[]>(`select ${COLONNES_ENTREE} from public.cockpit_entrees where commission_id = $1::uuid`, p.personne_id.replace(/^com:/, ''))
      for (const e of entrees.slice(0, 8)) lignes.push(`  ${ligneEntree(e, o.fonds, true)}`)
    }
    if (!o.fonds) lignes.push('(Montants et commissions non montrés : ce compte n\'a pas accès aux fonds.)')
    return lignes.join('\n')
  } catch (err) {
    if (vueAbsente(err)) return `Les vues « qui entre » ne sont pas encore en base (migration ${MIGRATION} à appliquer). Dis-le simplement, ou passe par requete_sql sur cockpit_abonnements.remise_code.`
    throw err
  }
}

/** « Qui est entre avec le code Y ? » : une porte (code de parrain ou partenaire) et ses membres. */
export async function entreesParCodePourAgent(input: unknown, o: { fonds: boolean }): Promise<string> {
  const brut = typeof (input as { code?: unknown } | null)?.code === 'string' ? String((input as { code: string }).code) : ''
  const code = brut.replace(/\s+/g, ' ').trim().slice(0, 60)
  if (code.length < 2) return 'code : le code (BARBU17...), le prénom du parrain, ou le partenaire (RaiseFx).'
  try {
    const motif = `%${code.replace(/[%_\\]/g, ' ')}%`
    const portes = await prisma.$queryRawUnsafe<LignePorte[]>(
      `select porte_type, porte, porteur, depuis::text as depuis, actif, membres::int as membres, perdues::int as perdues,
              encore_dedans::int as encore_dedans, derniere_entree::text as derniere_entree, dernier_prenom,
              (select count(*)::int from public.cockpit_entrees e
                where e.porte_type = 'partenaire' and e.porte = cockpit_portes_entree.porte and e.nature = 'depot'
                  and nullif(btrim(e.prenom), '') is null and e.telegram is null and e.telegram_id is null and e.membre_id is null
                  and cockpit_portes_entree.porte_type = 'partenaire') as a_identifier,
              paye, commission_due, commission_versee, commission_perdue
       from public.cockpit_portes_entree
       where upper(porte) = upper($1) or porteur ilike $2
       order by (upper(porte) = upper($1)) desc, membres desc
       limit 3`,
      code, motif,
    )
    if (portes.length === 0) {
      // Un code promo sans parrain (MELMOM...) n'est pas une porte : on le lit sur les abonnements.
      const promo = await prisma.$queryRawUnsafe<LigneEntree[]>(
        `select ${COLONNES_ENTREE} from public.cockpit_entrees where porte_type = 'code' and upper(porte) = upper($1) order by le desc nulls last`,
        code,
      )
      if (promo.length === 0) return `Aucun code de parrain, partenaire ni code promo « ${code} » en base.`
      const dedans = promo.filter((e) => e.dans_liveclub).length
      return [`${code.toUpperCase()} est un code promo, pas un code de parrain : ${promo.length} abonnement(s), dont ${dedans} encore dans le Live Club.`,
        ...promo.slice(0, 30).map((e) => ligneEntree(e, o.fonds, false)),
        ...(promo.length > 30 ? [`... et ${promo.length - 30} de plus.`] : [])].join('\n')
    }
    const lignes: string[] = []
    for (const p of portes) {
      const titre = p.porte_type === 'parrain' ? `Code ${p.porte} (parrain ${p.porteur})` : `Partenaire ${p.porteur}`
      lignes.push(`${titre}, ouvert le ${jour(p.depuis)}${p.actif ? '' : ' (inactif)'} : ${p.membres} membre(s) entré(s), ${p.encore_dedans} encore dans le Live Club`
        + `${p.perdues ? `, ${p.perdues} perdu(s) hors totaux` : ''}${p.dernier_prenom ? `, dernier : ${p.dernier_prenom} le ${jour(p.derniere_entree)}` : ''}.`)
      if (o.fonds) {
        lignes.push(`  ${p.porte_type === 'partenaire' ? 'Déposé' : 'Payé'} ${parDevise(p.paye)}. Commission due ${parDevise(p.commission_due)}, versée ${parDevise(p.commission_versee)}, perdue ${parDevise(p.commission_perdue)}.`)
      }
      if (p.a_identifier) lignes.push(`  ${p.a_identifier} dépôt(s) à identifier : ni prénom, ni compte Telegram, ni fiche AOK.`)
      const entrees = await prisma.$queryRawUnsafe<LigneEntree[]>(
        `select ${COLONNES_ENTREE} from public.cockpit_entrees where porte_type = $1 and porte = $2 order by perdue, le desc nulls last`,
        p.porte_type, p.porte,
      )
      for (const e of entrees.slice(0, 30)) lignes.push(`  ${ligneEntree(e, o.fonds, false)}`)
    }
    if (!o.fonds) lignes.push('(Montants et commissions non montrés : ce compte n\'a pas accès aux fonds.)')
    return lignes.join('\n')
  } catch (err) {
    if (vueAbsente(err)) return `Les vues « qui entre » ne sont pas encore en base (migration ${MIGRATION} à appliquer). Dis-le simplement, ou passe par requete_sql sur cockpit_liveclub_filleuls.`
    throw err
  }
}
