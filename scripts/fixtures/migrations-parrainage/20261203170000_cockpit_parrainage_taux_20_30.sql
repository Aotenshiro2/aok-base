-- ---------------------------------------------------------------------------
-- PARRAINAGE DU LIVE CLUB : TAUX RECORRIGES A 20 / 30 (03/12/2026)
--
-- A appliquer APRES 20261201120000_cockpit_parrainage_taux_mensuel_yes10.sql.
--
-- Decision de Brice du 03/12 (« les commissions d'Alex ne sont pas de 10 a 20
-- mais de 20 a 30, j'ai fait une erreur ») :
-- 1. 20 % de commission par vente, 30 % a partir de la 11e vente DU MOIS.
--    BARBU17 (Alex), 10kONEDAY (Nadege) et SAUCISSON (Fab) passent de 10 et 20
--    a 20 et 30. Le rang reste celui du MOIS (le compte repart a zero chaque
--    mois civil), comme decide le 01/12.
-- 2. YES10 (Adrien, recurrent, 20 %) ne change pas. Les lignes versees (dont
--    celle de Georges, aout) ne changent pas.
-- 3. Les filleuls non recurrents deja notes (a_verser, declaree) sont
--    recalcules : octobre 2 x 19,80 = 39,60, novembre 95,04. Statuts inchanges.
-- 4. La depense « Commissions de parrainage d'octobre » est remise a 39,60,
--    note « Alex 39,60 € (Tom, Sébastien) ».
--
-- Aucun message ne part d'ici : rien n'est ecrit dans les tables d'envoi.
-- Rejouable : chaque update ne touche que ce qui differe.
-- ---------------------------------------------------------------------------

alter table public.cockpit_liveclub_parrains alter column taux_pct set default 20;

alter table public.cockpit_liveclub_parrains alter column taux_palier_pct set default 30;

update public.cockpit_liveclub_parrains
  set taux_pct = 20, taux_palier_pct = 30, maj_le = now()
  where upper(code) in ('BARBU17', '10KONEDAY', 'SAUCISSON')
    and not recurrent
    and (taux_pct <> 20 or taux_palier_pct <> 30);

with r as (
  select fi.filleul_id, fi.montant_paye, p.recurrent, p.taux_pct as t1, p.taux_palier_pct as t2, p.palier,
    row_number() over (
      partition by coalesce(p.parrain_telegram_id::text, lower(p.parrain_pseudo), p.code_id::text), fi.mois
      order by fi.paye_le, fi.cree_le) as rang_mois
  from public.cockpit_liveclub_filleuls fi
  join public.cockpit_liveclub_parrains p on p.code_id = fi.code_id
  where fi.statut in ('a_verser', 'declaree') and fi.paiement = 'premier'
), t as (
  select filleul_id, recurrent, rang_mois,
    case when rang_mois <= palier then t1 else t2 end as taux,
    montant_paye
  from r
)
update public.cockpit_liveclub_filleuls f
  set rang = t.rang_mois, taux_pct = t.taux, commission = round(t.montant_paye * t.taux / 100, 2)
  from t
  where f.filleul_id = t.filleul_id
    and not t.recurrent
    and (f.rang <> t.rang_mois or f.taux_pct <> t.taux or f.commission <> round(t.montant_paye * t.taux / 100, 2));

with parrain as (
  select fi.depense_id, p.parrain, sum(fi.commission) as total,
    string_agg(coalesce(fi.prenom, 'un nouveau membre'), ', ' order by fi.paye_le) as prenoms,
    min(fi.paye_le) as premier
  from public.cockpit_liveclub_filleuls fi
  join public.cockpit_liveclub_parrains p on p.code_id = fi.code_id
  where fi.statut = 'declaree' and fi.depense_id is not null
  group by fi.depense_id, p.parrain
), dep as (
  select depense_id, sum(total) as total,
    string_agg(parrain || ' ' || replace(to_char(total, 'FM999990.00'), '.', ',') || ' € (' || prenoms || ')', ', ' order by premier) as note
  from parrain
  group by depense_id
)
update public.cockpit_depenses d
  set montant = dep.total, note = dep.note
  from dep
  where d.depense_id = dep.depense_id and d.parrainage_mois is not null and d.retire_le is null
    and (d.montant <> dep.total or d.note is distinct from dep.note);
