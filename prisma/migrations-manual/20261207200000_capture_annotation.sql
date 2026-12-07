-- ANNOTATION D'UNE CAPTURE (07/12/2026, lot A, demande de Brice du 06/12 :
-- « un outil de dessin léger, dans le journal et pas dans le carnet ») : le
-- membre dessine sur une capture (trait libre, flèche, zone, niveau de prix,
-- texte court). L'image d'origine n'est JAMAIS modifiée : le dessin est un
-- calque vectoriel (JSON de formes en coordonnées relatives 0 à 1), affiché
-- par-dessus. Logique dans src/lib/annotation-pur.ts, accès dans
-- src/lib/annotation-serveur.ts.
--
-- "CaptureAnnotation" : une ligne = le calque d'UNE capture pour UN membre.
--   La capture est désignée par son adresse ("src") : la même image montrée
--   dans une note, sur la page d'un concept, dans une série de backtest, un
--   rejeu ou la fiche du trade porte le même calque. "cle" = sha256 de
--   l'adresse (index unique avec "userId", une adresse peut être longue).
--   "calque" = { v: 1, formes: [...] }, 64 Ko au plus (contrôlé par le code).
--   Pas de clé étrangère : une image n'est pas une ligne. Un calque dont la
--   capture a disparu reste en base sans être affiché nulle part.
--
-- Pourquoi une table et pas une colonne existante : "Message" (la capture)
-- n'a pas de colonne JSON, et les colonnes JSON de "Note" (trades, warmups,
-- dols, cours) sont lues par le Carnet ou sa synchro. Le Carnet ne lit pas
-- cette table et ses routes de synchro ne la touchent pas.
--
-- FERMÉE comme "NoteVersion" (20261207180000_note_version.sql) : RLS sans
-- policy et revoke pour anon et authenticated. Le journal y accède en
-- postgres (bypassrls), tout est borné au userId de la session. Hors du
-- schéma Prisma, lue et écrite en SQL brut, absence tolérée : sans ce
-- fichier, les captures s'affichent comme avant et le bouton « Annoter »
-- répond que l'outil n'est pas encore activé.
--
-- A appliquer par Brice (SQL editor Supabase). Additive, idempotente. Peut
-- être appliquée avant ou après le déploiement.

CREATE TABLE IF NOT EXISTS "CaptureAnnotation" (
  "id" UUID NOT NULL DEFAULT gen_random_uuid(),
  "userId" TEXT NOT NULL,
  "cle" TEXT NOT NULL,
  "src" TEXT NOT NULL,
  "calque" JSONB NOT NULL,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "CaptureAnnotation_pkey" PRIMARY KEY ("id")
);

-- Un seul calque par membre et par capture.
CREATE UNIQUE INDEX IF NOT EXISTS "CaptureAnnotation_userId_cle_key"
  ON "CaptureAnnotation"("userId", "cle");

-- Les privilèges par défaut du schéma public donnent tous les droits à anon et
-- authenticated sur chaque table créée : sans ces lignes, la table naîtrait
-- ouverte à PostgREST.
ALTER TABLE "CaptureAnnotation" ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE "CaptureAnnotation" FROM anon, authenticated;

NOTIFY pgrst, 'reload schema';
