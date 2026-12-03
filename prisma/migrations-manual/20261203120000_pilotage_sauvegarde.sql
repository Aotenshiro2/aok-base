-- « TON PROFIL TE SUIT » : LA SAUVEGARDE DE PILOTAGE SUR LE COMPTE AOK (03/12/2026, option A).
--
-- Pilotage (pilotage.aoknowledge.com) garde tout dans le localStorage du
-- navigateur. Pour un membre connecte, toutes ses donnees de Pilotage partent
-- en UN bloc JSON sur son compte (PUT /api/pilotage/sauvegarde), reprises a
-- l'ouverture sur un autre appareil (GET), effacees a sa demande (DELETE,
-- perimetre Pilotage seulement). Le plus recent gagne (majLe, horodatage du
-- bloc cote Pilotage). 1 Mo maximum par bloc, controle par le journal.
--
-- Table "PilotageSauvegarde" (modele Prisma du meme nom), une ligne par membre.
-- FERMEE comme "DocumentPilotage" (20261031090000_documents_pilotage.sql) :
-- RLS sans policy et revoke pour anon et authenticated. Le journal y accede en
-- postgres (bypassrls), tout est borne au userId du jeton.
--
-- Fichier a verser au workspace (sites/Aoknowledgecom/supabase/migrations)
-- sous le meme nom. A APPLIQUER AVANT de deployer le journal qui sert
-- /api/pilotage/sauvegarde. Idempotent, additif.

CREATE TABLE IF NOT EXISTS "PilotageSauvegarde" (
  "id" TEXT NOT NULL,
  "userId" TEXT NOT NULL,
  "donnees" JSONB NOT NULL,
  "majLe" TIMESTAMP(3) NOT NULL,
  "tailleOctets" INTEGER NOT NULL,
  "creeLe" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "misAJourLe" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "PilotageSauvegarde_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX IF NOT EXISTS "PilotageSauvegarde_userId_key"
  ON "PilotageSauvegarde"("userId");

-- Les privileges par defaut du schema public donnent tous les droits a anon et
-- authenticated sur chaque table creee : sans ces deux lignes, la table
-- naitrait ouverte a PostgREST.
ALTER TABLE "PilotageSauvegarde" ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE "PilotageSauvegarde" FROM anon, authenticated;

NOTIFY pgrst, 'reload schema';
