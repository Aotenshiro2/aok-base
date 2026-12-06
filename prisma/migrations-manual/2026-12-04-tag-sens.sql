-- Le sens qu'un membre donne à un de ses concepts sigles (04/12/2026).
--
-- Note de Brice : « il faut aussi prendre en compte les acronymes et être à
-- l'écoute des utilisateurs qui pourraient utiliser des acronymes avec des sens
-- différents de ce qu'on aurait prévu ». Sur la fiche d'un concept sigle
-- (« PP », « OB »), on demande une fois au membre ce qu'il veut dire pour lui.
--
-- Table "TagSens" (modèle Prisma du même nom) : un par membre et par concept
-- (Tag du membre). "termeId" = un GlossaireTerme choisi, SANS clé étrangère (un
-- terme retiré fait reposer la question) ; "sensLibre" = son propre texte
-- (« Autre chose », 80 caractères). Supprimer un Tag supprime sa réponse
-- (cascade).
--
-- FERMÉE comme "TradeConcept" (2026-12-04-trade-concept.sql) : RLS sans policy
-- et revoke pour anon et authenticated. Le journal y accède en postgres
-- (bypassrls), tout est borné au userId de la session.
--
-- Additive, idempotente. Le journal tolère son absence (pas de question, la
-- carte du glossaire d'avant) : elle peut être appliquée avant ou après le
-- déploiement.

CREATE TABLE IF NOT EXISTS "TagSens" (
  "id" TEXT NOT NULL,
  "userId" TEXT NOT NULL,
  "tagId" TEXT NOT NULL,
  "termeId" TEXT,
  "sensLibre" TEXT,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "TagSens_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX IF NOT EXISTS "TagSens_userId_tagId_key"
  ON "TagSens"("userId", "tagId");

DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'TagSens_tagId_fkey') THEN
    ALTER TABLE "TagSens"
      ADD CONSTRAINT "TagSens_tagId_fkey" FOREIGN KEY ("tagId")
      REFERENCES "Tag"("id") ON DELETE CASCADE ON UPDATE CASCADE;
  END IF;
END $$;

-- Les privilèges par défaut du schéma public donnent tous les droits à anon et
-- authenticated sur chaque table créée : sans ces deux lignes, la table
-- naîtrait ouverte à PostgREST.
ALTER TABLE "TagSens" ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE "TagSens" FROM anon, authenticated;

NOTIFY pgrst, 'reload schema';
