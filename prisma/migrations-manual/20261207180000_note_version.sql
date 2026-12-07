-- VERSIONS D'UNE NOTE (« erreurs passées », 07/12/2026, mécanique validée par
-- Brice le 07/12) : une note reste modifiable, mais à la première
-- modification faite APRÈS sa journée (heure de Paris), le Journal garde une
-- copie figée de la note telle qu'elle était, la « version du jour ». Les
-- modifications suivantes vont dans un historique simple. Logique dans
-- src/lib/note-versions-pur.ts, accès dans src/lib/note-versions-serveur.ts.
--
-- "NoteVersion" : une ligne = un état de la note (instantané JSON : titre,
--   trades, blocs avec texte, images et ordre, jugements A/B/C).
--   "sorte" = 'jour' (la version du jour, UNE par note, index unique partiel)
--   ou 'modif' (l'historique : l'état juste avant une écriture, seulement s'il
--   a changé, au plus une ligne par note toutes les 10 minutes).
--   "jourNote" = le jour de la note (AAAA-MM-JJ, Paris). "empreinte" = sha256
--   du contenu, pour ne rien garder en double. La note supprimée emporte ses
--   versions (clé étrangère en cascade).
--
-- FERMÉE comme "QuizCarte" (20261207150000_quiz.sql) : RLS sans policy et
-- revoke pour anon et authenticated. Le journal y accède en postgres
-- (bypassrls), tout est borné au userId de la session. Hors du schéma Prisma,
-- lue et écrite en SQL brut, absence tolérée : sans ce fichier, les notes
-- s'enregistrent comme avant et aucune version n'est gardée.
--
-- A appliquer par Brice (SQL editor Supabase). Additive, idempotente. Peut
-- être appliquée avant ou après le déploiement.

CREATE TABLE IF NOT EXISTS "NoteVersion" (
  "id" UUID NOT NULL DEFAULT gen_random_uuid(),
  "noteId" TEXT NOT NULL,
  "userId" TEXT NOT NULL,
  "sorte" TEXT NOT NULL,
  "jourNote" TEXT NOT NULL,
  "contenu" JSONB NOT NULL,
  "empreinte" TEXT NOT NULL,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "NoteVersion_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "NoteVersion_sorte_check" CHECK ("sorte" IN ('jour', 'modif'))
);

-- Une seule version du jour par note.
CREATE UNIQUE INDEX IF NOT EXISTS "NoteVersion_noteId_jour_key"
  ON "NoteVersion"("noteId") WHERE "sorte" = 'jour';
CREATE INDEX IF NOT EXISTS "NoteVersion_noteId_createdAt_idx" ON "NoteVersion"("noteId", "createdAt");
CREATE INDEX IF NOT EXISTS "NoteVersion_userId_idx" ON "NoteVersion"("userId");

DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'NoteVersion_noteId_fkey') THEN
    ALTER TABLE "NoteVersion"
      ADD CONSTRAINT "NoteVersion_noteId_fkey" FOREIGN KEY ("noteId")
      REFERENCES "Note"("id") ON DELETE CASCADE ON UPDATE CASCADE;
  END IF;
END $$;

-- Les privilèges par défaut du schéma public donnent tous les droits à anon et
-- authenticated sur chaque table créée : sans ces lignes, la table naîtrait
-- ouverte à PostgREST.
ALTER TABLE "NoteVersion" ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE "NoteVersion" FROM anon, authenticated;

NOTIFY pgrst, 'reload schema';
