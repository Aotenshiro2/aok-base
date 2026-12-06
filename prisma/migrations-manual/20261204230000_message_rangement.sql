-- RANGEMENT DES BLOCS D'UNE NOTE (journal du jour, 04/12/2026).
--
-- Le Carnet (>= 1.13.9) range ses captures d'UT dans la note : chaque bloc
-- porte captureUT, uniteTemps ('4h', 'D'...), etapeRoutine, metadata.ligneUT
-- et la legende (metadata.alt). Le Journal n'en gardait rien (Message ne stocke
-- que content, order, type, extensionMessageId, tradeRef) : une note restauree
-- dans le Carnet depuis le Journal perdait son rangement par UT, et le journal
-- du jour ne pouvait pas ranger le top-down par UT.
--
-- Une colonne jsonb NULLABLE sur "Message", qui garde TOUT ce que le bloc du
-- Carnet porte et que Message n'a pas en colonne, sous la forme exacte envoyee :
-- { captureUT, uniteTemps, etapeRoutine, actionPosition ('ouverture' | 'renfort'
-- | 'partielle' | 'stop' | 'tp' | 'cloture'), auto ('lancement' | 'cloture'),
-- metadata } ; metadata est garde ENTIER (ligneUT, alt, sourceUrl, sourceTitle,
-- dimensions, bloc...) s'il tient en 4 Ko, sinon reduit a ces cles connues.
-- Champ absent = cle absente ; null pour un bloc qui n'a rien de tout cela.
-- (05/12/2026 : liste etendue, meme colonne, le SQL ne change pas.) Les tags
-- du bloc restent dans MessageTag. Pas de nouvelle table. Ecrite par POST /api/notes (src/lib/journal-du-jour-serveur.ts,
-- ecrireRangements), relue par GET /api/notes (restauration du Carnet) et par
-- /api/journal/jour.
--
-- ⚠ La colonne n'est PAS au schema Prisma, volontairement : le code y accede en
-- SQL brut et tolere son absence. Si on l'ajoute un jour au modele Message, le
-- faire APRES avoir applique ce fichier, sinon chaque lecture de Message tombe.
--
-- A appliquer par Brice (SQL editor Supabase). Idempotent, additif, sans
-- verrou long (ADD COLUMN nullable sans defaut).

ALTER TABLE "Message" ADD COLUMN IF NOT EXISTS "rangement" JSONB;

NOTIFY pgrst, 'reload schema';
