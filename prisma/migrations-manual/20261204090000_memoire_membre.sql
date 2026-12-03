-- MEMOIRE COMMUNE DU COMPTE AOK (accueil par dialogue de Pilotage, lot 2, 04/12/2026).
--
-- On garde sur le compte du membre les FAITS qu'il a valides (revenu mensuel,
-- charges fixes, objectif de vie...), jamais la conversation avec l'IA. Une
-- ligne par fait, rangee par app ("pilotage" pour l'instant). Route
-- /api/memoire : GET et DELETE par ?app=, PUT qui remplace en bloc les faits
-- d'une app (16 Ko et 40 faits au plus, controle par le journal).
--
-- Table "MemoireMembre" (modele Prisma du meme nom), cle unique
-- (userId, app, cle). La colonne "valeur" porte le JSON { libelle, valeur }.
-- FERMEE comme "PilotageSauvegarde" (20261203120000_pilotage_sauvegarde.sql) :
-- RLS sans policy et revoke pour anon et authenticated. Le journal y accede en
-- postgres (bypassrls), tout est borne au userId du jeton.
--
-- Fichier a verser au workspace (sites/Aoknowledgecom/supabase/migrations)
-- sous le meme nom. A APPLIQUER AVANT de deployer le journal qui sert
-- /api/memoire. Idempotent, additif.

CREATE TABLE IF NOT EXISTS "MemoireMembre" (
  "id" TEXT NOT NULL,
  "userId" TEXT NOT NULL,
  "app" TEXT NOT NULL,
  "cle" TEXT NOT NULL,
  "valeur" JSONB NOT NULL,
  "source" TEXT NOT NULL,
  "majLe" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "creeLe" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "MemoireMembre_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX IF NOT EXISTS "MemoireMembre_userId_app_cle_key"
  ON "MemoireMembre"("userId", "app", "cle");

-- Les privileges par defaut du schema public donnent tous les droits a anon et
-- authenticated sur chaque table creee : sans ces deux lignes, la table
-- naitrait ouverte a PostgREST.
ALTER TABLE "MemoireMembre" ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE "MemoireMembre" FROM anon, authenticated;

NOTIFY pgrst, 'reload schema';
