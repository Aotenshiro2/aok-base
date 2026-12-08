# 🗺️ Roadmap — Journal d'Études

> Réécrit le 17/07/2026 (Brice + Claude). L'ancien roadmap (octobre 2025) décrivait
> un état du code qui n'existe plus — archivé dans l'historique git.

## Le principe de versionnage (décidé le 17/07/2026)

Le numéro de version suit **les espaces du journal** (le dropdown), pas des jalons
abstraits. On travaille un module jusqu'à ce qu'il soit exploitable — « je le montre
à un élève sans m'excuser » — avant de passer au suivant. Chaque patch (0.1.1 →
0.1.2) = une tâche finie et visible à l'écran. Les allers-retours sont permis ;
le numéro affiché correspond au module le plus avancé considéré exploitable.

| Version | Espace | Contenu |
|---|---|---|
| **0.1.x** | Étudier mes notes | ✅ **CLOS le 31/08/2026** — le poste de travail note, jusqu'à la passe esthétique (grammaire des traits, carte de relecture) |
| **0.2.x** | Observer les concepts | ← **EN COURS** depuis le 31/08/2026 — étudier PAR concept : ses notes, ses captures de séance, ses chiffres, et une fiche sourcée. Plan et mesures : `SPEC-second-cerveau.md` §7 à §11, état des lots en tête de `TODO.md` |
| **0.3.x** | Relire | Le deck + la note de relecture auto (le résultat de l'étude de notes — on y jugera l'utilité réelle du mode document) |
| **0.4.x** | Analyser mes données | Les 3 lentilles, affinées avec de vraies données accumulées |
| **0.5.x** | Pattern maps | |
| **0.6.x** | Cartes ABC | |
| **0.7.x** | Rituel de séance | |
| **0.8.x** | Documenter les trades — **phase ALPHA** | Quelques élèves de confiance, feedback réel |
| **0.9.x** | **BÊTA publique** | Onboarding, guide à jour, robustesse multi-utilisateurs |
| **1.0** | **Pricing en place** | Paiement branché — le journal devient un produit |

**Qui porte le numéro (règle du 08/12/2026).** Le numéro du Journal est
`VERSION_JOURNAL` dans `src/app/versions/versions.ts`, celui que la page /versions
affiche. Un commit du Journal cite ce numéro et le monte lui-même, avec son entrée
datée dans `HISTORIQUE` et `MISE_A_JOUR` à la date du jour. Le `package.json`
d'aok-base n'est la version d'AUCUNE app : le dépôt est partagé (Journal, bot du
Live Club, bouée, lives, Pilotage, cockpit). Du 06 au 07/12, des commits l'ont
monté en l'appelant « Journal 0.1.1 » à « 0.1.18 » : ces numéros ne désignent
rien, les livraisons correspondantes sont les 0.2.2 et 0.2.3. Un numéro de module
(0.3, 0.4…) dans un titre de commit désigne le module touché, pas une version.

**Critère de sortie de bêta** : un élève fait le parcours complet — capturer une
séance, la retravailler, la relire, explorer un concept — sans Brice à côté.

## Plan des versions 0.3 à 0.9 (posé le 28/11/2026, à juger par Brice)

Tous ces écrans existent déjà (inventaire du 28/11). Le travail n'est plus de les
créer mais de les RELIER entre eux et à la matière du membre. Règle commune : aucune
nouvelle table avant la bêta, aucun pourcentage sous 10 occurrences.

| Version | Ce qui existe | Ce qui manque | Premier pas sans migration |
|---|---|---|---|
| 0.3 Relire | `/review`, ReviewDeck (re-jugement A/B/C/D, « Retravailler », rappel à 14 jours) | Une seule file pour deux sources (canvas non relus, jugements échus) ; la relecture reste un geste MANUEL (frontière de Brice) | **FAIT le 30/11 (branche)** : sur la carte, les concepts de la note, un clic ouvre leur page. Reste : retirer les relectures orphelines (canvas sans nœud) |
| 0.4 Analyser | `/analytics` : où je perds, calibration note × résultat, progression | Les chiffres en R, jours et heures, déjà calculés pour le brief mentor (`mentorat-brief.ts`) | Une 4e section qui les affiche. Mais le moteur tourne à vide (peu de notations) : la priorité reste de faire monter la matière |
| 0.5 Pattern maps | `/patterns`, fiche d'escalade par aire (avidité, peur, tilt, confiance, discipline) | Aucun lien avec les notes ni les trades | **FAIT le 30/11 (branche)** : « Tes moments à cartographier », ses 12 derniers C/D de cause émotionnelle avec sa phrase et sa note ; « En faire une fiche » crée la fiche avec sa phrase en déclencheur. (Les causes sont technique / connaissance / émotionnel : on ne peut pas les ranger par aire sans que le membre le dise) |
| 0.6 Cartes ABC | `/game`, 3 colonnes nourries des trades notés, « chantier du moment » | Le chantier n'était rappelé nulle part | **FAIT le 28/11 (branche journal-friction)** : le chantier s'affiche en tête du Rituel, un clic ramène à la carte |
| 0.7 Rituel | `/session`, warmup et cooldown, séance préremplie par l'extension | Le rituel ne connaissait pas les notes de la séance | **FAIT le 28/11 (branche journal-friction)** : chaque séance liste les notes du même jour, en lecture seule. Suite : le cooldown qui reprend les C/D du jour |
| 0.8 Mes trades (alpha) | `/journal` : calendrier, file, fiche par trade, « Ouvrir la note » (05/11) | Le retour des élèves de confiance | Lire les retours « Aide et idées » avant de choisir le chantier alpha ; supprimer `/market` (placeholder orphelin) si Brice confirme |
| 0.9 Bêta | `/guide` (9 étapes), OnboardingOverlay, connexion par lien | Overlay plus ancien que le guide ; checklist de secrets (mot de passe Railway dans l'historique git) | **FAIT le 30/11 (branche)** : le dernier écran de l'accueil reprend les trois temps du guide (noter, étudier, vérifier) et mène au guide pas à pas. Reste : la checklist de secrets, qui attend Brice |

Réserve de Brice (28/11) : l'approche définitive pour « consolider un cours dans son
esprit » (concepts, canvas) n'est pas tranchée, et le Carnet et Pilotage ajoutent des
briques en parallèle. Ces pas restent donc petits, réversibles, sur branche.

## La direction du Journal (Brice, 30/11/2026, à relire avant tout chantier 0.1 / 0.2)

Le Journal est le lien entre la prise de notes, les cours suivis, et les concepts
qu'on utilise en tradant et qu'on journalise. Contre la note classique, « plate »
(du texte, des captures, puis une autre note, d'autres captures), il veut des notes
de cours **multidimensionnelles qui s'augmentent** : ce cours parle de ce concept,
cet autre cours aussi, j'ai utilisé ce concept telle journée de trading.

- **Tout ne peut pas arriver sur une même page** : ça crée de la confusion. D'où
  « Étudier mes notes » comme première page.
- **L'image : un bureau, une grande table** avec tous ses cahiers et notes de cours.
  « Ma note du 4 décembre a un lien avec ce que je viens d'apprendre le 25 décembre :
  comment je crée ce lien ? »
- **Un trait ne suffit pas.** Il dit qu'il y a un lien, pas ce qu'est ce lien.
- **Pourquoi** : le formateur imagine un ordre d'apprentissage selon SON cerveau.
  Chaque élève a ses propres besoins et ses connecteurs logiques. L'élève doit
  pouvoir trier et rapprocher cours et informations selon le fonctionnement de son
  cerveau. D'où la mind map à la base de tout.
- **L'insatisfaction** : arriver sur un canvas, c'est beau et ça rend curieux. Mais
  comment aller plus loin, le rendre utile sans le rendre complexe ?
- **La règle** : « Le meilleur service reste simple en apparence et complexe en
  arrière-boutique. »
- **Ce que c'est** : un journal d'études, un cahier de cours qui vit avec son époque
  et toute la puissance que les applications apportent à l'apprentissage. Notion,
  pour lui, n'est qu'une bibliothèque de cahiers sur ordinateur, un cahier classique
  numérisé. Le Journal doit aller plus loin que ça.

### Ses réponses sur la table d'étude (30/11/2026)

- **Granularité du lien** : un peu tout à la fois (note entière ou passage).
- **Nature du lien** : un choix rapide suffit. Ne pas rendre complexe ce qui
  peut rester simple.
- **Le résultat existe déjà** : la fiche par concept, et le cahier personnel que
  l'élève recompose en réordonnant ses blocs (relecture de note). Le chantier
  est de rendre la vision claire et l'usage fluide, pas d'inventer un écran.
- **C'est un cahier de COURS, dans une boucle d'écosystème** : sur l'Académie, le
  Carnet s'ouvre sur le côté de la vidéo pour prendre ses notes ; dans le Journal,
  on rouvre cette note. Le Journal doit aussi lister les cours de l'Académie
  (vu / pas vu, « ce que j'en ai pensé ») et rattacher chaque note du Carnet au
  cours où elle a été prise.
- **Le modèle : 1 + 1 = 3.** L'accord mets-vin appris en restauration : un bon vin
  vaut 1, un bon fromage vaut 1, ensemble ils donnent une expérience nouvelle.
  Rapprocher deux cours doit produire une donnée nouvelle, plus digeste, qui
  ressemble à l'élève. Elle se retient parce qu'il a travaillé : une proposition
  automatique est permise, mais l'élève doit faire un minimum de travail.
- **Utile dès la première note** (la réorganisation existe déjà), à condition
  d'être fluide.
- **Point d'entrée : ouvert** entre la carte entière, le canvas (avec, en bas à
  gauche, les notes du Carnet mises en avant) et une note d'étude. Validés : poser
  l'ancienne note à côté de la nouvelle, désigner le passage, ce qu'on relie
  s'accumule dans la fiche du concept, nourrie par les concepts que le Carnet fait
  ressortir.

**Décision de Brice après la maquette (30/11)** :
- **On entre par le canvas.** C'est le plus intéressant visuellement, il donne envie
  de chercher. Entrer par une note laisse croire qu'il faut d'abord écrire une note.
- **Le Journal n'est pas réservé à l'Académie.** Entrer par un cours de l'Académie
  brimerait la première impression d'un non-membre. Le Journal sert avec n'importe
  quelle formation ; un élève de l'Académie a simplement des fonctions décuplées
  (liste des leçons, vu / pas vu, note rattachée à sa leçon). Le rattachement
  d'une note à son cours doit donc marcher pour toute plateforme (Skool, YouTube,
  autre), l'Académie en étant le cas le plus riche.

**Ce qui existe déjà pour cette boucle (vérifié le 30/11)** :
- Concepts : le Carnet remplit `Note.concepts` à la capture (heuristique DOM ou
  capture IA) ; le Journal en tire des suggestions note → concept que l'élève
  confirme d'un clic (`suggestions-pur.ts`, « Repéré dans tes notes »). La
  « lecture douce par l'IA des blocs et des captures » reste à faire (`TODO.md`).
- Cours : `academie_lecons`, `academie_modules`, `academie_progression` (vu / pas
  vu, 4 états) sont dans la base partagée, et le Journal les lit déjà
  (`/api/academie/*`, `src/lib/academie/`).
- Manque : rattacher une note du Carnet à sa leçon (elle ne garde que
  `sourceUrl`), une page « Mes cours » dans le Journal, et le geste de liaison
  avec son « 3 ». Maquette : https://claude.ai/artifact/JoqEMt6d5uBqaeMTjMEYgQ

## L'état d'esprit de la phase actuelle

La base est solide (« un très beau moteur ») : capture extension → sync →
canvas → concepts → relecture, le tout déployé sur
https://journal-d-etude-beta.vercel.app/. Mais l'exploitabilité n'y est pas :
on est en ~0.1/0.2 dans le nouveau versionnage. La discipline de cette phase :
**pas de nouvelle base avant la bêta** — on branche le moteur aux roues, on
n'ajoute pas de moteur.

Exception assumée : **le pont Edgyx** (logiciel de Geoffrey, hors écosystème).
Événementiel — on avance quand Geoffrey répond. D'abord extension ↔ Edgyx,
éventuellement journal ↔ Edgyx dans un second temps.

⚠️ **Ce que le 0.2 a révélé et qui vaut pour toute la suite (31/08/2026).** Le
moteur tourne, mais **il tourne à vide** : 6 membres taguent, 54 captures sont
reliées sur ~930, 20 notations existent en tout, et 3 membres actifs ne taguent
jamais. Chaque écran qu'on branche est donc honnête et maigre. La conséquence
pour le versionnage : la priorité n'est plus d'ajouter des vues, c'est de faire
monter la MATIÈRE — que les liens se posent sans corvée (lot 3 du
`SPEC-second-cerveau.md`). Un écran de plus sur un stock vide ne rapproche pas
de la bêta.

## Idées à proposer à Brice (rien de décidé ni chiffré)

- **Vue « journal du jour » avec calendrier** (Brice, 04/12/2026, relayé par la
  conversation Carnet) : « un écran comme ça, je l'aurais plus fait dans le
  journal que dans le carnet. Le carnet sert à prendre les informations, le
  journal sert à les documenter et à les parcourir. » Modèle : le journal Notion
  d'Adrien (captures 294785.jpg à 294788.jpg dans
  `D:\6_Societe\Pilotage\Data-Performance\automations\aok-sites\`). Un
  calendrier où chaque jour liste les marchés étudiés (EURUSD, DXY, ES / NQ),
  chacun avec une case « Completed » ; par jour, une analyse top-down en quatre
  pages, de la plus grande UT à la plus petite (3M to 1D, H4 to H1, M30 to M1,
  Snapshot News), un bandeau de couleur par UT avec deux ou trois captures
  TradingView et quelques lignes. Côté Carnet, les captures arrivent déjà
  étiquetées par UT (dist local 1.13.9, rien de publié) : le Journal les
  parcourrait par jour et par marché. À rapprocher de `/journal` (calendrier
  existant, 0.8).

## Vision long terme (inchangée, condensée)

AOKnowledge = écosystème d'apps éducatives (journal, extension Carnet du Trader,
futurs modules) avec auth centralisée (Supabase) et navigation commune. Le
journal est la première brique ; l'intégration écosystème vient après la 1.0.

## Documents liés

- `TODO.md` — le chantier en cours (0.2.x) et les tâches
- `SPEC-second-cerveau.md` — la page concept et le second cerveau. §1-6 = la spec
  d'origine (17/07, écrite sur hypothèses) ; **§7-11 = le plan du 0.2, écrit après
  avoir compté la base le 31/08**. En cas de contradiction entre les deux, §7-11
  fait foi : lui seul repose sur des mesures.
- `apps/carnet-du-trader-extension/TODO.md` — côté extension (Edgyx, mode mentorat, doctrine)

---
**Dernière mise à jour :** 31 août 2026
