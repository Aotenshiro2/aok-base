-- Pilotage : imports non reconnus confies a l'equipe, et file d'attente des
-- fichiers (04/12/2026, go de Brice du 04/12). Contrat :
-- pilotage-trader/docs/partage-imports-non-reconnus.md.
--
-- 1. DocumentPilotage : la file d'attente (file = 'attente' garde sans lecture,
--    'lu' lu la nuit et a ranger), la lecture de la nuit (lectureNuit), le
--    fichier confie que Pilotage sait lire maintenant (resolu, resoluLe).
-- 2. PartageImport : l'accord du membre sur UN document de son coffre (pas de
--    copie), 90 jours au plus, tombe quand le format se lit (resoluLe) ; retire
--    avec le document (on delete cascade).
-- 3. PartageImportOuverture : chaque ouverture du fichier par l'equipe (qui,
--    quand), gardee meme apres la fin de l'accord, retiree avec le document.
-- 4. PartageImportReglage : le reglage « toujours confier » d'un membre.
--
-- Tout est ecrit et lu par le serveur du journal (postgres) : RLS active, aucune
-- policy, rien pour anon ni authenticated. Rejouable.

ALTER TABLE "DocumentPilotage"
  ADD COLUMN IF NOT EXISTS "file" TEXT,
  ADD COLUMN IF NOT EXISTS "lectureNuit" JSONB,
  ADD COLUMN IF NOT EXISTS "resolu" BOOLEAN NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS "resoluLe" TIMESTAMPTZ;

DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'DocumentPilotage_file_ck') THEN
    ALTER TABLE "DocumentPilotage"
      ADD CONSTRAINT "DocumentPilotage_file_ck" CHECK ("file" IS NULL OR "file" IN ('attente', 'lu'));
  END IF;
END $$;

-- La passe de nuit lit les fichiers en attente, les plus anciens d'abord.
CREATE INDEX IF NOT EXISTS "DocumentPilotage_file_idx"
  ON "DocumentPilotage"("file", "createdAt") WHERE "file" IS NOT NULL;

CREATE TABLE IF NOT EXISTS "PartageImport" (
  "documentId" TEXT PRIMARY KEY REFERENCES "DocumentPilotage"("id") ON DELETE CASCADE,
  "userId"     TEXT NOT NULL,
  "nature"     TEXT,
  "attente"    TEXT[] NOT NULL DEFAULT '{}',
  "precision"  TEXT,
  "auto"       BOOLEAN NOT NULL DEFAULT false,
  "accordLe"   TIMESTAMPTZ NOT NULL DEFAULT now(),
  "jusquAu"    TIMESTAMPTZ NOT NULL,
  "resoluLe"   TIMESTAMPTZ,
  "relueLe"    TIMESTAMPTZ,
  CONSTRAINT "PartageImport_nature_ck" CHECK ("nature" IS NULL OR "nature" IN ('trades', 'releve', 'paiements', 'facture', 'ne-sait-pas')),
  CONSTRAINT "PartageImport_attente_ck" CHECK ("attente" <@ ARRAY['journal', 'resultat', 'comptes', 'depenses']::TEXT[]),
  CONSTRAINT "PartageImport_precision_ck" CHECK ("precision" IS NULL OR char_length("precision") <= 280)
);
CREATE INDEX IF NOT EXISTS "PartageImport_userId_idx" ON "PartageImport"("userId");
CREATE INDEX IF NOT EXISTS "PartageImport_jusquAu_idx" ON "PartageImport"("jusquAu");

ALTER TABLE "PartageImport" ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE "PartageImport" FROM anon, authenticated;

CREATE TABLE IF NOT EXISTS "PartageImportOuverture" (
  "id"         BIGSERIAL PRIMARY KEY,
  "documentId" TEXT NOT NULL REFERENCES "DocumentPilotage"("id") ON DELETE CASCADE,
  "par"        TEXT NOT NULL,
  "ouvertLe"   TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS "PartageImportOuverture_documentId_idx" ON "PartageImportOuverture"("documentId", "ouvertLe");

ALTER TABLE "PartageImportOuverture" ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE "PartageImportOuverture" FROM anon, authenticated;
REVOKE ALL ON SEQUENCE "PartageImportOuverture_id_seq" FROM anon, authenticated;

CREATE TABLE IF NOT EXISTS "PartageImportReglage" (
  "userId"   TEXT PRIMARY KEY,
  "toujours" BOOLEAN NOT NULL DEFAULT false,
  "majLe"    TIMESTAMPTZ NOT NULL DEFAULT now()
);

ALTER TABLE "PartageImportReglage" ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE "PartageImportReglage" FROM anon, authenticated;

NOTIFY pgrst, 'reload schema';
