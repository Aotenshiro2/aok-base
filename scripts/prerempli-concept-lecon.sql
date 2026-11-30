-- Base des cours, étape 2 : pré-remplissage concept -> leçon (préparé le 30/11/2026).
-- À jouer APRÈS la migration 20261201090000_journal_concept_lecon.sql (go de Brice).
-- Rejouable : on conflict do nothing, un lien validé, écarté ou posé par
-- l'équipe n'est jamais touché. Tout lien créé ici est 'propose' : invisible
-- des membres tant que l'équipe ne l'a pas validé.
-- Essai du 30/11 (transaction annulée) : 965 liens, 124 concepts, 416 leçons,
-- dont 393 trouvés par le titre.
with concepts as (
  select distinct lower(btrim(name)) as nom from public."Tag" where length(btrim(name)) >= 3
  union
  select "nomNormalise" from public."ConceptFiche"
), motifs as (
  -- Mot entier dans le titre (« ker » ne doit pas attraper « breaker »).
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
