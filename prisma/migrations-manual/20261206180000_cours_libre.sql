-- COURS LIBRES (lot 1, 06/12/2026) : les formations suivies hors de l'Académie.
--
-- Un membre suit aussi des formations ailleurs (playlist YouTube, cours Skool,
-- autre). Il les retrouve dans « Mes cours » du Journal, sous celles de
-- l'Académie, avec ses notes rangées dessous. Schéma convenu avec le Carnet :
--
-- "CoursLibre" : une formation libre d'un membre. "folderId" = le dossier du
--   Carnet qui la porte (Folder.id, SANS clé étrangère, couplage lâche comme
--   le reste du modèle Folder), unique par membre quand il est renseigné ;
--   "origine" = 'carnet' (dossier marqué formation, upsert par POST
--   /api/notes), 'journal' (geste « Ajouter une formation ») ou
--   'import_notion'. Retirer = "deletedAt", jamais de suppression dure.
-- "CoursLibreEpisode" : les épisodes prévus à la main ou importés de Notion,
--   seulement. Une note d'un dossier de formation est un épisode à elle seule,
--   sans ligne ici ; son sous-dossier donne la section.
-- "Message"."positionSec" : l'instant de la vidéo pour un bloc (entier >= 0).
--
-- FERMÉES comme "TagSens" (2026-12-04-tag-sens.sql) : RLS sans policy et
-- revoke pour anon et authenticated. Le journal y accède en postgres
-- (bypassrls), tout est borné au userId de la session.
--
-- ⚠ "positionSec" n'est PAS au modèle Prisma Message, volontairement (comme
-- "rangement") : le code y accède en SQL brut et tolère son absence. L'ajouter
-- au modèle seulement APRÈS avoir appliqué ce fichier, sinon chaque lecture de
-- Message tombe. Les deux tables sont au schéma Prisma mais lues et écrites en
-- SQL brut (src/lib/cours-libre-serveur.ts), absence tolérée.
--
-- A appliquer par Brice (SQL editor Supabase). Additive, idempotente, sans
-- verrou long (ADD COLUMN nullable sans défaut). Peut être appliquée avant ou
-- après le déploiement.

CREATE TABLE IF NOT EXISTS "CoursLibre" (
  "id" UUID NOT NULL DEFAULT gen_random_uuid(),
  "userId" TEXT NOT NULL,
  "titre" TEXT NOT NULL,
  "plateforme" TEXT NOT NULL DEFAULT 'autre',
  "url" TEXT,
  "folderId" TEXT,
  "origine" TEXT NOT NULL DEFAULT 'journal',
  "creeLe" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "modifieLe" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "deletedAt" TIMESTAMP(3),
  CONSTRAINT "CoursLibre_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "CoursLibre_plateforme_check" CHECK ("plateforme" IN ('youtube', 'skool', 'autre')),
  CONSTRAINT "CoursLibre_origine_check" CHECK ("origine" IN ('carnet', 'journal', 'import_notion'))
);

CREATE INDEX IF NOT EXISTS "CoursLibre_userId_idx" ON "CoursLibre"("userId");

-- Un dossier du Carnet = une formation libre par membre (cible de l'upsert
-- « on conflict ("userId", "folderId") where "folderId" is not null »).
CREATE UNIQUE INDEX IF NOT EXISTS "CoursLibre_userId_folderId_key"
  ON "CoursLibre"("userId", "folderId") WHERE "folderId" IS NOT NULL;

CREATE TABLE IF NOT EXISTS "CoursLibreEpisode" (
  "id" UUID NOT NULL DEFAULT gen_random_uuid(),
  "coursId" UUID NOT NULL,
  "ordre" INTEGER NOT NULL,
  "titre" TEXT NOT NULL,
  "titreAnglais" TEXT,
  "url" TEXT,
  "section" TEXT,
  "creeLe" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "modifieLe" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "CoursLibreEpisode_pkey" PRIMARY KEY ("id")
);

CREATE INDEX IF NOT EXISTS "CoursLibreEpisode_coursId_ordre_idx"
  ON "CoursLibreEpisode"("coursId", "ordre");

DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'CoursLibreEpisode_coursId_fkey') THEN
    ALTER TABLE "CoursLibreEpisode"
      ADD CONSTRAINT "CoursLibreEpisode_coursId_fkey" FOREIGN KEY ("coursId")
      REFERENCES "CoursLibre"("id") ON DELETE CASCADE ON UPDATE CASCADE;
  END IF;
END $$;

ALTER TABLE "Message" ADD COLUMN IF NOT EXISTS "positionSec" INTEGER;

-- Les privilèges par défaut du schéma public donnent tous les droits à anon et
-- authenticated sur chaque table créée : sans ces lignes, les tables
-- naîtraient ouvertes à PostgREST.
ALTER TABLE "CoursLibre" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "CoursLibreEpisode" ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE "CoursLibre" FROM anon, authenticated;
REVOKE ALL ON TABLE "CoursLibreEpisode" FROM anon, authenticated;

NOTIFY pgrst, 'reload schema';
