-- ---------------------------------------------------------------------------
-- PARRAINAGE DU LIVE CLUB : TAUX CORRIGES, PALIER MENSUEL, CODE RECURRENT YES10 (01/12/2026)
--
-- A appliquer APRES 20261105120000_cockpit_liveclub_parrainage.sql et
-- 20261105190000_cockpit_parrainage_declaration.sql.
--
-- Decision de Brice du 01/12 (go relaye par Yume) :
-- 1. 10 % de commission par vente, 20 % seulement a partir de la 11e vente
--    DU MOIS. Le mois suivant, le parrain repart a 10 % et doit refaire ses
--    10 ventes. BARBU17 (Alex), 10kONEDAY (Nadege) et SAUCISSON (Fab) passent
--    de 20 et 30 a 10 et 20.
-- 2. Le rang se compte par parrain ET par mois civil. Les lignes deja notees
--    sont recalculees (rang, taux, commission), annulees et versees exclues.
-- 3. YES10, le code d Adrien, est le seul code RECURRENT : 20 % de CHAQUE
--    paiement mensuel de ses filleuls, sans palier. Colonne recurrent sur
--    cockpit_liveclub_parrains, colonne paiement (premier ou mensuel) sur
--    cockpit_liveclub_filleuls. Unicite : un premier paiement par abonnement,
--    une mensualite par facture (deux index uniques partiels a la place de
--    cockpit_liveclub_filleuls_abonnement_idx).
--    YES10 part du 26/11/2026 (code recree ce jour-la chez Stripe) : son usage
--    du 19/08 n ouvre rien ici (voir le rapport du 01/12).
-- 4. La depense declaree d octobre suit le recalcul (39,60 devient 19,80).
--
-- Rejouable. Aucun point-virgule dans les commentaires ni dans les chaines
-- (appliquer-migration.sh decoupe dessus).
-- ---------------------------------------------------------------------------

alter table public.cockpit_liveclub_parrains
  add column if not exists recurrent boolean not null default false;

alter table public.cockpit_liveclub_parrains alter column taux_pct set default 10;

alter table public.cockpit_liveclub_parrains alter column taux_palier_pct set default 20;

comment on column public.cockpit_liveclub_parrains.recurrent is
  'Vrai = taux_pct sur CHAQUE paiement mensuel du filleul, sans palier (YES10, Adrien, 01/12). Faux = premier paiement seulement, palier par mois civil.';

alter table public.cockpit_liveclub_filleuls
  add column if not exists paiement text not null default 'premier';

alter table public.cockpit_liveclub_filleuls drop constraint if exists cockpit_liveclub_filleuls_paiement_ck;

alter table public.cockpit_liveclub_filleuls add constraint cockpit_liveclub_filleuls_paiement_ck
  check (paiement in ('premier', 'mensuel') and (paiement = 'premier' or facture_id is not null));

comment on column public.cockpit_liveclub_filleuls.paiement is
  'premier = le premier paiement de l abonnement (une ligne par abonnement) | mensuel = une mensualite d un code recurrent (une ligne par facture, sans message au parrain).';

drop index if exists public.cockpit_liveclub_filleuls_abonnement_idx;

create unique index if not exists cockpit_liveclub_filleuls_premier_idx
  on public.cockpit_liveclub_filleuls (abonnement_id) where paiement = 'premier';

create unique index if not exists cockpit_liveclub_filleuls_mensuel_idx
  on public.cockpit_liveclub_filleuls (facture_id) where paiement = 'mensuel';

update public.cockpit_liveclub_parrains
  set taux_pct = 10, taux_palier_pct = 20, maj_le = now()
  where upper(code) in ('BARBU17', '10KONEDAY', 'SAUCISSON')
    and (taux_pct <> 10 or taux_palier_pct <> 20);

insert into public.cockpit_liveclub_parrains
  (code, parrain, parrain_pseudo, parrain_telegram_id, taux_pct, taux_palier_pct, palier, depuis, actif, recurrent, pose_par, note)
values
  ('YES10', 'Adrien', null, null, 20, 20, 10, date '2026-11-26', true, true, 'migration 20261201120000',
   'Code d Adrien, recurrent : 20 % de chaque paiement mensuel (Brice, 01/12)')
on conflict ((upper(code))) do nothing;

with r as (
  select fi.filleul_id, fi.montant_paye, p.recurrent, p.taux_pct as t1, p.taux_palier_pct as t2, p.palier,
    row_number() over (
      partition by coalesce(p.parrain_telegram_id::text, lower(p.parrain_pseudo), p.code_id::text), fi.mois
      order by fi.paye_le, fi.cree_le) as rang_mois
  from public.cockpit_liveclub_filleuls fi
  join public.cockpit_liveclub_parrains p on p.code_id = fi.code_id
  where fi.statut in ('a_verser', 'declaree') and fi.paiement = 'premier'
), t as (
  select filleul_id, rang_mois,
    case when recurrent or rang_mois <= palier then t1 else t2 end as taux,
    montant_paye
  from r
)
update public.cockpit_liveclub_filleuls f
  set rang = t.rang_mois, taux_pct = t.taux, commission = round(t.montant_paye * t.taux / 100, 2)
  from t
  where f.filleul_id = t.filleul_id
    and (f.rang <> t.rang_mois or f.taux_pct <> t.taux or f.commission <> round(t.montant_paye * t.taux / 100, 2));

with parrain as (
  select fi.depense_id, p.parrain, sum(fi.commission) as total,
    string_agg(coalesce(fi.prenom, 'un nouveau membre'), ', ' order by fi.paye_le) as prenoms,
    min(fi.paye_le) as premier
  from public.cockpit_liveclub_filleuls fi
  join public.cockpit_liveclub_parrains p on p.code_id = fi.code_id
  where fi.statut = 'declaree' and fi.depense_id is not null
  group by fi.depense_id, p.parrain
), dep as (
  select depense_id, sum(total) as total,
    string_agg(parrain || ' ' || replace(to_char(total, 'FM999990.00'), '.', ',') || ' € (' || prenoms || ')', ', ' order by premier) as note
  from parrain
  group by depense_id
)
update public.cockpit_depenses d
  set montant = dep.total, note = dep.note
  from dep
  where d.depense_id = dep.depense_id and d.parrainage_mois is not null and d.retire_le is null
    and (d.montant <> dep.total or d.note is distinct from dep.note);
