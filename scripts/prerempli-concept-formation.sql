-- Base des cours : pré-remplissage concept -> formation entière (30/11/2026).
-- À jouer APRÈS la migration 20261201100000_journal_concept_formation.sql.
-- Rejouable : on conflict do nothing, un lien validé, écarté ou posé par
-- l'équipe n'est jamais touché. Tout lien créé ici est 'propose' : invisible
-- des membres tant que l'équipe ne l'a pas validé.
-- Règle : le concept est dans le titre ou le résumé du module ('titre') ET au
-- moins 5 % de ses leçons publiées en parlent (écarte « live club » dans les
-- 580 rediffusions). La règle « part des leçons » seule a été essayée le 30/11 :
-- elle ne remonte que des mots génériques (trade, exemple, niveaux), écartée.
with concepts as (
  select distinct lower(btrim(name)) as nom from public."Tag" where length(btrim(name)) >= 3
  union
  select "nomNormalise" from public."ConceptFiche"
), q as (
  select nom, phraseto_tsquery('aok_fr', nom) as tq from concepts
  where numnode(phraseto_tsquery('aok_fr', nom)) > 0
), par_module as (
  select q.nom, m.id as module_id,
         bool_or(to_tsvector('aok_fr', m.titre || ' ' || coalesce(m.resume, '')) @@ q.tq) as dans_titre,
         count(*) filter (where l.recherche_corps @@ q.tq)::real / count(*) as part,
         count(*) filter (where l.recherche_corps @@ q.tq) as lecons
  from q
  join public.academie_modules m on m.statut = 'publie'
  join public.academie_lecons l on l.module_id = m.id and l.statut = 'publie'
  group by q.nom, m.id
)
insert into public."ConceptFormation" (id, "nomNormalise", "moduleId", origine, statut, trouve, part)
select gen_random_uuid()::text, nom, module_id, 'recherche', 'propose',
       'titre', part
from par_module
where dans_titre and lecons >= 1 and part >= 0.05
on conflict ("nomNormalise", "moduleId") do nothing;
