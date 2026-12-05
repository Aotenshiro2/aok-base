-- ---------------------------------------------------------------------------
-- ACADEMIE : LA FICHE DE COURS CACHEE D UNE LECON (05/12/2026)
--
-- Une fiche par lecon (Markdown et images), servie au Carnet du Trader par
-- GET /api/academie/fiche (meme droit que la lecon, apercu compris, et une
-- unite du budget IA du membre par fiche servie). Elle n est montree sur
-- aucun ecran de l academie : d ou « cachee ».
--
--   lecon_id  la lecon (une fiche au plus par lecon), supprimee avec elle
--   titre     le premier titre du Markdown
--   contenu   le Markdown, ses images pointent sur leur cle de Storage
--             (la route les reecrit en url absolues au service)
--   images    [{ cle, alt }], cle = chemin dans le bucket prive
--             academie-ressources, fiches/<lecon_id>/<nom>.webp
--   statut    brouillon (ecrite par l orchestre) ou relue (par Brice)
--   auteur    qui a ecrit la version (orchestre-testeur, brice)
--   verdict_valide  Brice a valide le verdict de l episode : la partie
--             « Ce que le test a montre » peut sortir (choix A du 05/12)
--   maj_le    derniere ecriture
--
-- DROITS : ecrite et lue par le serveur du journal SEULEMENT (role postgres)
-- et par scripts/ecrire-fiche-cours.mjs. RLS activee sans aucune policy,
-- et revoke pour anon et authenticated : rien ne sort par PostgREST.
--
-- Additive, rejouable. Le journal tolere son absence (42P01 => 204, comme
-- sans fiche) : appliquable avant ou apres le deploiement. Aucun point-virgule
-- dans les commentaires (appliquer-migration.sh decoupe dessus).
-- A verser aussi a sites/Aoknowledgecom/supabase/migrations.
-- ---------------------------------------------------------------------------

create table if not exists public.academie_fiches (
  id        uuid primary key default gen_random_uuid(),
  lecon_id  uuid not null unique references public.academie_lecons (id) on delete cascade,
  titre     text not null check (length(titre) between 1 and 300),
  contenu   text not null default '',
  images    jsonb not null default '[]'::jsonb check (jsonb_typeof(images) = 'array'),
  statut    text not null default 'brouillon' check (statut in ('brouillon', 'relue')),
  auteur    text,
  verdict_valide boolean not null default false,
  maj_le    timestamptz not null default now()
);

alter table public.academie_fiches enable row level security;
revoke all on table public.academie_fiches from anon, authenticated;

notify pgrst, 'reload schema';
