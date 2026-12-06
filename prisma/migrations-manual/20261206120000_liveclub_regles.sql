-- REGLES DE L'AGENT ELEVES (bot du Live Club, 06/12/2026).
--
-- Le clic « J'ai lu et j'accepte » sous le texte des regles (decision de
-- Brice du 05/12, go du 06/12) : une ligne par compte Telegram et par version
-- du texte (VERSION_REGLES, src/lib/agent-eleve/regles-pur.ts), avec la date
-- du clic. Un texte qui change = une nouvelle version a valider une fois.
--
-- FERMEE comme les autres tables du bot : RLS sans policy et revoke pour anon
-- et authenticated. Le journal y accede en postgres (bypassrls).
-- A APPLIQUER AVANT d'allumer AGENT_ELEVES_ACTIF. Idempotent, additif.

CREATE TABLE IF NOT EXISTS public.cockpit_liveclub_regles (
  telegram_id bigint NOT NULL,
  version text NOT NULL,
  accepte_le timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT cockpit_liveclub_regles_pkey PRIMARY KEY (telegram_id, version)
);

ALTER TABLE public.cockpit_liveclub_regles ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE public.cockpit_liveclub_regles FROM anon, authenticated;

NOTIFY pgrst, 'reload schema';
