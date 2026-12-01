-- Glossaire, V3 (01/12/2026) : rattacher les termes du glossaire aux leçons et
-- formations de l'Académie, par le MÊME circuit que les concepts des membres
-- (prerempli-concept-lecon.sql et prerempli-concept-formation.sql) : liens
-- 'propose' sur la clé nomNormalise, validés ou écartés par l'équipe sur
-- /cours/liens. Rejouable : on conflict do nothing, un lien déjà posé, validé ou
-- écarté n'est jamais touché. Les termes écartés du glossaire sont laissés de côté.
with concepts as (
  select "nomNormalise" as nom from public."GlossaireTerme"
  where statut <> 'ecarte' and length("nomNormalise") >= 3
), motifs as (
  select nom, '\m' || regexp_replace(unaccent(nom), '([.^$*+?()\[\]{}|\\])', '\\\1', 'g') || '\M' as motif
  from concepts
), candidats as (
  select c.nom, l.id as lecon_id,
         (unaccent(lower(l.titre)) ~ c.motif) as dans_titre,
         ts_rank_cd(l.recherche_corps, phraseto_tsquery('aok_fr', c.nom), 1) as score
  from motifs c
  join public.academie_lecons l on l.statut = 'publie'
  join public.academie_modules m on m.id = l.module_id and m.statut = 'publie'
  where numnode(phraseto_tsquery('aok_fr', c.nom)) > 0
    and (unaccent(lower(l.titre)) ~ c.motif
         or ts_rank_cd(l.recherche_corps, phraseto_tsquery('aok_fr', c.nom), 1) >= 0.05)
), classes as (
  select *, row_number() over (partition by nom order by dans_titre desc, score desc) as rang from candidats
)
insert into public."ConceptLecon" (id, "nomNormalise", "leconId", origine, statut, trouve, score)
select gen_random_uuid()::text, nom, lecon_id, 'recherche', 'propose',
       case when dans_titre then 'titre' else 'corps' end, score
from classes where rang <= 12
on conflict ("nomNormalise", "leconId") do nothing;

with concepts as (
  select "nomNormalise" as nom from public."GlossaireTerme"
  where statut <> 'ecarte' and length("nomNormalise") >= 3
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
select gen_random_uuid()::text, nom, module_id, 'recherche', 'propose', 'titre', part
from par_module
where dans_titre and lecons >= 1 and part >= 0.05
on conflict ("nomNormalise", "moduleId") do nothing;
