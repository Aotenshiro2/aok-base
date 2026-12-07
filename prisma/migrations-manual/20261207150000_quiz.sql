-- QUIZ DU JOUR (lot 6 de la méthode Notion, 07/12/2026) : un quiz espacé sur
-- les captures du membre et SES phrases ou tags (logique dans
-- src/lib/quiz-pur.ts).
--
-- "QuizCarte" : une carte du membre = une capture (Message.id) et un type de
--   question ('phrase' : « Qu'est-ce que tu y voyais ? », 'concept' : « Quel
--   concept ? »), unique par (userId, messageId, type). "boite" = la boîte de
--   Leitner (0 = jamais réussie, 1 à 6 = 1, 2, 4, 7, 15, 30 jours) ;
--   "prochaineAt" = le prochain passage (midi UTC du jour). La capture
--   supprimée emporte sa carte (clé étrangère en cascade).
-- "QuizProfil" : une ligne par membre, la série de jours, les points et le
--   compte de cartes sues (les médailles en découlent, rien à stocker).
--
-- Aucune Note n'est créée par le quiz : rien à exclure du Carnet ni du
-- calendrier.
--
-- FERMÉES comme "CoursLibre" (20261206180000_cours_libre.sql) : RLS sans
-- policy et revoke pour anon et authenticated. Le journal y accède en postgres
-- (bypassrls), tout est borné au userId de la session. Les deux tables sont au
-- schéma Prisma mais lues et écrites en SQL brut (src/lib/quiz-serveur.ts),
-- absence tolérée : sans ce fichier, le quiz se joue sans rien retenir.
--
-- A appliquer par Brice (SQL editor Supabase). Additive, idempotente. Peut
-- être appliquée avant ou après le déploiement.

CREATE TABLE IF NOT EXISTS "QuizCarte" (
  "id" UUID NOT NULL DEFAULT gen_random_uuid(),
  "userId" TEXT NOT NULL,
  "messageId" TEXT NOT NULL,
  "type" TEXT NOT NULL,
  "boite" INTEGER NOT NULL DEFAULT 0,
  "prochaineAt" TIMESTAMP(3) NOT NULL,
  "vues" INTEGER NOT NULL DEFAULT 0,
  "reussites" INTEGER NOT NULL DEFAULT 0,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "QuizCarte_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "QuizCarte_type_check" CHECK ("type" IN ('phrase', 'concept')),
  CONSTRAINT "QuizCarte_boite_check" CHECK ("boite" BETWEEN 0 AND 6)
);

CREATE UNIQUE INDEX IF NOT EXISTS "QuizCarte_userId_messageId_type_key"
  ON "QuizCarte"("userId", "messageId", "type");
CREATE INDEX IF NOT EXISTS "QuizCarte_userId_prochaineAt_idx"
  ON "QuizCarte"("userId", "prochaineAt");
CREATE INDEX IF NOT EXISTS "QuizCarte_messageId_idx" ON "QuizCarte"("messageId");

DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'QuizCarte_messageId_fkey') THEN
    ALTER TABLE "QuizCarte"
      ADD CONSTRAINT "QuizCarte_messageId_fkey" FOREIGN KEY ("messageId")
      REFERENCES "Message"("id") ON DELETE CASCADE ON UPDATE CASCADE;
  END IF;
END $$;

CREATE TABLE IF NOT EXISTS "QuizProfil" (
  "userId" TEXT NOT NULL,
  "points" INTEGER NOT NULL DEFAULT 0,
  "serie" INTEGER NOT NULL DEFAULT 0,
  "meilleureSerie" INTEGER NOT NULL DEFAULT 0,
  "dernierJour" TEXT,
  "sues" INTEGER NOT NULL DEFAULT 0,
  "vues" INTEGER NOT NULL DEFAULT 0,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "QuizProfil_pkey" PRIMARY KEY ("userId")
);

-- Les privilèges par défaut du schéma public donnent tous les droits à anon et
-- authenticated sur chaque table créée : sans ces lignes, les tables
-- naîtraient ouvertes à PostgREST.
ALTER TABLE "QuizCarte" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "QuizProfil" ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE "QuizCarte" FROM anon, authenticated;
REVOKE ALL ON TABLE "QuizProfil" FROM anon, authenticated;

NOTIFY pgrst, 'reload schema';
