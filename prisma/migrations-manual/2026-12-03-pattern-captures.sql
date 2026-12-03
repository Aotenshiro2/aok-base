-- Captures d'une fiche pattern (03/12/2026) : le déclencheur montré, pas
-- seulement écrit. URLs d'images (ses notes ou ses envois sous
-- extension-images/<userId>/patterns/). Additive, sans effet sur l'existant.
ALTER TABLE "Pattern" ADD COLUMN IF NOT EXISTS "captures" TEXT[] NOT NULL DEFAULT '{}';
