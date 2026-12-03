-- ---------------------------------------------------------------------------
-- PARRAINAGE : DECLARATION DU MOIS, REMBOURSEMENT, CARTES DE FIN DE MOIS (05/11/2026)
--
-- A appliquer APRES 20261105120000_cockpit_liveclub_parrainage.sql.
--
-- Decisions de Brice du 05/11 :
-- 1. « Les commissions sont dans les dépenses du Live Club, comme pour les
--    lives d Adrien. » Les commissions d un mois deviennent UNE depense de
--    cockpit_depenses (produit live-club, cote Mel, payee par Mel), posee par
--    une carte d Agent AOK. cockpit_depenses.parrainage_mois marque cette
--    depense, et un index unique garde UNE declaration vivante par mois.
--    Les filleuls declares passent au statut declaree, relies par depense_id.
-- 2. « La commission est annulée s il a été remboursé. » Statut annulee,
--    commission a 0 (l ancienne gardee dans commission_initiale), annulee_le,
--    annulee_raison.
-- 3. Les cartes de fin de mois (commissions de parrainage, lives des
--    intervenants) proposees d elles-memes par le passage du matin :
--    cockpit_cartes_auto garde celles deja proposees (une par etat), pour ne
--    pas les reproposer chaque matin. Serveur seulement.
--
-- AVANT cette migration : pas de declaration (la carte dit que la migration
-- manque), pas d annulation, pas de carte de fin de mois. Le reste du
-- parrainage marche.
--
-- Rejouable. Aucun point-virgule dans les commentaires ni dans les chaines
-- (appliquer-migration.sh decoupe dessus).
-- ---------------------------------------------------------------------------

alter table public.cockpit_liveclub_filleuls
  add column if not exists depense_id uuid references public.cockpit_depenses (depense_id);

alter table public.cockpit_liveclub_filleuls
  add column if not exists commission_initiale numeric(10, 2);

alter table public.cockpit_liveclub_filleuls
  add column if not exists annulee_le timestamptz;

alter table public.cockpit_liveclub_filleuls
  add column if not exists annulee_raison text;

alter table public.cockpit_liveclub_filleuls drop constraint if exists cockpit_liveclub_filleuls_statut_ck;

alter table public.cockpit_liveclub_filleuls add constraint cockpit_liveclub_filleuls_statut_ck
  check (statut in ('a_verser', 'declaree', 'versee', 'annulee'));

alter table public.cockpit_liveclub_filleuls drop constraint if exists cockpit_liveclub_filleuls_annulee_ck;

alter table public.cockpit_liveclub_filleuls add constraint cockpit_liveclub_filleuls_annulee_ck
  check (annulee_raison is null or annulee_raison in ('rembourse'));

alter table public.cockpit_depenses
  add column if not exists parrainage_mois text;

alter table public.cockpit_depenses drop constraint if exists cockpit_depenses_parrainage_mois_ck;

alter table public.cockpit_depenses add constraint cockpit_depenses_parrainage_mois_ck
  check (parrainage_mois is null or (parrainage_mois ~ '^[0-9]{4}-(0[1-9]|1[0-2])$' and parrainage_mois = mois));

create unique index if not exists cockpit_depenses_parrainage_du_mois_idx
  on public.cockpit_depenses (parrainage_mois) where retire_le is null and parrainage_mois is not null;

comment on column public.cockpit_depenses.parrainage_mois is
  'Commissions de parrainage du Live Club de ce mois (05/11/2026) : une seule depense vivante par mois, posee par la carte d Agent AOK.';

create table if not exists public.cockpit_cartes_auto (
  cle         text primary key,
  proposee_le timestamptz not null default now(),
  cartes      integer not null default 0,
  livres      integer not null default 0,
  constraint cockpit_cartes_auto_cle_ck check (char_length(cle) between 3 and 200)
);

comment on table public.cockpit_cartes_auto is
  'Cartes de fin de mois proposees d elles-memes par le passage du matin (05/11/2026) : une ligne par carte et par etat, pour ne pas la reproposer. Serveur seulement.';

alter table public.cockpit_cartes_auto enable row level security;

alter table public.cockpit_cartes_auto force row level security;

revoke all on public.cockpit_cartes_auto from anon, authenticated;

notify pgrst, 'reload schema';
