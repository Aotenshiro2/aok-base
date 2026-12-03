-- ---------------------------------------------------------------------------
-- LE PARRAINAGE PAR CODE DU LIVE CLUB (05/11/2026)
--
-- Les faits (chat Telegram « Code promo live club », 22/10) : Adil a cree trois
-- codes promo Stripe sur le compte melanie, BARBU17 pour Alex (@Alex17310,
-- u2110821350), SAUCISSON pour Fab (@Nyfab34), 10kONEDAY pour Nadege
-- (@NadegeNQ). Le code donne au nouveau le Live Club a 99 EUR par mois au lieu
-- de 139. MELMOM2 est le code de Mel elle-meme : ce n est pas un parrainage.
--
-- Regles (Brice, 05/11) : le parrain touche 20 % du PREMIER paiement de son
-- filleul, compte a la fin du mois, 30 % a partir de son 11e filleul. Le bot
-- des membres le previent en prive avec le PRENOM du filleul.
--
-- cockpit_liveclub_parrains : un code de parrainage par ligne (le code compare
-- sans la casse, unique), son parrain (prenom, pseudo, compte Telegram, email
-- s il est connu), les taux, le palier, depuis quand, actif ou non. Ecrite par
-- la carte d Agent AOK (proposer_code_parrainage, ou la carte de code promo
-- avec parrain), jamais par le navigateur.
--
-- cockpit_liveclub_filleuls : UNE ligne par abonnement filleul (cle unique sur
-- l abonnement Stripe), notee au premier paiement reussi (webhook invoice.paid
-- signe, ou filet du passage du matin) : ce qui a ete paye, le rang chez ce
-- parrain, le taux et la commission FIGES, le mois a verser, l etat de la
-- notification au parrain. Ecrite par le serveur du journal seulement
-- (src/lib/liveclub/parrainage.ts), lue par l equipe du cockpit.
--
-- AVANT cette migration, le journal marche comme avant : table absente =
-- aucun code connu, rien n est note ni envoye, la carte dit que la migration
-- manque, l API de Tab et le resume du matin n en disent rien.
--
-- Rejouable. Aucun point-virgule dans les commentaires ni dans les chaines
-- (appliquer-migration.sh decoupe dessus).
-- ---------------------------------------------------------------------------

create table if not exists public.cockpit_liveclub_parrains (
  code_id             uuid primary key default gen_random_uuid(),
  code                text not null,
  parrain             text not null,
  parrain_pseudo      text,
  parrain_telegram_id bigint,
  parrain_email       text,
  taux_pct            numeric(5, 2) not null default 20,
  taux_palier_pct     numeric(5, 2) not null default 30,
  palier              integer not null default 10,
  depuis              date not null default current_date,
  actif               boolean not null default true,
  pose_par            text not null,
  pose_le             timestamptz not null default now(),
  maj_par             text,
  maj_le              timestamptz,
  note                text,
  constraint cockpit_liveclub_parrains_code_ck check (code ~ '^[A-Za-z0-9_-]{3,30}$'),
  constraint cockpit_liveclub_parrains_hors_ck check (upper(code) <> 'MELMOM2'),
  constraint cockpit_liveclub_parrains_parrain_ck check (char_length(btrim(parrain)) between 1 and 60),
  constraint cockpit_liveclub_parrains_pseudo_ck check (parrain_pseudo is null or parrain_pseudo ~ '^[A-Za-z0-9_]{3,32}$'),
  constraint cockpit_liveclub_parrains_tg_ck check (parrain_telegram_id is null or parrain_telegram_id > 0),
  constraint cockpit_liveclub_parrains_email_ck
    check (parrain_email is null or (parrain_email = lower(btrim(parrain_email)) and char_length(parrain_email) between 5 and 254 and position('@' in parrain_email) > 1)),
  constraint cockpit_liveclub_parrains_taux_ck check (taux_pct > 0 and taux_pct <= 100 and taux_palier_pct > 0 and taux_palier_pct <= 100),
  constraint cockpit_liveclub_parrains_palier_ck check (palier between 0 and 1000),
  constraint cockpit_liveclub_parrains_note_ck check (note is null or char_length(note) <= 200)
);

comment on table public.cockpit_liveclub_parrains is
  'Codes de parrainage du Live Club (05/11/2026) : quel code promo Stripe (compte melanie) appartient a quel membre. '
  'Taux du premier paiement du filleul, taux au-dela du palier. Ecrite par la carte d Agent AOK, lue par l equipe du cockpit.';

create unique index if not exists cockpit_liveclub_parrains_code_idx
  on public.cockpit_liveclub_parrains (upper(code));

create table if not exists public.cockpit_liveclub_filleuls (
  filleul_id             uuid primary key default gen_random_uuid(),
  code_id                uuid not null references public.cockpit_liveclub_parrains (code_id),
  code                   text not null,
  abonnement_id          text not null,
  client_stripe          text,
  facture_id             text,
  prenom                 text,
  paye_le                timestamptz not null,
  montant_paye           numeric(10, 2) not null,
  devise                 text not null default 'eur',
  rang                   integer not null,
  taux_pct               numeric(5, 2) not null,
  commission             numeric(10, 2) not null,
  mois                   text not null,
  statut                 text not null default 'a_verser',
  versee_le              date,
  notification           text,
  notification_tentee_le timestamptz,
  notifie_le             timestamptz,
  source                 text not null,
  cree_le                timestamptz not null default now(),
  constraint cockpit_liveclub_filleuls_abonnement_ck check (abonnement_id ~ '^sub_[A-Za-z0-9]{6,64}$'),
  constraint cockpit_liveclub_filleuls_client_ck check (client_stripe is null or client_stripe ~ '^cus_[A-Za-z0-9]{6,64}$'),
  constraint cockpit_liveclub_filleuls_facture_ck check (facture_id is null or facture_id ~ '^in_[A-Za-z0-9]{6,64}$'),
  constraint cockpit_liveclub_filleuls_prenom_ck check (prenom is null or char_length(prenom) between 2 and 24),
  constraint cockpit_liveclub_filleuls_montants_ck check (montant_paye > 0 and commission >= 0 and rang >= 1 and taux_pct > 0 and taux_pct <= 100),
  constraint cockpit_liveclub_filleuls_mois_ck check (mois ~ '^[0-9]{4}-[0-9]{2}$'),
  constraint cockpit_liveclub_filleuls_statut_ck check (statut in ('a_verser', 'versee', 'annulee')),
  constraint cockpit_liveclub_filleuls_notification_ck check (notification is null or notification in ('parrain', 'equipe', 'a_reprendre', 'incertain')),
  constraint cockpit_liveclub_filleuls_source_ck check (source in ('webhook', 'passage'))
);

comment on table public.cockpit_liveclub_filleuls is
  'Filleuls du parrainage par code (05/11/2026) : une ligne par abonnement Live Club paye avec un code de parrainage, '
  'notee au premier paiement. Commission figee, mois a verser, notification du parrain. Ecrite par le serveur seulement.';

create unique index if not exists cockpit_liveclub_filleuls_abonnement_idx
  on public.cockpit_liveclub_filleuls (abonnement_id);

create index if not exists cockpit_liveclub_filleuls_code_idx
  on public.cockpit_liveclub_filleuls (code_id);

create index if not exists cockpit_liveclub_filleuls_mois_idx
  on public.cockpit_liveclub_filleuls (mois, statut);

alter table public.cockpit_liveclub_parrains enable row level security;
alter table public.cockpit_liveclub_parrains force row level security;
revoke all on public.cockpit_liveclub_parrains from anon, authenticated;
grant select on public.cockpit_liveclub_parrains to authenticated;

drop policy if exists cockpit_liveclub_parrains_select on public.cockpit_liveclub_parrains;
create policy cockpit_liveclub_parrains_select on public.cockpit_liveclub_parrains
  for select to authenticated
  using (public.is_cockpit_member());

alter table public.cockpit_liveclub_filleuls enable row level security;
alter table public.cockpit_liveclub_filleuls force row level security;
revoke all on public.cockpit_liveclub_filleuls from anon, authenticated;
grant select on public.cockpit_liveclub_filleuls to authenticated;

drop policy if exists cockpit_liveclub_filleuls_select on public.cockpit_liveclub_filleuls;
create policy cockpit_liveclub_filleuls_select on public.cockpit_liveclub_filleuls
  for select to authenticated
  using (public.is_cockpit_member());

-- Les trois codes du 22/10 (chat « Code promo live club »). Le compte Telegram
-- d Alex est connu (u2110821350), ceux de Fab et de Nadege seront cherches par
-- leur pseudo au moment de les prevenir. Rejouable : un code deja la ne bouge pas.
insert into public.cockpit_liveclub_parrains (code, parrain, parrain_pseudo, parrain_telegram_id, depuis, pose_par, note)
values
  ('BARBU17', 'Alex', 'Alex17310', 2110821350, date '2026-10-22', 'migration 20261105120000', 'Code cree par Adil le 22/10'),
  ('SAUCISSON', 'Fab', 'Nyfab34', null, date '2026-10-22', 'migration 20261105120000', 'Code cree par Adil le 22/10'),
  ('10kONEDAY', 'Nadège', 'NadegeNQ', null, date '2026-10-22', 'migration 20261105120000', 'Code cree par Adil le 22/10')
on conflict ((upper(code))) do nothing;

notify pgrst, 'reload schema';
