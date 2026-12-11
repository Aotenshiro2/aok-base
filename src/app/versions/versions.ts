// Versions et feuille de route du Journal d'Études.
//
// Même rôle que l'écran « Versions » du Guide du Carnet du Trader : l'archive
// exhaustive de ce qui a changé, mise à jour à chaque palier, pour qu'un membre
// n'ait jamais à retrouver un post pour savoir ce qui a bougé.
// Sources internes : ROADMAP.md (le principe de versionnage par module),
// TODO.md et ETAT.md (les paliers), le git log de master (ce qui est en ligne).
// Ne rien annoncer ici qui ne soit pas livré : aucune date, aucune fonction à
// venir décrite (consigne du 13/11/2026). La feuille de route ne dit que l'ordre
// des modules, déjà décidé le 17/07/2026.
//
// Le numéro affiché suit les espaces du menu : 0.1 Étudier mes notes (clos le
// 31/08/2026), 0.2 Observer les concepts (en cours). À bumper quand Brice juge
// un module exploitable. Tout ce qui sort entre-temps est daté dans l'entrée 0.2,
// même quand ça touche un autre espace (« Mes trades », le 05/11/2026).
//
// À chaque palier livré : une ligne datée en tête de l'entrée en cours, et
// MISE_A_JOUR à la date du jour. Les versions du Carnet vivent dans son Guide :
// ici, seulement la version publiée sur le Chrome Web Store (lue par
// publier_carnet_store.py --etat).
//
// Règle du 08/12/2026 : un commit du Journal cite VERSION_JOURNAL et le monte
// lui-même, avec son entrée ici. Le package.json d'aok-base (dépôt partagé avec
// le bot, la bouée, les lives, Pilotage, le cockpit) n'est la version d'aucune
// app : ne jamais écrire « Journal 0.1.x » d'après lui.
export const VERSION_JOURNAL = '0.2.4'
export const MISE_A_JOUR = '11 décembre 2026'

export type EntreeFeuilleDeRoute = { titre: string; detail: string }
export type EntreeVersion = { version: string; titre: string; quand: string; items: string[] }
export type AppLiee = { titre: string; paragraphes: string[]; lien: { href: string; libelle: string } }

export const FEUILLE_DE_ROUTE: EntreeFeuilleDeRoute[] = [
  {
    titre: 'Un module à la fois, dans l\'ordre du menu',
    detail: 'Après Observer les concepts viennent Relire, Analyser mes données, Pattern Maps, la carte A/B/C-game, le Rituel de séance, puis Documenter mes trades. Ces écrans existent déjà : un module se ferme quand il est assez solide pour être montré à un élève sans s\'excuser.',
  },
  {
    titre: 'Tes retours font bouger l\'ordre',
    detail: 'Ce qui te manque passe devant. Dis-le dans « Aide et idées », dans le menu de ton compte en haut à droite, puis « Il me manque quelque chose ».',
  },
]

export const APPS_LIEES: AppLiee[] = [
  {
    titre: 'Le Carnet du Trader',
    paragraphes: [
      'L\'extension où tu écris pendant ta séance : ton analyse, tes captures, tes trades et ton jugement A/B/C. Chaque note du Carnet arrive ici, dans « Étudier mes notes », et c\'est ici que tu l\'étudies.',
      'C\'est aussi dans le Carnet que tu importes l\'export de ton broker, depuis la 1.8.13 : menu de la roue, puis « Importer mes trades ». Ces trades nourrissent « Mes trades ».',
      'Le Carnet a son propre numéro et son propre historique, dans l\'écran Versions de son Guide. Au 13 novembre 2026, la version publiée sur le Chrome Web Store est la 1.10.0.',
    ],
    lien: {
      href: 'https://chromewebstore.google.com/detail/trading-notes-by-aoknowle/phajegonlmgnjkkfdooedoddnmgpheic',
      libelle: 'Le Carnet sur le Chrome Web Store',
    },
  },
  {
    titre: 'Pilotage',
    paragraphes: [
      'L\'app de pilotage financier du trader : ce que te coûtent tes comptes de trading, relié à tes finances du mois. Les trades que tu importes dans le Carnet y vont aussi, au même endroit.',
      'Pilotage a sa propre page de versions et de feuille de route.',
    ],
    lien: {
      href: 'https://pilotage.aoknowledge.com/versions',
      libelle: 'Les versions de Pilotage',
    },
  },
]

export const HISTORIQUE: EntreeVersion[] = [
  {
    version: '0.2.4',
    titre: 'Relire et analyser',
    quand: '11 décembre 2026',
    items: [
      'Relire : une note que tu as retirée ne revient plus dans ta file de relecture, et le jugement d\'un trade qui n\'est plus dans sa note n\'est plus compté comme à relire.',
      'Analyser mes données : tant que tu as peu de jugements, la page te dit combien de trades noter encore pour que les chiffres tiennent, avec un lien direct vers « Classer mes trades ».',
    ],
  },
  {
    version: '0.2.3',
    titre: 'Étude, cours et backtest',
    quand: '6 et 7 décembre 2026',
    items: [
      'La Vue concepts sur la carte de l\'accueil : un bouton Carte / Concepts à côté du titre. Tes concepts y sont reliés par les notes qu\'ils partagent ; survoler un concept montre ses notes, un clic ouvre sa fiche.',
      'L\'étude de prix, dans le journal du jour : sept blocs, du 3M à l\'Intraday Session, avec une à trois captures et une phrase par bloc. Un bloc peut rester vide.',
      'Mes cours accueille aussi tes formations suivies hors de l\'Académie (YouTube, Skool ou autre) : « Ajouter une formation », puis ses épisodes un par un.',
      'Le devoir de trading, dans Mes cours : la consigne, la vidéo, quatre temps avec leurs captures et le lien TradingView, puis le récit de ton setup.',
      'La série de backtest d\'un concept : une image pour une journée, un verdict court, une variante en 5 min ou en 1 min, et tes verdicts fréquents en un clic. Les captures rejoignent la galerie du concept.',
      'Le rejeu d\'une position, depuis la fiche du trade : tes captures dans l\'ordre du temps, ton état d\'esprit et la qualité du setup.',
      'Le quiz du jour : tes captures, tes phrases, tes concepts et tes notes de cours reviennent à intervalles espacés. Une série de jours, des points et des médailles ; un filtre Tout, Captures ou Notes de cours.',
      'La version du jour : quand tu modifies une note après sa journée, le Journal garde la note telle qu\'elle était ce jour-là. « Voir la version du jour » l\'ouvre, avec l\'historique des modifications dessous.',
      'Annoter une capture : trait libre, flèche, zone, niveau de prix et texte court, à la souris ou au doigt. L\'image n\'est jamais modifiée, et ton dessin se montre ou se cache d\'un bouton.',
      '7 décembre : la carte de l\'accueil ne se vide plus quand tu reviens de la Vue concepts.',
    ],
  },
  {
    version: '0.2.2',
    titre: 'La table d\'étude et tes trades',
    quand: 'du 1er au 4 décembre 2026',
    items: [
      'Le glossaire : un mot qui a plusieurs sens les montre tous côte à côte, et tu choisis le tien. Pour un sigle comme « PP » ou « BB », le Journal te demande une fois ce qu\'il veut dire pour toi ; ta réponse ne vaut que pour toi.',
      '« Classer mes trades » : tes trades qui n\'ont pas encore de note, un à la fois avec sa capture, depuis la lecture d\'une note ou en vue globale. Dans « Mes trades », un bouton te dit combien en attendent.',
      'Quand tu notes un trade, tu coches les concepts en jeu. La page du concept montre ensuite tes trades notés avec lui.',
      'Le Rituel de séance : le cooldown reprend tes trades du jour, à classer sur place, et tes notes C et D avec leur phrase. Le soir, la liste de tes trades du jour, et un bouton pour reprendre tes phrases C et D dans tes erreurs repérées.',
      'Analyser mes données : la section « Quand et combien », tes résultats en R par jour et par heure d\'entrée, sur 30 jours, 90 jours ou un an.',
      '« Où tu butes » : chaque friction ouvre sa séance. « Pas lié » retire la note du concept, et la cause dominante se recalcule.',
      'La fiche d\'un pattern accueille les captures de son déclencheur, prises dans tes notes ou ajoutées par collage ou par fichier.',
      'La carte de l\'accueil : un double-clic ouvre la note dans un panneau à droite, Échap la referme, et le plein écran est à un clic. Le trait que tu tires entre deux notes porte une flèche et change de couleur selon sa cible.',
      'La page d\'un concept : « Mapper » remplace « Relier », et les notes suggérées sont remontées.',
      'La relecture montre les blocs ajoutés après ton tri, en fin de document, et les prix de tes trades sous l\'en-tête de la carte. L\'adresse de l\'image ne s\'affiche plus sous les captures.',
      'Le graphe de tes concepts : un rond par concept, un trait entre deux concepts présents dans une même note. Un clic ouvre la fiche du concept.',
      'Le journal du jour : un calendrier au mois et à la semaine, les marchés que tu as étudiés chaque jour, une case « Complété », et ton analyse top-down d\'un marché rangée de la plus grande unité de temps à la plus petite.',
      'Plus confortable : la page d\'un concept et « Mes trades » s\'ouvrent plus vite, le champ actif se voit de nouveau au clavier, et la note D se lit bien en mode sombre.',
    ],
  },
  {
    version: '0.2.1',
    titre: 'Le glossaire',
    quand: '1er décembre 2026',
    items: [
      'Le glossaire, dans les liens du haut : tous les termes techniques de l\'Académie, de A à Z, avec une petite explication. La recherche trouve aussi les sigles et les noms anglais. Ouvre un terme pour voir les pages du PDF Maîtrise des Marchés et les leçons qui l\'expliquent, quand tu as accès à leur formation.',
      'Quand tu tapes un concept sur le canvas et qu\'il est dans le glossaire, sa définition apparaît sous ta saisie. Rien n\'est ajouté sans ton clic.',
      'Sur la page d\'un concept, la carte « Dans le glossaire » quand son nom y est.',
    ],
  },
  {
    version: '0.2',
    titre: 'Observer les concepts',
    quand: 'en cours depuis le 31 août 2026',
    items: [
      '30 novembre : « Ça te rappelle peut-être… » sur la carte de l\'accueil. Quand tu ouvres ou poses une note, deux ou trois de tes notes qui partagent un concept avec elle te sont proposées ; « Poser à côté » en met une sur la carte, rien ne se fait sans ton clic.',
      '30 novembre : quand tu relies deux notes, le Journal te demande ce qu\'est ce lien (il m\'explique, je l\'ai appliqué, je ne l\'ai pas appliqué, il me contredit, ou autre chose). Tu peux ensuite écrire ce que les deux notes t\'apportent ensemble et le ranger dans un concept.',
      '30 novembre : une note prise pendant une leçon de l\'Académie garde sa leçon. L\'écran « Mes cours » range tes notes sous chaque leçon de tes formations, avec la leçon précédente et la suivante.',
      '30 novembre : la page d\'un concept propose, après tes notes, les formations et les leçons de l\'Académie qui l\'enseignent.',
      '13 novembre : le Journal retrouve sa police. Depuis mars, hors de l\'accueil, il s\'affichait dans la police de secours du navigateur au lieu de la sienne.',
      '6 novembre : la bouée du support s\'appelle désormais « Aide et idées ». Dedans, « Il me manque quelque chose » : dis-nous ce qui te manque ou ce qui coince, avec une capture si tu veux, et ajoute un « Moi aussi » à ce qui est déjà prévu.',
      '6 novembre : quand l\'import d\'un fichier de trades échoue, ou que ton fichier n\'est pas reconnu, le Journal te propose de le dire à l\'équipe. La phrase est déjà écrite, tu la complètes, et rien ne part sans ton « Envoyer ».',
      '5 novembre : « Mes trades », dans « Documenter mes trades ». Tes trades notés dans le Carnet, croisés avec ceux de ton broker : un calendrier du mois, les trades du jour que tu choisis, et pour chacun le chemin de ton stop à ton TP en R, avec ton entrée et tes sorties réelles. Les écarts se lisent en mots : « mieux que prévu », « avant ton TP », « stop dépassé ».',
      '5 novembre : chaque trade a sa fiche, avec « Ouvrir la note » en haut, près de ton grade. Le badge de trade d\'une note mène à sa fiche.',
      '5 novembre : le Guide devient un tutoriel en neuf étapes, en trois temps : noter dans le Carnet, étudier dans le Journal, vérifier avec le broker. À ta première visite, il s\'ouvre en carrousel ; ensuite, il se lit pas à pas, et « Revoir pas à pas » relance le carrousel.',
      '5 novembre : « Actualiser mes notes », en bas de la barre de droite de l\'accueil. La carte ne se recharge plus toute seule pendant que tu travailles : tes nouvelles notes arrivent quand tu cliques, et les cartes déjà posées se mettent à jour avec.',
      '25 septembre : la connexion propose d\'abord un lien reçu par e-mail. Si ton compte a été créé avec Google, il n\'a pas de mot de passe : l\'écran te le dit et te montre le bon chemin, et une inscription avec une adresse déjà connue te renvoie vers la connexion.',
      '24 septembre : la note D. Si tu l\'actives dans le Carnet, un trade noté D (D+, D ou D-) compte partout dans le Journal : relecture, analyse, concepts et brief du mentor. Elle n\'apparaît que si tu l\'utilises. Corrigé au passage : la carte A/B/C-game range aussi les nuances (B+, B-) dans leur lettre.',
      '18 septembre : les « tags auto » du carnet posent aussi des concepts, qui arrivent ici sans que tu aies rien à saisir.',
      '8 septembre : « Importer mes trades », dans Analyser mes données. Dépose l\'export Performance de Tradovate : aperçu, confirmation, zéro doublon si tu redéposes le même fichier, retrait possible. Le brief du mentor lit ces trades en ratios (profit factor en tête, win rate, payoff, par instrument), jamais en montants.',
      '8 septembre : le brief du mentor s\'enrichit. Résultats en R (total, gagnant et perdant moyens, win rate d\'équilibre, R par grade), répartition par jour et par heure d\'entrée, part de A mois par mois, et tes cinq derniers jugements B ou C dans tes mots.',
      '8 septembre : la file de relecture accepte les nuances A+, A-, B+, B-, C+, C-, comme le carnet. Les statistiques comptent toujours par lettre.',
      '3 septembre : te déconnecter ne coupe plus que l\'appareil où tu cliques, et plus toutes tes sessions.',
      '31 août et 1er septembre : « Dans la base », la première marche de la fiche du concept, et deux premières fiches sourcées.',
      '31 août : les 129 étiquettes sont classées en 9 catégories, et chaque concept a sa page : la galerie de tes captures, tes références séance par séance, les concepts voisins. Règle d\'honnêteté des chiffres : jamais de pourcentage sous un seuil, les nombres bruts à la place.',
    ],
  },
  {
    version: '0.1.7',
    titre: 'La passe esthétique',
    quand: '31 août 2026, elle clôt le 0.1',
    items: [
      'La grammaire des traits du canvas : appartenance, filiation et association se lisent d\'un coup d\'oeil.',
      'La carte de relecture passe en deux colonnes, le graphique d\'un côté, ce que tu en avais tiré de l\'autre, avec le bouton « Retravailler ».',
      'Ménage des pages de laboratoire qui ont servi à trancher ces choix.',
    ],
  },
  {
    version: '0.1.6 vers 0.1.7',
    titre: 'L\'entre-deux de l\'été',
    quand: 'juillet et août 2026',
    items: [
      'La bouée du support AOK dans le journal : une IA qui connaît l\'outil répond, et « Parler à un humain » transmet le fil complet (29 août).',
      'Retirer un jugement A/B/C posé par erreur (29 août).',
      'Les sous-dossiers du carnet sont reconnus, sur un niveau de profondeur (28 août).',
      'Le canvas : des traits en courbes animés au survol, huit poignées d\'accroche, une connexion aimantée, changer le côté d\'accroche d\'un trait sans le refaire, et les concepts qui arrivent sur le canvas d\'une note (du 26 juillet au 1er août).',
      'Le journal au téléphone : un écran de lecture dédié, la relecture au pouce, poser un bloc et relier au doigt, la recherche dans les notes (25 juillet).',
      'La connexion au compte Ao Knowledge, le même que sur le site et dans l\'extension (25 juillet).',
      'Un accueil avant connexion, un onboarding en surcouche et un écran de connexion refait (24 juillet).',
    ],
  },
  {
    version: '0.1.6',
    titre: 'La connectique de l\'accueil vers les concepts',
    quand: '23 et 24 juillet 2026',
    items: [
      'Un noeud-concept se pose sur la carte de l\'accueil, et relier une note à ce noeud la tague. Les traits restent visibles après rechargement, un double-clic les nomme.',
    ],
  },
  {
    version: '0.1.5',
    titre: 'Les collections',
    quand: '19 juillet 2026',
    items: [
      'Grouper des notes sur l\'accueil, puis « Mapper » le groupe : un canvas commun qui embarque les blocs de toutes ces notes.',
      'Une note peut vivre dans plusieurs collections ; la collection a son titre et son tiroir de notes.',
      'La relecture des collections, en vue canvas ou en vue document, et la Bibliothèque : l\'inventaire permanent des notes travaillées.',
    ],
  },
  {
    version: '0.1.4',
    titre: 'La syntaxe [[concept]]',
    quand: '18 juillet 2026',
    items: [
      'Dans la barre de saisie, taper [[ ouvre la liste de tes concepts ; chaque [[nom]] relie le bloc au concept, et tu peux créer le concept à la volée.',
    ],
  },
  {
    version: '0.1.3',
    titre: 'Groupes et liens',
    quand: '18 juillet 2026',
    items: [
      'Promouvoir un groupe (le bouton #) crée le concept et tague tout son contenu ; le groupe reste vivant, ce qui y entre ensuite prend le concept.',
    ],
  },
  {
    version: '0.1.2',
    titre: 'Le contrat de données entre le carnet et le journal',
    quand: '17 juillet 2026',
    items: [
      'Une métadonnée n\'est jamais du contenu : elle reste en base mais masquée par défaut. Plus de blocs vides, et le dépôt d\'une note depuis l\'extension ne meurt plus en silence.',
    ],
  },
  {
    version: '0.1.1',
    titre: 'Le poste de travail note',
    quand: '17 juillet 2026',
    items: [
      'Un double-clic sur une carte de l\'accueil ouvre la note, le vrai poste de travail. Les images se zooment dans les panneaux.',
    ],
  },
  {
    version: 'Avant le 0.1',
    titre: 'Les fondations',
    quand: 'd\'octobre 2025 à juillet 2026',
    items: [
      'La capture depuis l\'extension, la synchronisation, le canvas de notes reliées, les concepts, la relecture : le moteur du journal, en bêta ouverte depuis l\'automne 2025.',
      'Le 16 juillet 2026, tous les écrans passent sur le même langage que l\'accueil, et le versionnage par module démarre le lendemain.',
    ],
  },
]
