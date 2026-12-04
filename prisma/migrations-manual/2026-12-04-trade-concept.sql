-- Concepts en jeu cochés au moment de noter un trade (04/12/2026).
--
-- Choix de Brice : « Quand tu notes A/B/C, tu dis quel concept était en jeu : la
-- fiche du concept se nourrit de tes trades, sans geste en plus. » SPEC second
-- cerveau §9, lot 3, point « Tag au moment de la notation ».
--
-- Table "TradeConcept" (modèle Prisma du même nom) : un lien concept (Tag du
-- membre) <-> trade. "tradeRef" = TradeSegment.id (Note.trades, du JSON) ou la
-- référence d'une position broker : PAS de clé étrangère, même convention
-- qu'Annotation.tradeRef. "noteId" indicatif, sans clé étrangère non plus.
-- Supprimer un Tag supprime ses liens (cascade).
--
-- FERMÉE comme "PilotageSauvegarde" (20261203120000_pilotage_sauvegarde.sql) :
-- RLS sans policy et revoke pour anon et authenticated. Le journal y accède en
-- postgres (bypassrls), tout est borné au userId de la session.
--
-- Additive, idempotente. Le journal tolère son absence (P2021 => « aucun
-- concept », la notation passe toujours) : elle peut être appliquée avant ou
-- après le déploiement.

CREATE TABLE IF NOT EXISTS "TradeConcept" (
  "id" TEXT NOT NULL,
  "userId" TEXT NOT NULL,
  "tagId" TEXT NOT NULL,
  "tradeRef" TEXT NOT NULL,
  "noteId" TEXT,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "TradeConcept_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX IF NOT EXISTS "TradeConcept_userId_tradeRef_tagId_key"
  ON "TradeConcept"("userId", "tradeRef", "tagId");

CREATE INDEX IF NOT EXISTS "TradeConcept_userId_tagId_idx"
  ON "TradeConcept"("userId", "tagId");

DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'TradeConcept_tagId_fkey') THEN
    ALTER TABLE "TradeConcept"
      ADD CONSTRAINT "TradeConcept_tagId_fkey" FOREIGN KEY ("tagId")
      REFERENCES "Tag"("id") ON DELETE CASCADE ON UPDATE CASCADE;
  END IF;
END $$;

-- Les privilèges par défaut du schéma public donnent tous les droits à anon et
-- authenticated sur chaque table créée : sans ces deux lignes, la table
-- naîtrait ouverte à PostgREST.
ALTER TABLE "TradeConcept" ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE "TradeConcept" FROM anon, authenticated;

NOTIFY pgrst, 'reload schema';
