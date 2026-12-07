// GENERE par scripts/generer-contenus-melanie.mjs depuis docs/contenus-melanie/*.md,
// docs/contenus-adrien/*.md et docs/sujets/sujets.md : ne pas modifier a la main.
// Module pur, lu par src/lib/contenus-melanie-pur.ts (outil contenus_melanie du bot du Live Club).

export type AuteurContenu = 'melanie' | 'adrien' | 'brice'

export type ContenuMelanie = {
  id: string
  auteur: AuteurContenu
  titre: string
  type: 'video' | 'pdf'
  sujet: string
  date: string
  duree?: string
  pages?: number
  lien: string
  mots: string[]
  resume: string
  points: string[]
}

/** Un sujet traite a plusieurs endroits (docs/sujets/sujets.md) : ses fiches, ses lecons de l'academie, une note si deux sources different. */
export type SujetContenus = {
  nom: string
  mots: string[]
  sources: string[]
  academie?: { titre: string; module: string; lien: string }[]
  note?: string
}

export const CONTENUS_MELANIE: readonly ContenuMelanie[] = [
  {
    "id": "19254",
    "auteur": "melanie",
    "titre": "Trade recap : analyse top-down et trade macro breaker en continuation",
    "type": "video",
    "sujet": "Explication charts.",
    "date": "2026-08-17",
    "duree": "7 min",
    "lien": "https://t.me/c/1930901866/16372/19254",
    "mots": [
      "trade recap",
      "top-down",
      "daily",
      "H12",
      "fair value gap",
      "FVG",
      "IFVG",
      "inversion fair value gap",
      "accumulation manipulation distribution",
      "AMD",
      "minor buy side liquidity",
      "macro breaker",
      "breaker",
      "displacement",
      "RTH gap",
      "stop loss"
    ],
    "resume": "Mélanie fait le récapitulatif d'un trade en commençant par l'analyse top-down, toujours depuis le daily : des hauts presque équivalents, une fair value gap daily où un retracement est possible, puis en H12 une continuation haussière attendue depuis une fair value gap, avec ce qui invaliderait cette idée. Elle explique ensuite la séance : accumulation, manipulation, distribution, retour en premium, et la règle de la New York en continuation de Londres. Elle rappelle que, selon ICT, sans fair value gap ni displacement en M5 on est très certainement en accumulation. Elle montre la mise en place d'une nouvelle séquence (IFVG en M5), son passage en M1 et sa stratégie macro breaker : une nouvelle séquence qui vient délivrer le setup. Elle détaille l'entrée sur la fair value gap qui casse au-dessus du breaker, ce que couvrait son stop loss, la cible sur des hauts équivalents, et compare avec un stop placé sous le breaker.",
    "points": [
      "[00:09] Elle commence toujours ses analyses sur le daily.",
      "[00:51] En H12, l'idée d'achat serait invalidée par des clôtures très agressives sous l'ouverture, ou même sous la mèche, de la bougie qu'elle désigne.",
      "[01:15] Sur le trade : accumulation, manipulation, distribution, puis retour en premium.",
      "[01:31] New York en continuation de Londres : on observe le haut de Londres (formé vers 6 heures) et le bas de New York (vers 10 heures) ; elle dit que c'est mieux si cela se forme entre 5 heures et 7 heures.",
      "[02:08] Elle avait repéré une minor buy side liquidity, de la liquidité acheteuse mineure interne, et attendait un retracement vers elle avant une continuation baissière.",
      "[03:04] ICT dit que s'il n'y a pas de fair value gap ou de displacement en M5, on est très certainement dans une accumulation ; ici, profil de consolidation sans aucune fair value gap en M5.",
      "[03:28] Elle montre la première fair value gap créée en M5 et parle d'une IFVG : c'est la mise en place d'une nouvelle séquence, et c'est là qu'elle passe en M1.",
      "[03:51] La stratégie macro breaker, c'est la mise en place d'une nouvelle séquence qui vient ensuite délivrer le setup.",
      "[05:13] Quand un breaker s'active avec une fair value gap très agressive, on prend en règle générale la fair value gap qui casse au-dessus du breaker, car il y a de grandes chances que le prix ne revienne pas toucher le breaker.",
      "[05:50] Son stop couvrait les 50 % du breaker et plusieurs fair value gaps ; elle visait des hauts parfaitement équivalents.",
      "[06:35] Le trade donne un RR de 2 à 3 ; même avec un stop placé sous le breaker, de manière safe, le RR restait de 2,43."
    ]
  },
  {
    "id": "22269",
    "auteur": "melanie",
    "titre": "Récap de séance : alignement des time frames daily, H1, M5, opening range et macros",
    "type": "video",
    "sujet": "Explication charts.",
    "date": "2026-09-01",
    "duree": "6 min",
    "lien": "https://t.me/c/1930901866/16372/22269",
    "mots": [
      "récap de séance",
      "alignement des time frames",
      "daily",
      "H1",
      "M5",
      "market shift",
      "fair value gap",
      "FVG",
      "inversion fair value gap",
      "IFVG",
      "market maker sell model",
      "order block",
      "OB",
      "opening range pre-market",
      "ORH",
      "macro",
      "low resistance liquidity run"
    ],
    "resume": "Mélanie résume la séance du live pour ceux qui n'ont pas pu y être. Son biais haussier a été invalidé : un market shift en H12 et un retour sous la fair value gap daily l'ont fait passer à la recherche de positions vendeuses. Elle explique l'alignement des time frames : le H1 confirme le daily, puis le M5 confirme le H1, avec le market maker sell model complété. Elle montre une position possible depuis un order block en M5, qu'elle n'a pas prise parce qu'on était hors macro, et explique qu'il faut alors attendre la mise en place d'une nouvelle séquence. Elle s'appuie sur l'opening range pre-market (7h à 7h30) et le first pre-market, puis entre sur l'inversion de la fair value gap qui avait cassé l'opening range high pre-market. Un second trade est montré dans la macro de 7h50, 8h10. Elle conclut que tout cela s'est fait seulement avec l'alignement des time frames, les opening ranges et les macros.",
    "points": [
      "[00:07] Elle était haussière ; un market shift en H12 et un passage sous la fair value gap daily l'ont amenée à chercher plutôt des positions vendeuses.",
      "[00:47] Alignement des time frames : le daily est confirmé par le H1, quand la zone daily est invalidée et que le H1 vient la rejeter.",
      "[01:07] Elle décrit le market maker sell model : consolidation d'origine, première et deuxième expansion, smart money reversal, low risk sell.",
      "[02:01] Le time frame qui confirme le H1, c'est le M5.",
      "[02:07] Une position était possible en M5 sur l'order block, avec SL au-dessus du swing et cible sur la sell side liquidity déterminée avant.",
      "[02:42] Elle ne l'a pas prise parce qu'on était hors macro ; dans ce cas il ne faut jamais s'affoler et attendre qu'une nouvelle séquence se mette en place.",
      "[02:58] On observe l'opening range pre-market, qui se forme entre 7h et 7h30, et le first pre-market, pour chercher un setup de continuation.",
      "[03:26] L'entrée se fait sur l'inversion d'une fair value gap précise : celle qui avait cassé l'opening range high pre-market ; tant qu'elle tenait on était plutôt acheteur, son invalidation a donné la position vendeuse.",
      "[04:03] Son stop couvrait plusieurs zones : un bloc de propulsion, une IFVG et un breaker ; la cible était des bas équivalents.",
      "[04:26] La première position était plus agréable grâce à un low resistance liquidity run.",
      "[04:33] Le second trade se situait dans la macro de 7h50, 8h10, sur une fair value gap qui casse la structure et l'opening range low.",
      "[05:02] Tout cela en utilisant seulement l'alignement des time frames daily, H1, M5, les opening ranges et les macros."
    ]
  },
  {
    "id": "22652",
    "auteur": "melanie",
    "titre": "Trade commenté en direct : bloc de rejet, turtle soup short et bloc de propulsion",
    "type": "video",
    "sujet": "Explication charts.",
    "date": "2026-09-03",
    "duree": "12 min",
    "lien": "https://t.me/c/1930901866/16372/22652",
    "mots": [
      "trade en direct",
      "bloc de rejet",
      "rejection block",
      "turtle soup",
      "bloc de propulsion",
      "propulsion block",
      "order block",
      "OB",
      "fair value gap",
      "FVG",
      "market shift",
      "breaker",
      "TP partiel",
      "trailing stop",
      "pre-market opening range",
      "patience",
      "NFP"
    ],
    "resume": "Mélanie commente un trade short en temps réel, pendant la macro de 9h50. Elle confirme un bloc de rejet, l'espace entre un ancien haut et le nouveau haut, et prend un turtle soup short avec un SL au-dessus et une cible sur des bas équivalents. Elle reconnaît avoir déjà tenté un short en pre-market par impatience alors que les indications (pre-market opening range qui tenait, cycles accumulation, expansion, retracement) disaient que ce n'était pas le moment, et rappelle qu'avant le NFP les marchés sont plus manipulés et qu'il faut plus de patience. Elle explique la lecture d'un order block avec mèche (rester sous les 50 % de la mèche est un signe de faiblesse), la prise d'un TP1 partiel, puis le bloc de propulsion, l'order block le plus puissant, qui permet de déplacer le stop (trail) au-dessus du petit haut. Elle montre la réaction du prix dans le bloc de rejet et clôture sur le prix d'ouverture de 9h30.",
    "points": [
      "[00:00] Elle attend la macro de 50, confirme le bloc de rejet et prend un turtle soup short, SL au-dessus, cible sur les bas équivalents.",
      "[00:42] Le bloc de rejet, c'est tout l'espace entre l'ancien haut et le nouveau haut qui s'est formé.",
      "[00:50] Elle avait déjà tenté un short en pre-market par impatience, alors que le pre-market opening range tenait et que le prix enchaînait accumulation, expansion, retracement.",
      "[02:07] Le jour avant le NFP, les marchés sont un peu plus manipulés que d'habitude : il faut être plus patient.",
      "[02:42] Il vaut mieux attendre que le retournement soit formé plutôt que l'anticiper (impatience de sa part).",
      "[03:25] Elle cherche à laisser le stop sur le point d'invalidation, sans passer à break even trop vite, pour laisser respirer le trade et le marché.",
      "[04:06] Sur un order block avec une mèche, elle prend la bougie entière ; rester sous les 50 % de la mèche indique une faiblesse du prix.",
      "[04:56] Elle sort une partie des contrats sur le TP1 et garde le reste en position.",
      "[05:31] Le bloc de propulsion fait partie de la famille des order blocks et, selon elle, c'est le plus puissant ; ses 50 % devraient être respectés, ce qui permet de déplacer le stop (trail) au-dessus du petit haut.",
      "[07:19] Une fair value gap qui repasse sous la fair value gap H1, un market shift, le breaker et le bloc de propulsion rendent le stop très safe.",
      "[08:10] Le bloc de rejet est une forme d'order block très puissante : les réactions sont en règle générale immédiates et rapides ; elle n'aimerait pas que le prix croque 50 % du bloc.",
      "[10:36] Elle note une fair value gap qui casse la structure, à haute probabilité pour anticiper la continuation baissière.",
      "[11:16] Elle clôture sur le prix d'ouverture de 9h30, parce qu'il y a là un bullish order block qui peut faire réagir le prix à la hausse."
    ]
  },
  {
    "id": "22811",
    "auteur": "melanie",
    "titre": "Core content : les éléments d'un trade, les quatre conditions de marché et leurs outils",
    "type": "video",
    "sujet": "Core content by MELMOM",
    "date": "2026-09-03",
    "duree": "25 min",
    "lien": "https://t.me/c/1930901866/22809/22811",
    "mots": [
      "core content",
      "setup",
      "expansion",
      "retracement",
      "reversal",
      "consolidation",
      "holding pattern",
      "PD array",
      "order block",
      "OB",
      "fair value gap",
      "FVG",
      "liquidity pool",
      "stop run",
      "IPDA"
    ],
    "resume": "Première vidéo de la mini-formation Core Content : Mélanie présente les éléments constitutifs d'un setup de trading, dans une logique de régularité. Un setup repose sur deux conditions : le contexte (la narration, la raison de prendre le trade) et les références de l'institutional order flow (order blocks, fair value gap, pools de liquidité et stop run, niveau d'équilibre). Elle décrit les quatre conditions de marché, expansion, retracement, reversal et consolidation, et associe à chacune un outil : order blocks en expansion, fair value gap en retracement, pools de liquidité en reversal, impulse swing après une consolidation. Elle explique que le marché est toujours dans l'une de ces quatre phases, que tout commence par une consolidation, et qu'il faut attendre la première expansion pour avoir un indice. Elle évoque l'algo (IPDA), des exemples sur graphique en H1 et renvoie aux séries d'ICT.",
    "points": [
      "[00:07] Première vidéo de la mini-formation Core Content : les éléments constitutifs d'un setup de trading, avec l'objectif de la régularité, à condition d'avoir fait le travail d'observation des marchés et d'avoir suivi la formation de Brice et les supports présentés dans le live.",
      "[00:37] Un setup a deux conditions principales. La première est le contexte, la narration : ce qui rend l'idée favorable, et pas simplement ce que dit un indicateur ; il doit y avoir une vraie raison de prendre le trade.",
      "[01:39] Les quatre contextes de marché sont l'expansion, le retracement, le reversal et la consolidation ; le marché est dans l'une de ces quatre conditions. Même pendant une consolidation, il n'y a pas d'absence d'activité : il accumule des ordres.",
      "[02:53] La deuxième condition est la référence de l'institutional order flow : les order blocks, les fair value gap, les pools de liquidité et les stop run, puis le niveau d'équilibre.",
      "[04:41] Avec ces deux caractéristiques, on peut lire le marché en une ou deux secondes pour déterminer dans quelle condition il est. Parfois la conclusion est « hands off » en consolidation, et elle dit que c'est parfaitement valable ; les trois autres conditions donnent des opportunités d'action.",
      "[05:54] Logique à retenir : identifier le contexte de marché, identifier le PD array approprié (order block, fair value gap, liquidity void, liquidity pool, stop run), puis combiner les deux : contexte plus outil ICT donne un potentiel setup.",
      "[06:39] Elle parle de l'algo, l'Interbank Price Delivery Algorithm : environ 90 % des prix sont générés électroniquement par des algorithmes programmés par des humains, donc le marché ne bouge pas complètement au hasard et le prix laisse des indices.",
      "[08:36] Elle conseille, pour mieux comprendre, de regarder les séries précédentes d'ICT, gratuites sur YouTube : Market Maker Series, trading concepts et Sniper Series ; en cas de terme compliqué, on peut lui écrire sur Telegram.",
      "[09:41] Elle appelle consolidation ce qu'ICT nomme holding pattern : le prix évolue dans un range prédéfini, et selon cette approche des ordres s'accumulent des deux côtés. Le marché consolide généralement avant de faire une expansion.",
      "[12:07] Trois questions suffisent : où est le marché maintenant, où va-t-il probablement, d'où vient-il (quelle consolidation juste avant).",
      "[13:38] Tout commence par une consolidation ; des ordres se construisent au-dessus et en dessous du range, et le marché finit par partir. Elle présente la théorie selon laquelle il va chercher la zone avec le plus gros volume d'ordres de liquidité. On ne sait pas toujours le côté à l'avance, donc on attend l'expansion, qui donne le premier indice de direction.",
      "[15:48] Si l'expansion est trop grande pour entrer, ce n'est pas grave : on attend un retracement ou une nouvelle consolidation, sans courir derrière le prix ni vouloir attraper tous les mouvements.",
      "[18:14] Expansion : le prix quitte rapidement un niveau d'équilibre (les 50 %), ce qui montre que les market makers révèlent leur intention ; on y cherche des order blocks près du niveau d'équilibre, par exemple à 50 % de la consolidation.",
      "[19:31] Retracement : le prix revient dans une zone récente, pour établir de la fair value ; on y cherche des fair value gap. Reversal : le prix inverse sa direction après avoir collecté un niveau de stop ; on y cherche des pools de liquidité au-dessus d'un ancien plus haut ou sous un ancien plus bas.",
      "[22:34] Consolidation : on attend une nouvelle expansion, avec un impulse swing qui s'éloigne des 50 % du range, illustré en H1."
    ]
  },
  {
    "id": "24245",
    "auteur": "melanie",
    "titre": "Le market efficiency paradigm : voir la liquidité derrière le prix, phases et temps",
    "type": "video",
    "sujet": "Core content by MELMOM",
    "date": "2026-09-12",
    "duree": "15 min",
    "lien": "https://t.me/c/1930901866/22809/24245",
    "mots": [
      "market efficiency paradigm",
      "liquidité (liquidity)",
      "smart money",
      "retail",
      "stops",
      "consolidation",
      "manipulation",
      "expansion",
      "retracement",
      "reversal",
      "Judas Swing",
      "price delivery algorithm",
      "Asian",
      "Londres (London)",
      "New York",
      "daily range"
    ],
    "resume": "Vidéo courte de Mélanie, enregistrée depuis son PC portable, sur le market efficiency paradigm. Elle explique que le RSI, une trendline ou une moyenne mobile ne font pas bouger le marché, que les traders particuliers sont comme des fourmis face aux éléphants que sont la smart money, qui ont besoin de liquidité pour entrer et sortir. Elle invite à changer de regard : où sont les traders, où sont leurs stops, où est la liquidité, et que fait le prix après l'avoir prise. Elle présente ensuite les phases consolidation, manipulation, expansion, retracement, reversal, puis ajoute le temps (Asian, Londres, New York) comme cadre d'observation et non comme règle. Elle rappelle que le schéma est consolidation puis expansion, et termine par un exercice : observer le daily range.",
    "points": [
      "[02:08] Le RSI, une trendline ou une moyenne mobile ne font pas monter ni descendre le marché : ce sont des outils pour donner un sens au mouvement du prix.",
      "[01:04] Image de la fourmilière : les traders retail sont les fourmis, la smart money (banques, investisseurs) les éléphants, avec des ordres si importants qu'ils ont besoin de liquidité pour entrer et sortir du marché.",
      "[03:07] Quand les traders achètent sur un support, leurs stops sont juste sous le support : cela crée une piscine de liquidité sous ce niveau, que le marché peut venir prendre avant de repartir.",
      "[04:40] Nouveau réflexe pour regarder un graphique : où sont les traders, où sont leurs stops, où est la liquidité, qu'est-ce que le prix vient chercher et que fait-il après l'avoir prise.",
      "[06:39] Pour Mélanie, le market efficiency paradigm n'est pas un nouveau setup ni des indicateurs en plus, c'est un changement de lunettes pour voir la narration derrière le mouvement du prix.",
      "[08:20] Phases décrites : consolidation (le prix accumule de la liquidité, des stops se placent au-dessus des hauts et sous les bas), puis manipulation (faux mouvement, Judas Swing, qui prend des stops et repart dans l'autre sens).",
      "[08:57] Ensuite l'expansion (displacement, énergie du prix), puis le retracement, puis le reversal ; à [09:21] un retracement ne veut pas dire reversal.",
      "[10:04] Elle ajoute le temps, en citant ICT (ces comportements peuvent se retrouver à certains moments de la journée) : très souvent Asian consolidation, Londres manipulation puis expansion, New York expansion, retracement ou reversal ; à [10:28] elle précise que ce n'est pas une règle mais un cadre d'observation.",
      "[11:37] Le schéma à retenir est consolidation puis expansion (pas consolidation puis retracement ou reversal, car le prix n'a encore rien à retracer ni à inverser) ; après l'expansion, retracement ou reversal.",
      "[13:32] Exercice : observer le daily range, avec Asian consolidation, Londres manipulation (Judas Swing), puis New York qui retrace dans la jambe London Low vers London High avant une nouvelle expansion."
    ]
  },
  {
    "id": "24689",
    "auteur": "melanie",
    "titre": "Macro breaker : les macros et les types de breakers, placement du SL, entrées anticipées (vidéo)",
    "type": "video",
    "sujet": "Macro Breaker strat",
    "date": "2026-09-15",
    "duree": "37 min",
    "lien": "https://t.me/c/1930901866/24392/24689",
    "mots": [
      "macro breaker",
      "macro (macros horaires)",
      "breaker",
      "IFVG",
      "FVG",
      "order block (OB)",
      "BPR",
      "reaper",
      "reclaimed breaker (breaker inversé)",
      "silver bullet",
      "stop loss (SL)",
      "entrée anticipée",
      "standard déviation",
      "HTF"
    ],
    "resume": "Première vidéo de la stratégie Macro Breaker, légendée par Mélanie « macro et style de breaker, placement de SL, entrées anticipées ». Elle commence par les concepts : ce qu'est une macro, les macros de manipulation et d'expansion/distribution avec leurs horaires et probabilités, les trois silver bullet de la journée. Elle présente ensuite sept types de breakers, les caractéristiques d'un breaker à haute probabilité (structure HTF, trois jambes, clôture sous ou sur le corps), les entrées agressive et sur retest, puis le placement du stop loss pour chaque type : breaker avec FVG, avec IFVG, avec order block, avec BPR. Elle termine par les entrées dans le reaper, le breaker inversé, les trades tenus plus longtemps sur H4, la formation de quatre bougies et la standard déviation pour projeter les targets. Le PDF est annoncé en fin de vidéo, et le prochain épisode portera sur la structure HTF.",
    "points": [
      "[00:02] Première vidéo de la stratégie Macro Breaker : concept et modèle d'abord, puis le contexte HTF, des exemples et des backtests viendront ensuite.",
      "[00:49] Il y a des macros toutes les demi-heures (la macro de 20 à 40 et la macro de 50 à 10) ; certaines sont à haute probabilité, d'autres non. Le PDF contient les macros à plus haute probabilité.",
      "[02:39] Macros de manipulation citées : 8h20 à 8h40 (ouverture CME, souvent des annonces économiques, souvent un reversal), 9h20 à 9h40 (open du New York Stock Exchange), 10h20 à 10h40 (macro du Silver Bullet), puis 11h20 à 11h40, midi 20 à midi 40, 13h20 à 13h40, 14h20 à 14h40 et 15h15 à 15h45.",
      "[04:12] Macros d'expansion/distribution : en général une continuation après la manipulation précédente (8h50 à 9h10, 9h50 à 10h10, 10h50 à 11h10) ; 15h50 à 16h10 est la settlement macro, dernière macro de la journée, à très forte probabilité ; 11h50 à 12h10 et 12h50 à 13h10 ne sont pas trop traitées. 9h50 à 10h10 fait de la continuation de tendance dans 65% des cas (35% de chances de reversal) ; 10h50 à 11h10 donne 70% de chances de continuation par rapport au mouvement de 10h20 à 10h40. Cela permet d'adapter la taille de risque.",
      "[07:12] Trois silver bullet par jour, heures de New York : Londres 3h à 4h, un de 10h à 11h, un de 14h à 15h ; macros à haute probabilité à l'intérieur : 3h20 à 3h40 et 3h50 à 4h10, 10h20 à 10h40 et 10h50 à 11h10, 14h20 à 14h40 et 14h50 à 15h10.",
      "[08:38] Mélanie annonce sept types de breakers : classique, avec FVG, avec IFVG, avec order block, avec VI sur la troisième jambe, avec liquidity void, et breaker plus BPR, qu'elle décrit comme un des modèles les plus courants.",
      "[10:34] Breaker à haute probabilité (exemple baissier) : on entre dans une zone HTF avec prise de liquidité, puis un haut, un bas, un plus haut (chasse au stop), un plus bas ; jambe du reaper, jambe de manipulation, jambe de confirmation. Pour activer le breaker il faut clôturer en dessous du corps de la bougie (en dessous du swing, c'est encore mieux).",
      "[11:50] Un breaker donne en règle générale « RR22 » (tel que transcrit) pour aller chercher equal high, equal low, FVG non comblés ou zone HTF ; idéalement prise de liquidité juste avant ou au début de la macro, activation, entrée et TP en macro.",
      "[13:44] Deux entrées : l'entrée agressive (dès la clôture de la bougie d'activation, bougie suivante) et l'entrée sur le retest du breaker, décrite comme la plus safe, littéralement sans drawdown. Le SL ne couvre pas seulement la dernière bougie : il va au-dessus du breaker (le corps), ou plus safe au-dessus du swing, car le breaker est l'ensemble des trois bougies.",
      "[17:25] Breaker avec double FVG : on rentre toujours sur la première FVG (celle qui casse la structure) ; le SL couvre le breaker plus la bougie qui a créé la FVG, soit trois PD Array qui protègent l'entrée.",
      "[21:01] Breaker avec IFVG sur la jambe de manipulation : permet une entrée anticipée avant l'activation du breaker, avec SL sous l'IFVG (« très généreux » : sous le bas).",
      "[25:40] Breaker avec order block (order block de continuation ou propulsion block) : en entrant sur le breaker, on peut couvrir très serré l'order block sans être obligé de couvrir le swing ; une entrée anticipée est aussi possible. Breaker avec BPR : formé dans la zone premium de la deuxième et de la troisième jambe ; le corps des bougies doit rester en dessous du BPR.",
      "[29:47] Entrées dans le reaper (théorie avancée, première jambe du breaker) : une FVG inversée par la manipulation puis retraversée devient une reclaimed FVG, décrite comme l'une des entrées les plus puissantes pour anticiper le breaker. Reclaimed breaker : un breaker inversé, comme dans les concepts ICT où l'on utilise une zone dans sa fonction d'origine et inversée.",
      "[33:33] Pour tenir un trade plus longtemps : zone HTF H4 (FVG, implied FVG, volume imbalance), OTE, premium, puis breaker ; objectif H4 possible avec de gros trades de 100, 150, 200 points.",
      "[35:41] Standard déviation sur le swing de la jambe de manipulation pour projeter les targets (1, 1,5, voire 2), de mèche à mèche (la méthode de Mélanie) ou de corps à corps. Formation de quatre bougies dans un PD Array à haute probabilité pour anticiper une accélération du prix."
    ]
  },
  {
    "id": "24691",
    "auteur": "melanie",
    "titre": "Full stratégie Macro Breaker : macros et breakers (PDF)",
    "type": "pdf",
    "sujet": "Macro Breaker strat",
    "date": "2026-09-15",
    "pages": 26,
    "lien": "https://t.me/c/1930901866/24392/24691",
    "mots": [
      "macro breaker",
      "macros haute probabilité",
      "silver bullet",
      "types de breaker",
      "breaker (BRK)",
      "FVG",
      "IFVG",
      "order block (OB)",
      "BPR",
      "reaper",
      "reclaimed breaker",
      "standard déviation"
    ],
    "resume": "PDF de 26 pages publié par Mélanie (signé Mel-Mom-Trader), intitulé « Full stratégie Macro Breaker », publié avec la vidéo du même jour sur le même thème. Il s'agit surtout de schémas et graphiques ; le texte extrait ne contient que des titres de sections : les macros (haute proba, breaker et silver bullet), les types de breaker et leurs caractéristiques, les entrées, des conseils, puis les breakers avec FVG premium, double FVG, IFVG, order block, BPR, les entrées dans le REAPER (théorie avancée), le reclaimed breaker, les breakers en tendance, la formation des bougies et la standard déviation pour projeter des targets.",
    "points": [
      "(p. 1) Titre : « Full stratégie Macro Breaker », signé Mel-Mom-Trader.",
      "(p. 2) Section « Les Macros » ; la page 3 est intitulée « Les Macros Haute Proba » et la page 4 « Les Macros Breaker et silver bullet » (contenu en images).",
      "(p. 5) Section « Les types de breaker » ; les pages 6 à 8 portent sur les caractéristiques du breaker (page 8 : Bullish BRK et Bearish BRK).",
      "(p. 9) « Breaker : les entrées » ; page 10 : « Breaker : conseils ».",
      "(p. 11) « Breaker + FVG premium » ; page 12 : « Double FVG & Breaker » ; page 13 : « Breaker + FVG et double FVG ».",
      "(p. 14) « Breaker et IFVG » ; pages 15 et 16 : « Inversion sur la jambe de manipulation ».",
      "(p. 17) « Breaker + Orderblock » ; page 18 : « bonus utiliser les anciens OB » (MMBM) ; page 19 : bonus, utiliser le vieux OB pour prédire le nouveau PD Array.",
      "(p. 20) « Breaker + BPR » ; pages 21 et 22 : « les entrées dans le REAPER (théorie avancée) ».",
      "(p. 23) « Reclaimed Breaker (breaker inversé) » ; page 24 : « Les breakers en tendance (holder des trades à long terme) ».",
      "(p. 25) « Formation des bougies » ; page 26 : « Ajouter la Standard déviation pour projeter des targets »."
    ]
  },
  {
    "id": "24928",
    "auteur": "melanie",
    "titre": "Macro breaker : emboîter le HTF et le LTF, profils à haute probabilité (vidéo)",
    "type": "video",
    "sujet": "Macro Breaker strat",
    "date": "2026-09-16",
    "duree": "32 min",
    "lien": "https://t.me/c/1930901866/24392/24928",
    "mots": [
      "macro breaker",
      "HTF",
      "LTF",
      "breaker",
      "IFVG",
      "AMD",
      "accumulation manipulation distribution",
      "power of three (PO3)",
      "trendline liquidity",
      "equal high (EQH)",
      "equal low (EQL)",
      "turtle soup",
      "order block (OB)",
      "mitigation block",
      "SMT",
      "Market Maker Buy/Sell Model"
    ],
    "resume": "Deuxième vidéo Macro breaker de Mélanie (légende : « htf a ltf execution. »). Elle montre comment emboîter le HTF avec le LTF et chercher des modèles à haute probabilité fondés sur la création de liquidité et les inversions de fair value gap. Elle part d'un bullish breaker H1 avec création de liquidité short term en low time frame, puis d'un second trade depuis la même zone avec niveaux de cadran. Elle expose le cycle AMD (accumulation, manipulation, distribution, ou power of three) et le profil macro avec zone HTF, equal high ou equal low, turtle soup, IFVG et breaker. Viennent ensuite quatre profils à haute probabilité (numéros 1 à 4), puis les inversions à haute probabilité et les FVG sur un niveau clé (continuation ou inversion), avec des exemples récents. La fin de la transcription est illisible.",
    "points": [
      "[00:07] Objectif de la vidéo : comprendre comment emboîter le HTF avec le LTF et chercher des modèles à haute probabilité avec création de liquidité, ainsi que des inversions de fair value gap à haute probabilité.",
      "[00:33] Premier exemple : un bullish breaker se forme en H1 (un bas, un haut, un plus bas, prise de liquidité, puis clôture au-dessus du corps de la bougie) ; en low time frame, création de liquidité short term avec trendline liquidity et equal high buy side non pris.",
      "[02:39] Sur cet exemple, Mélanie n'a pas placé le SL sous le breaker mais plus serré, car on a déjà accumulé, manipulé et distribué dans l'IFVG et le bas est protégé par un order block ; objectif : 2R pour liquider la buy side, dans la macro silver bullet 10h20, 10h40.",
      "[03:43] Second trade depuis la même zone : on place des niveaux de cadran sur le breaker et on s'attend à une réaction à partir des 50 % ; la liquidation des equal low se fait pendant la macro de 9h20, 9h40.",
      "[05:40] Avec la macro, on s'attend toujours aux trois livraisons du prix, AMD (accumulation, manipulation, distribution), aussi appelé power of three ou PO3 ; il faut une création de liquidité short term des deux côtés (engineering liquidity).",
      "[06:29] En règle générale : accumulation avant la macro, manipulation juste avant ou au début de la macro, distribution pendant la macro.",
      "[09:12] Profil macro : zone HTF en H1 ou H4 (le M15 aussi s'il est à l'intérieur d'une structure H4), avec création d'equal low et d'equal high, manipulation, puis distribution.",
      "[10:27] L'IFVG est la première fair value gap formée dans le mouvement ; si on en a deux, il faut attendre que celle d'après soit inversée ; le breaker vient en dernier lieu. Mélanie présente ce scénario comme le modèle numéro un.",
      "[12:05] Modèle à haute probabilité numéro 2 : il se forme dans la seconde étape de distribution après le Smart Money Reversal d'un Market Maker Buy ou Sell Model ; on cherche accumulation, manipulation, distribution, de préférence dans une macro silver bullet.",
      "[14:28] Elle considère qu'un Market Maker Buy ou Sell Model est complété dès qu'il refait référence aux 50 % de la consolidation d'origine.",
      "[15:15] Dans cette étape, breaker à haute probabilité s'il y a prise de liquidité, ou mitigation block à haute probabilité avec une SMT (ES ou Dow Jones si on trade le NAS ; GBP, USD et DXY si on trade l'euro-USD).",
      "[16:03] Profil à haute probabilité numéro 3 avec trendline liquidity : le modèle qu'elle utilise le plus souvent ; entrée dans la zone HTF avec breaker en macro, cible la trendline liquidity (le haut, ou 2R à partir du breaker).",
      "[19:26] Profil à haute probabilité numéro 4 : le plus difficile à trouver en live selon elle ; fair value gap ou BPR non comblé avec création de liquidité short term juste au-dessus.",
      "[21:15] Inversions à haute probabilité : niveau clé avec prise de liquidité puis inversion de fair value gap ; SL au-dessus du swing ou au-dessus de l'IFVG ; un retracement vers l'IFVG est possible après une entrée agressive.",
      "[27:22] Quand il y a deux fair value gap, il faut attendre que les deux soient invalidées avant d'entrer sur l'IFVG."
    ]
  },
  {
    "id": "24929",
    "auteur": "melanie",
    "titre": "Macro breaker : breaker HTF pour exécution LTF (PDF)",
    "type": "pdf",
    "sujet": "Macro Breaker strat",
    "date": "2026-09-16",
    "pages": 38,
    "lien": "https://t.me/c/1930901866/24392/24929",
    "mots": [
      "macro breaker",
      "breaker",
      "HTF",
      "LTF",
      "profils haute probabilité",
      "turtle soup",
      "IFVG",
      "FVG",
      "niveau clé",
      "prise de liquidité (liq)",
      "reversal",
      "inversion"
    ],
    "resume": "PDF de 38 pages publié par Mélanie (signé Mel-Mom-Trader), qui accompagne la vidéo « htf a ltf macro breaker » du même jour. Il s'agit surtout de schémas et graphiques ; texte : le titre « Breaker HTF pour exécution LTF » répété sur chaque page et des titres de sections (exemple pratique, prise de liq HTF, breaker, reversal, profile macro et structure de marché, profils haute proba 1 à 4, profils d'inversion haute proba 1 et 2, FVG à un niveau clef, inversion avec 2 FVG), avec une seule note écrite, à la page 19, sur le breaker et le MTB avec SMT.",
    "points": [
      "(p. 2) Section « exemple pratique », reprise aux pages 3 à 6 (contenu en images).",
      "(p. 7) Section « prise de liq HTF - Breaker - Reversal », reprise à la page 8.",
      "(p. 9) Section « profile macro et structure de marché ».",
      "(p. 10) Section « profile macro Haute proba 1 », reprise à la page 11.",
      "(p. 12) Section « A+ modèle turtle stup. 1 » (titre tel qu'écrit), reprise aux pages 13 à 15 sous « A+ modèle turtle setup ».",
      "(p. 16) Section « profile haute proba 1 », puis « profile haute proba 2 » aux pages 17 à 20.",
      "(p. 19) Note écrite : « ici on a souvent un breaker high prob, ou un MTB si. SMT » (texte tel qu'extrait).",
      "(p. 21) Section « profile haute proba 3 » (pages 21 à 23), puis « profile haute proba 4 » (pages 24 et 25).",
      "(p. 26) Section « profile d'inversion haute proba 1 », avec la page 27 « retracement vers ifvg ».",
      "(p. 28) Section « profile d'inversion haute proba 2 » (pages 28 et 29), page 30 « quand ça échoue ».",
      "(p. 31) Section « FVG à un niveau clef (continuation ou inversion) » (pages 31 à 34), puis « gestion de l'entrée et du SL » à la page 35.",
      "(p. 36) « FVG qui devient IFVG » (page 36), page 37 « FVG à un niveau clef » et page 38 « inversion avec 2 FVG »."
    ]
  },
  {
    "id": "25273",
    "auteur": "melanie",
    "titre": "Macro breaker : maîtriser le turtle soup (vidéo)",
    "type": "video",
    "sujet": "Macro Breaker strat",
    "date": "2026-09-17",
    "duree": "17 min",
    "lien": "https://t.me/c/1930901866/24392/25273",
    "mots": [
      "macro breaker",
      "turtle soup",
      "PD Array (PDRA)",
      "IFVG",
      "order block (OB)",
      "breaker",
      "bloc de rejet (rejection block)",
      "equal high (EQH)",
      "equal low (EQL)",
      "trendline liquidity",
      "FVG",
      "HTF",
      "LTF",
      "stop loss (SL)",
      "swing protégé",
      "niveaux de cadran"
    ],
    "resume": "Vidéo où Mélanie explique comment maîtriser le turtle soup dans la stratégie Macro breaker, présenté comme la base de tout, avant des vidéos backtest. Elle rappelle que la stratégie donne toujours trois entrées possibles dans une macro. Elle détaille l'anatomie d'un PD Array et les niveaux de cadran (0, 0,25, 0,5, 0,75, 1), les zones où se trouvent les meilleurs turtle soup haussiers et baissiers, la création de liquidité en low time frame, le placement du SL (zone HTF ou 20 à 25 points au-dessus) et l'option d'attendre une confirmation LTF. Elle traite le bloc de rejet (grosse mèche de rejet, deuxième mèche, entrée au troisième retour dedans), puis le turtle soup classique après prise d'equal high ou equal low, et commente des exemples de la semaine (Nasdaq, FVG H4, FVG H1, IFVG H1, breaker).",
    "points": [
      "[00:14] La Macro breaker donne toujours trois entrées possibles : Turtle Soup, IFVG ou Order Block, et le Breaker en dernier lieu ; il faut avoir les risques adaptés aux différents setups.",
      "[00:37] Une fois le turtle soup maîtrisé, qui est « la base de tout », Mélanie annonce une ou deux vidéos backtest et dit que la stratégie sera vue régulièrement en live trading.",
      "[01:25] Pour l'anatomie d'un PD Array, on utilise les niveaux de cadran 0, 0,25, 0,5, 0,75 et 1 ; pour des zones extrêmement grandes (plutôt sur le daily), des huitièmes de cadran, dont les niveaux sont partagés dans le canal Telegram.",
      "[02:07] Scénario haussier : les meilleurs turtle soup se trouvent entre le 1, le 0,75 et le 0,5 ; scénario baissier : entre le 0, le 0,25 et le 0,5.",
      "[02:29] Règle : en low time frame, une création de liquidité à court terme (equal high, trendline liquidity, equal low) juste en dessous d'un PD Array baissier en HTF (H4, H1, M15) ; un PD Array M15 doit être à l'intérieur d'une structure H4.",
      "[03:26] Quand les hauts sont pris et que le prix revient dans le PD Array, c'est l'entrée Turtle Soup ; SL au-dessus de la zone si elle est très grande, sinon 20 à 25 points au-dessus de la zone HTF.",
      "[03:50] Entrer au plus haut du PD Array n'est pas forcément ce qui donne le meilleur ratio, car on ne sait pas encore quand le swing sera protégé.",
      "[04:55] Sur l'exemple Nasdaq, Mélanie couvrirait le haut de la bougie qui a créé le déséquilibre pour un SL très safe, ou au moins les 50 % de la petite mèche pour un SL un peu plus agressif.",
      "[06:23] On peut aussi attendre une confirmation en low time frame (reversal, inversion, fair value gap) pour un stop loss plus court, car le haut est alors protégé.",
      "[07:23] Bloc de rejet : première phase après la prise de liquidité ; longue mèche de rejet, une ou deux petites mèches, deuxième mèche qui revient au 50 ou 0,75 % de la première, et entrée turtle soup au troisième retour dedans, SL sous la première grosse mèche, TP à 2R.",
      "[09:41] Turtle soup classique : equal high ou equal low pris en LTF, avec un FVG ou PD Array HTF juste au-dessus ; entrée valide seulement avec de la trendline liquidity et des equal low comme cible : « si vous n'avez pas de target, vous n'avez pas de trade ».",
      "[11:13] Si une zone H4 fait à elle seule 80 points, on n'ajoute pas 20 ou 25 points de SL, ou on cherche une zone M15 à l'intérieur ; la cible peut être 2R ou 3R sur une liquidité interne, sans viser l'objectif final.",
      "[16:01] Récapitulatif : trois entrées possibles dans une macro, Turtle Soup, IFVG, breaker, ou Turtle Soup, order block, breaker."
    ]
  },
  {
    "id": "25274",
    "auteur": "melanie",
    "titre": "Macro breaker : maîtriser le turtle soup (PDF)",
    "type": "pdf",
    "sujet": "Macro Breaker strat",
    "date": "2026-09-17",
    "pages": 15,
    "lien": "https://t.me/c/1930901866/24392/25274",
    "mots": [
      "macro breaker",
      "turtle soup",
      "PD Array",
      "HTF",
      "LTF",
      "stop loss (SL)",
      "bloc de rejet (rejection block)",
      "equal high (EQH)",
      "Nasdaq",
      "niveaux 0",
      "25 0",
      "5 0",
      "75"
    ],
    "resume": "PDF de 15 pages publié par Mélanie (signé Mel-Mom-Trader), qui accompagne la vidéo « maitriser le turtle soup » du même jour. Il s'agit surtout de schémas et graphiques ; texte : des titres de sections (anatomie d'un PD Array, exemples, bloc de rejet et turtle soup, turtle soup après prise d'EQH, exemples Nasdaq) et une seule page avec du texte explicatif, la page 7, sur le placement du stop loss selon la taille du PD Array en HTF.",
    "points": [
      "(p. 2) Section « l'anatomie d'un PD Array », reprise à la page 3 (contenu en images).",
      "(p. 5) Exemple : entrée HTF, on couvre avec le SL la zone en M15 ; même titre à la page 6.",
      "(p. 7) Exemple : entrée dans une zone HTF avec confirmation LTF.",
      "(p. 7) Avec une petite PD Array sur une HTF (unité de temps supérieure), on peut placer le Stop Loss au-dessus ou en dessous de celle-ci.",
      "(p. 7) Avec une grande PD Array sur une HTF, on attend que le prix montre un rejet au niveau de 0,5 et 0,75 en scénario baissier, ou 0,25 en scénario haussier.",
      "(p. 7) Dans ce cas, le Stop Loss se place au-dessus du plus haut (High) en scénario baissier, ou sous le plus bas (Low) en scénario haussier.",
      "(p. 8) Section « block de rejet et turtle soup », reprise à la page 9.",
      "(p. 10) Section « Turtle soupe après prise de EQH's », reprise aux pages 11 et 12.",
      "(p. 13) Section « Des exemples » sur le Nasdaq, reprise aux pages 14 et 15."
    ]
  },
  {
    "id": "25572",
    "auteur": "melanie",
    "titre": "Core content, vidéo 3 : le market efficiency paradigm et le journal de price action",
    "type": "video",
    "sujet": "Core content by MELMOM",
    "date": "2026-09-19",
    "duree": "42 min",
    "lien": "https://t.me/c/1930901866/22809/25572",
    "mots": [
      "market efficiency paradigm",
      "liquidité (liquidity)",
      "smart money",
      "retail",
      "stop-loss",
      "buy-side liquidity",
      "sell-side liquidity",
      "equal highs",
      "equal lows",
      "previous daily high",
      "previous daily low",
      "journal de price action",
      "daily",
      "H4",
      "H1",
      "M15"
    ],
    "resume": "Troisième vidéo de Mélanie sur le Core Content d'ICT (premier mois du Mentorship 2017), qui clôt le market efficiency paradigm. Elle explique qu'il faut changer de regard sur le marché : au lieu de se demander si le prix monte ou descend, se demander qui est positionné où, où sont les stops et où est la liquidité. Elle oppose la lecture de la foule (support, résistance, indicateurs) à celle de la smart money, centrée sur les ordres, et illustre le poids des banques centrales avec le choc de la Banque nationale suisse du 15 janvier 2015. Elle présente ensuite les quatre comportements du prix (consolidation, expansion, retracement, reversal) et demande de mettre les setups de côté pour tenir un journal quotidien de price action : observer, noter les niveaux, les hauts et bas non revisités, les equal highs et lows, le jour et l'heure, en descendant du daily au H4, au H1 puis au M15.",
    "points": [
      "[00:17] Mélanie présente le troisième enseignement du premier mois du Core Content d'ICT, le Mentorship 2017, et dit que c'est une façon de regarder le marché, plus importante pour elle qu'un setup.",
      "[01:45] Exemple du RSI en survente : au lieu de demander ce que dit l'indicateur, se demander ce que pensent tous les traders qui le regardent ; s'ils achètent tous, ils placent leur stop au même endroit, et cela forme la liquidité.",
      "[03:11] Elle précise qu'il ne s'agit pas d'imaginer quelqu'un qui surveille un stop précis, mais de comprendre où les ordres s'accumulent : autour des anciens hauts et des anciens bas, autour de niveaux que beaucoup de traders surveillent.",
      "[06:30] Dans le modèle présenté par ICT, la smart money porte son attention sur le comportement des participants moins informés, dont les ordres créent la liquidité disponible ; un marché a besoin d'acheteurs et de vendeurs.",
      "[12:02] Le stop d'un vendeur placé au-dessus d'un high déclenche un ordre d'achat : on peut y trouver de la buy-side liquidity, et de la sell-side liquidity sous un low ; à [15:17] elle résume : ancien haut, buy-side liquidity potentielle ; ancien bas, sell-side liquidity potentielle.",
      "[13:02] Cette différence de perception entre la foule et la smart money, avec le même graphique et pas la même lecture, est ce qu'elle appelle le market efficiency paradigm.",
      "[14:47] Sur les banques centrales : influence énorme sur une devise (taux, politique monétaire, liquidité, communication), mais pas de contrôle permanent du prix exact ; à [16:44], exemple du 15 janvier 2015, quand la Banque nationale suisse abandonne son taux plancher de 1,20 franc suisse pour 1 euro.",
      "[18:29] Elle demande de chercher le mécanisme (liquidité, efficacité) plutôt qu'un coupable ; si le prix vient chercher un stop, la bonne question est pourquoi le stop était dans une zone aussi évidente.",
      "[20:21] Le prix ne fait que quatre choses : il consolide, il expand, il retrace ou il reverse ; elle veut qu'on se demande ce que le prix est en train de faire et d'où il vient avant de cliquer sur un setup.",
      "[22:24] Règle de la mini-série : au début, le travail n'est pas de prédire mais d'observer ; elle demande de mettre de côté fair value gap, order blocks, breakers, OTE, SMT et premium discount pour construire d'abord l'oeil.",
      "[23:07] Journal quotidien de price action : screenshots sur plusieurs timeframes, environ 9 à 12 mois sur le daily, environ 3 mois sur le H4, environ 3 semaines sur le H1, environ 3 à 4 jours sur le M15.",
      "[24:42] Preuves à noter : les niveaux d'où le prix est parti vite, les hauts et bas récents pas encore revisités, les hauts et bas trop clean comme les equal highs et equal lows ; elle précise qu'ils ne seront pas forcément pris par le prix.",
      "[26:37] Ajouter le temps (ICT, c'est time and price) : jour de la semaine où se forment le weekly high et le weekly low, kill zone (Londres, New York), et la même chose pour le daily high et le daily low.",
      "[29:40] Méthode : un seul actif, daily d'abord (hauts et bas récents, niveaux de forte réaction), puis H4 (equal highs et lows, displacement), H1, puis M15 avec les previous daily high et low ; elle conseille de séparer analyse et exécution sur des graphiques distincts.",
      "[40:06] Ne pas tomber amoureux de son scénario : l'analyse donne une hypothèse et non une certitude, et il faut pouvoir réévaluer, changer de scénario ou ne pas trader."
    ]
  },
  {
    "id": "25817",
    "auteur": "melanie",
    "titre": "Macro breaker : revue des trades récents, setups et objectif de RR de 2",
    "type": "video",
    "sujet": "Macro Breaker strat",
    "date": "2026-09-21",
    "duree": "6 min",
    "lien": "https://t.me/c/1930901866/24392/25817",
    "mots": [
      "macro breaker",
      "breaker",
      "fair value gap",
      "FVG",
      "IFVG",
      "turtle soup",
      "order block",
      "liquidité",
      "trendline liquidity",
      "equal highs",
      "equal lows",
      "RR de 2",
      "HTF",
      "H1",
      "M15"
    ],
    "resume": "Mélanie explique que ce matin elle n'avait que le trade avec la macro breaker, puis elle fait une revue de plusieurs trades récents pour montrer à quoi ressemblent les setups. Elle rappelle ce qu'on cherche : une création de liquidités avec des hauts ou bas équivalents, un retour dans une zone HTF contenant des equal lows ou de la liquidité, puis l'attente d'une macro et de la création du modèle (breaker, IFVG, turtle soup). Elle passe en revue des longs pris dans une fair value gap en H1 et dans des breakers en M15, le live trading de vendredi, un trade sur un breaker pendant la macro de 14h20, 14h40, et celui du matin avec un IFVG. Dans plusieurs trades elle ne vise qu'un RR de 2 et explique pourquoi elle juge cela utile quand le retournement n'est pas forcément le bon.",
    "points": [
      "[00:24] Elle dit que la macro breaker marche très bien actuellement, avec un long dans une fair value gap en H1, un long dans un breaker en M15 et un long la semaine dernière dans un breaker.",
      "[00:53] Ce qu'on cherche : une création de liquidités avec des hauts ou bas équivalents, un retour dans une zone HTF avec des equal lows ou de la liquidité à l'intérieur, puis on attend une macro et la création du modèle.",
      "[01:19] Premier trade montré : prise de liquidités, clôture au-dessus, breaker, puis entrée.",
      "[01:29] Deuxième trade : un breaker HTF en M15 avec une fair value gap en M15, un trade de continuation de tendance pris sur la dernière minute de la macro, avec un RR de 2 comme objectif.",
      "[01:47] Trade pris pendant le live trading : création de liquidité, equal high et equal low, drop en discount, fair value gap en M15, breaker en H1 ; on attend un modèle de retournement avec turtle soup, IFVG ou breaker. Elle précise qu'on aurait pu chercher le RR de 2.",
      "[02:42] Live trading de vendredi : elle voulait attendre que le prix descende pour acheter, car elle était bullish et préférait trader la tendance ; elle s'attendait à un retour récupérer la trendline liquidity à partir d'une fair value gap en H1.",
      "[03:08] Elle entre pendant la macro de 5h50, 6h10 sur un turtle soup order block en visant seulement un RR de 2 ; elle dit que cela l'a sauvée car le prix a ensuite beaucoup baissé.",
      "[03:36] Retour dans la première M15 de la session asiatique : un HTF breaker to LTF exécution ; un bas, un haut, un plus bas, un plus haut activent le breaker, puis un petit trade en RR de 2 pour aller chercher la trendline liquidity créée en M15.",
      "[04:17] Nouveau breaker avec la même séquence ; elle entre sur la bougie d'après pendant la macro de 14h20, 14h40, SL sous le breaker, objectif RR de 2.",
      "[04:38] Elle admet que c'est un peu ridicule par rapport à l'expansion qui a suivi, mais dit que ce type de trade aide quand on n'a pas forcément raison sur le retournement.",
      "[04:52] Trade du matin : fair value gap en H1 avec equal high et equal low, retour dedans puis mise en place d'un retournement qu'elle juge horrible ; setup avec IFVG à partir d'une fair value gap en M15, dans une tendance fortement haussière, avec des equal lows juste au-dessus et une trendline liquidity.",
      "[05:44] Elle place son SL sous une bougie qu'elle appelle un bloc de propulsion, vise encore un RR de 2, et conclut qu'il faut savoir se contenter de ce qui est assez."
    ]
  },
  {
    "id": "26345",
    "auteur": "melanie",
    "titre": "Macro breaker : suivi d'un long en cours depuis une FVG H1 (vidéo)",
    "type": "video",
    "sujet": "Macro Breaker strat",
    "date": "2026-09-24",
    "duree": "3 min",
    "lien": "https://t.me/c/1930901866/24392/26345",
    "mots": [
      "macro breaker",
      "FVG H1",
      "trendline liquidity",
      "breaker",
      "macro 2h50 3h10",
      "macro 3h20 3h40",
      "add-in",
      "cadran supérieur",
      "stop loss (SL)",
      "2R"
    ],
    "resume": "Courte vidéo de suivi en direct, où Mélanie commente un long macro de 2h50, 3h10 pris depuis une fair value gap H1, qui vise la trendline liquidity et peut-être un retour dans une fair value gap H1 apparue. Elle observe que le prix respecte le cadran supérieur de cette fair value gap H1 et que le breaker vient d'être activé. Elle envisage un add-in à partir du breaker, avec un SL sous la mèche du breaker et un objectif d'environ 2R, puis évoque un add-in en macro 3h20, 3h40. La transcription est approximative, avec un aparté sur sa caméra et une fin parasitée.",
    "points": [
      "[00:00] Mélanie parle d'un long dans la macro de 2h50, 3h10, depuis une fair value gap H1, pour récupérer une trendline liquidity.",
      "[00:45] Elle indique que le breaker vient d'être activé, et que le prix respecte le cadran supérieur de la fair value gap H1.",
      "[01:11] Possibilité d'un add-in dans le trade à partir du breaker, avec le SL sous la mèche du breaker et une cible d'un petit 2R.",
      "[01:35] L'activation du breaker est timide, mais il y a une accumulation dans le cadran supérieur, ce qu'elle juge plutôt bon signe.",
      "[02:25] Add-in en macro de 3h20, 3h40 ; le prix reste dans le cadran supérieur du breaker et commence à en sortir, ce qui lui fait penser que cela va bientôt accélérer."
    ]
  },
  {
    "id": "26716",
    "auteur": "melanie",
    "titre": "Equilibrium, discount et Optimal Trade Entry (OTE) : situer le prix dans son range",
    "type": "video",
    "sujet": "Core content by MELMOM",
    "date": "2026-09-26",
    "duree": "19 min",
    "lien": "https://t.me/c/1930901866/22809/26716",
    "mots": [
      "equilibrium (niveau d'équilibre)",
      "discount",
      "premium",
      "optimal trade entry (OTE)",
      "price range (plage de prix)",
      "swing high",
      "swing low",
      "impulsion (mouvement impulsif)",
      "retracement",
      "Fibonacci (fibo)",
      "50%",
      "0",
      "705",
      "equal highs",
      "turtle soup",
      "stop run"
    ],
    "resume": "Quatrième vidéo d'une série de Mélanie (nouveau module), consacrée à l'équilibre (equilibrium), au discount et à l'Optimal Trade Entry (OTE). Elle insiste sur le fait que le fibo n'a rien de magique et qu'avant une entrée il faut un contexte : pourquoi le prix devrait monter ou descendre. Sur le daily, elle part du dernier point bas et du dernier point haut pour définir un price range, puis déroule la logique : impulsion, swing high, retracement vers les 50% (équilibre), discount en dessous, premium au-dessus. Elle présente ensuite l'OTE entre 0,62 et 0,79, avec un intérêt particulier pour 0,705, en répétant que ces niveaux sont des zones où chercher une confirmation sur les unités de temps inférieures, pas des signaux d'entrée. Elle applique la même logique à la baisse (premium), évoque un stop run avec turtle soup possible, l'alignement daily et H1, et annonce un QCM sur Telegram.",
    "points": [
      "[00:00] Module Equilibrium vs Discount : le niveau d'équilibre (equilibrium) et la manière d'identifier une zone optimale, l'Optimal Trade Entry, pour entrer ou anticiper des entrées. Elle prévient que cela peut sembler simpliste mais que des éléments seront ajoutés progressivement.",
      "[00:52] L'objectif n'est pas d'apprendre à passer un fibo : le fibo n'a rien de magique, et que le prix arrive sur un niveau comme les 50% ne veut pas dire qu'il faut automatiquement acheter ou vendre. Avant de mesurer un mouvement, on doit comprendre ce que le marché est susceptible de chercher et dans quelle direction trader.",
      "[01:22] Si elle pense que le marché va monter, la première question n'est pas ce qu'elle achète mais pourquoi le prix devrait monter. Avant l'entrée, il y a le contexte, et le premier outil du contexte n'est pas un indicateur, c'est le prix (ouverture, clôture, hauts, bas).",
      "[01:40] On commence principalement sur le graphique daily, en comprenant dans quel range on évolue. Termes annoncés pour plus tard : institutional order flow, liquidity, premium discount, displacement, optimal trade entry.",
      "[02:57] Le price range se définit entre le dernier point bas et le dernier point haut marqués ; [03:33] elle cherche d'abord un mouvement impulsif clair : le prix part fortement à la hausse depuis un point bas pour former un point haut (swing impulsif). Une fois le swing formé, elle s'intéresse au retracement, et le mouvement impulsif est pour elle l'indication d'un retour vers le niveau d'équilibre.",
      "[04:36] Le niveau d'équilibre est le 50% du range. Au-dessus des 50% le prix est en premium, en dessous en discount. Avec un contexte haussier, elle ne veut pas courir après le prix tout en haut : elle préfère attendre un retour vers l'équilibre, voire le discount, pour chercher des opportunités d'achat.",
      "[07:06] À 50% du mouvement, on est à la fair value, le juste prix du range ; sous les 50% on entre en discount. Les 50% ne sont pas un signal d'entrée : c'est une zone où chercher une confirmation sur des unités de temps inférieures.",
      "[08:14] Sur les graphiques montrés, après la réaction en discount et l'expansion haussière, le prix va chercher la liquidité des equal highs (sommets quasiment au même niveau). Quand le marché crée un nouveau point bas et un nouveau point haut, elle adapte son price range.",
      "[09:39] Logique à retenir : impulsion haussière, formation du swing high, retracement, équilibrium, discount, réaction potentielle ; ce qu'on cherche à l'intérieur de ces zones pour construire une entrée sera vu plus tard.",
      "[10:06] Optimal Trade Entry (OTE) : après l'impulsion haussière et la formation du swing high, elle attend le retracement, trace son Fibonacci du point bas au point haut de l'impulsion. Dans le discount, elle surveille la zone 0,62 à 0,79, avec un intérêt particulier pour 0,705 (70,5%), niveau central. L'OTE est une zone potentielle d'entrée et non un signal d'entrée : une vraie confirmation se cherche ensuite dans des unités de temps inférieures, avec l'analyse top-down.",
      "[12:00] Exemple sur le gold : le prix accumule un peu sur le niveau d'équilibre, ce qu'elle juge normal, puis vient taper dans les 0,79 (qu'elle appelle un deep discount), et elle montre une réaction sur les 0,705 de l'OTE.",
      "[13:13] Une fois le range daily déterminé, on peut descendre en H1 : le range daily aide, en low time frame, à savoir ce qu'on cherche.",
      "[13:49] Mini-tuto : trouver une impulsion, attendre la formation du swing, tracer le fibo sur le dernier haut et le dernier bas, attendre le retour sur l'équilibre, surveiller la zone OTE (notamment 70,5%), puis chercher la confirmation d'entrée sur l'unité de temps inférieure. Le fibo ne prédit rien, il mesure le range et situe le prix à l'intérieur.",
      "[14:35] Contexte baissier : elle ne veut pas vendre quand le prix est déjà pas cher, mais qu'il revienne en premium (surcoté) pour vendre ; premium ou OTE ne veut pas dire vendre les yeux fermés, ce sont des zones où chercher des confirmations. Si le prix dépasse l'ancien high puis rejette vite vers le bas, cela peut être un stop run, une prise de liquidité et un potentiel setup turtle soup. Ensuite on recommence : nouvelle impulsion, nouveau range, nouveau fibo.",
      "[17:00] Elle indique qu'on pourra ensuite ajouter order blocks, prises de liquidité, breakers, macro, pour construire peu à peu un setup ; [17:09] en résumé : haussier, on cherche à acheter en discount ; baissier, à vendre en premium. Avec l'alignement des timeframes, une zone premium daily peut se chercher de la même façon en H1 pour l'intra-day ; elle conclut en rappelant l'équilibre, le premium discount et les niveaux 0,62, 0,705 et 0,79, et annonce un QCM dans Telegram."
    ]
  },
  {
    "id": "28844",
    "auteur": "melanie",
    "titre": "Macro breaker en cours sur le Nasdaq pendant la dernière macro de Londres",
    "type": "video",
    "sujet": "Explication charts.",
    "date": "2026-10-07",
    "duree": "1 min",
    "lien": "https://t.me/c/1930901866/16372/28844",
    "mots": [
      "macro breaker",
      "Nasdaq",
      "NQ",
      "macro de Londres",
      "fair value gap",
      "FVG",
      "H8",
      "breaker",
      "IFVG",
      "equal highs",
      "hauts équivalents",
      "trendline liquidity",
      "2R",
      "partiel",
      "break even",
      "BE"
    ],
    "resume": "Courte vidéo où Mélanie montre une macro breaker en cours sur le Nasdaq, dans la macro de 3h50, 4h10, la dernière macro de Londres. Le prix est dans une fair value gap H8, avec la mise en place d'une nouvelle séquence (petite prise de liquidité et fort rejet) et un breaker en S30. Elle dit qu'une entrée sur un breaker mieux formé, avec IFVG et SL sous le breaker, aurait été meilleure et moins risquée. Elle vise des hauts équivalents et de la trendline liquidity, avec un objectif de 2R, et rappelle qu'avec la macro breaker elle cherche en règle générale des full TP à 2R.",
    "points": [
      "[00:05] Macro breaker en cours sur le Nasdaq, dans la macro de 3h50, 4h10, la dernière macro de Londres.",
      "[00:12] Le prix est dans une fair value gap H8 ; mise en place d'une nouvelle séquence avec petite prise de liquidité et fort rejet.",
      "[00:28] Un breaker en S30 ; une entrée sur un breaker plus propre avec IFVG, SL sous le breaker, aurait été meilleure et beaucoup moins risquée.",
      "[00:46] Cible : des hauts équivalents et de la trendline liquidity, pour un objectif de 2R.",
      "[01:03] Une accélération serait l'occasion de prendre un partiel et de passer à break even.",
      "[01:12] Dans la macro breaker, en règle générale, elle cherche des full TP à 2R."
    ]
  },
  {
    "id": "28938",
    "auteur": "melanie",
    "titre": "La liquidité : buy side et sell side, High Resistance et Low Resistance Liquidity Run (HRLR, LRLR)",
    "type": "video",
    "sujet": "Core content by MELMOM",
    "date": "2026-10-07",
    "duree": "14 min",
    "lien": "https://t.me/c/1930901866/22809/28938",
    "mots": [
      "liquidité (liquidity)",
      "buy side liquidity (BSL)",
      "sell side liquidity (SSL)",
      "swing high",
      "swing low",
      "High Resistance Liquidity Run (HRLR)",
      "Low Resistance Liquidity Run (LRLR)",
      "livraison du prix",
      "retracement",
      "expansion",
      "market maker model",
      "chemin de moindre résistance"
    ],
    "resume": "Vidéo de Mélanie qui reprend les bases avant de parler de stratégie : comprendre la liquidité. Elle définit la liquidité comme des ordres disponibles sur le marché, cherchée au-dessus des hauts (buy side liquidity) et sous les bas (sell side liquidity), et demande de voir la liquidité plutôt que de simples hauts et bas. Elle explique ensuite qu'une liquidité existante n'est pas forcément atteinte tout de suite : elle oppose le High Resistance Liquidity Run (HRLR), chemin encombré de structures à traverser, au Low Resistance Liquidity Run (LRLR), cible de liquidité avec très peu d'obstacles, avec plusieurs schémas dans les deux sens. Elle dit qu'un HRLR donne souvent naissance à un LRLR et conclut que l'objectif est d'identifier la liquidité qui se trouve dans le chemin de moindre résistance du prix.",
    "points": [
      "[00:10] La liquidité représente des ordres disponibles sur le marché ; dans la lecture ICT, on la cherche au-dessus des hauts et en dessous des bas.",
      "[00:35] Au-dessus d'un haut : le stop d'un vendeur déclenche un ordre d'achat, donc buy side liquidity ; sous un bas : les positions des acheteurs sont clôturées par des ordres de vente, donc sell side liquidity (à partir de [00:46]).",
      "[01:15] Consigne : ne plus voir seulement des hauts et des bas mais la liquidité potentielle au-dessus et en dessous ; l'existence de liquidité ne veut pas dire que le prix y va tout de suite.",
      "[02:09] Avant de viser une liquidité lointaine, regarder tout ce qu'il y a entre le prix et elle : anciens hauts, anciens bas, beaucoup de price action à traverser.",
      "[03:57] High Resistance Liquidity Run : livraison du prix à haute résistance, le marché prend un bas, remonte, reprend un petit bas, remonte ; souvent dans les phases de retracement ou de contre-tendance ; à [04:11] elle dit que cela donne souvent naissance à une livraison de prix à faible résistance.",
      "[04:29] Image de l'autoroute avec 10 péages et des travaux pour le HRLR ; le prix peut tout traverser avec une grosse force d'expansion ou une volatilité comme un FOMC ou un NFP, mais ce n'est généralement pas le chemin à privilégier.",
      "[05:18] Low Resistance Liquidity Run (LRLR) : l'inverse, une cible de liquidité avec très peu d'obstacles, le prix monte très vite ; à [07:47] la différence se retient ainsi : HRLR route encombrée, LRLR autoroute du soleil.",
      "[08:09] L'autoroute ne dure pas éternellement : une prise de liquidité puis un échec sur l'ancien haut ou bas peut donner naissance à un LRLR, et cela aide à savoir quand arrêter de chercher le même type de mouvement.",
      "[11:48] Répété : un HRLR donne très souvent naissance à un LRLR, et le principe fonctionne dans les deux sens (marché haussier ou baissier).",
      "[12:17] Conclusion : se demander non seulement où est la liquidité mais quel est le chemin le plus facile pour l'atteindre ; très souvent le LRLR est une manipulation ou un trade dans le sens de la tendance, le HRLR le retracement ou la consolidation, et l'objectif est d'identifier la liquidité dans le chemin de moindre résistance du prix (lien liquidité, structure, sélection des targets)."
    ]
  },
  {
    "id": "29620",
    "auteur": "melanie",
    "titre": "Macro breaker : éviter un stop loss grâce à la macro (exemple H1)",
    "type": "video",
    "sujet": "Macro Breaker strat",
    "date": "2026-10-12",
    "duree": "1 min",
    "lien": "https://t.me/c/1930901866/24392/29620",
    "mots": [
      "macro breaker",
      "breaker",
      "macro",
      "fair value gap (FVG)",
      "H1",
      "volume balance",
      "bloc de suspension",
      "swing low",
      "prise de liquidité",
      "RR",
      "faux breaker"
    ],
    "resume": "Courte vidéo de Mélanie sur la stratégie macro breaker : elle montre sur un exemple comment éviter un stop loss grâce à la macro. Elle part d'un fair value gap H1 avec volume balance et déséquilibre, qu'elle appelle aussi un bloc de suspension, dans lequel un swing low prend de la liquidité avant un petit retracement. Un premier trade activé hors macro, à 3h12, échoue : elle se méfie des breakers activés hors macro, souvent de faux breakers. Dans la macro de 3h20 à 3h40, une nouvelle prise de liquidité remet une séquence en place, un tout petit breaker est activé avec un RR de 2 visé, et le RR de 2 est touché en 4 minutes. Elle renvoie au lien en bio pour plus d'infos.",
    "points": [
      "[00:00] Objectif de la vidéo : voir comment éviter un SL grâce à la macro, sur la macro breaker.",
      "[00:03] Contexte : un fair value gap H1 avec volume balance et déséquilibre, qu'elle appelle aussi un bloc de suspension ; un swing low à l'intérieur prend de la liquidité, puis un petit retracement.",
      "[00:25] Le premier trade a été activé hors macro, à 3h12 ; elle se méfie toujours des breakers activés hors macro car ce sont souvent de faux breakers qui ont tendance à échouer, ce qui s'est passé ici.",
      "[00:40] Dans la macro de 3h20 à 3h40, nouvelle prise de liquidité et nouvelle séquence ; activation d'un tout petit breaker avec un bas, un haut, un plus bas, un plus haut.",
      "[00:53] Elle vise un RR de 2 et couvre quand même la bougie parce que le breaker est très petit ; le RR de 2 a été touché en 4 minutes."
    ]
  },
  {
    "id": "30365",
    "auteur": "melanie",
    "titre": "Core content : impulse swings et market protraction, la dimension du temps",
    "type": "video",
    "sujet": "Core content by MELMOM",
    "date": "2026-10-15",
    "duree": "26 min",
    "lien": "https://t.me/c/1930901866/22809/30365",
    "mots": [
      "core content",
      "impulse swing",
      "market protraction",
      "Judas Swing",
      "midnight open",
      "prix d'ouverture de minuit",
      "New York Open",
      "liquidité",
      "liquidity",
      "premium",
      "discount",
      "OTE",
      "fibo",
      "confluences",
      "confirmation"
    ],
    "resume": "Vidéo du Core Content où Mélanie explique deux concepts de la méthodologie ICT qui se ressemblent mais diffèrent : les impulse swings (mouvements directionnels du prix entre un haut et un bas, à n'importe quel moment) et la market protraction (une impulsion liée à un horaire précis, interprétée comme une possible fausse impulsion avant un mouvement opposé). Elle présente les trois repères horaires surveillés (20 heures pour l'Asie, minuit pour Londres, 7 heures pour New York), le Judas Swing, le rôle de la liquidité (sans liquidité, pas de trade ni de setup), puis la combinaison avec le fibo : premium et discount, zone OTE entre 0,62 et 0,79, 0,705. Elle termine par les confluences, les confirmations, l'invalidation et le risque maîtrisé, avec des exemples sur graphique. Elle dit que l'explication reprend la logique et les interprétations des cours d'ICT, aussi dans son mentorat 2017.",
    "points": [
      "[00:09] Les deux concepts présentés sont les impulse price swings et la market protraction, deux notions hyper importantes dans la méthodologie ICT, qui se ressemblent mais ont une différence fondamentale.",
      "[01:21] Le marché ne se déplace jamais en ligne droite : il monte, descend, remonte. Chaque déplacement directionnel entre un haut et un bas constitue un swing de prix, ou impulse swing.",
      "[03:01] La market protraction est un mouvement impulsif qui apparaît à un moment précis de la journée. ICT l'interprète comme une potentielle fausse impulsion, destinée à attirer les traders dans une direction erronée avant que le marché parte dans l'autre sens.",
      "[03:26] Exemple : si le contexte est baissier et que le marché pourrait chercher la liquidité sous d'anciens bas, le prix peut d'abord monter et inciter à acheter, avant de reprendre sa baisse. Si le contexte est haussier, c'est l'inverse.",
      "[04:49] Un mouvement à cet horaire ne garantit ni une manipulation ni un retournement : il donne un scénario à surveiller, à confirmer avec le contexte de marché.",
      "[05:03] Repères à noter sur le graphique : le prix d'ouverture de minuit et le New York Open à 7 heures. Dans l'approche ICT, on surveille trois périodes sur les 24 heures, car on associe le prix avec le temps.",
      "[06:27] Première période : l'ouverture asiatique, avec minuit GMT, qui correspond à 20 heures à New York. On y accorde un peu moins d'importance. Deuxième période : la session de Londres, avec l'open de minuit comme repère et une attention particulière après 4 heures GMT.",
      "[08:43] Le Judas Swing est un mouvement trompeur observé autour de certaines ouvertures de session, qui précède un déplacement dans la direction opposée : on ne suit pas automatiquement la première impulsion.",
      "[09:14] Troisième période : la session de New York, avec le repère de 7 heures du matin, car on traite les indices américains. On surveille les mouvements impulsifs après 7 heures, à l'approche de l'ouverture américaine ; en contexte baissier, une manipulation au-dessus de l'ouverture de 7 heures peut précéder la reprise de la baisse.",
      "[10:43] Différence : un impulse swing est un déplacement directionnel entre deux points, à n'importe quelle heure, qui sert à lire la structure. La market protraction est une impulsion interprétée selon son horaire et son rôle. Toutes les market protractions sont des mouvements impulsifs, mais tous les mouvements impulsifs ne sont pas des market protractions.",
      "[12:48] Sans liquidité à aller chercher, une fausse impulsion n'a aucun sens : dans l'approche ICT, on regarde les zones de concentration des ordres stop (trendline liquidity, equal high, equal low). Les swings utilisés sont basés sur le temps, par exemple entre minuit et minuit.",
      "[17:16] Il faut combiner ces mouvements impulsifs avec le fibo : on regarde l'heure, le dernier mouvement impulsif, les zones de retracement et le premium discount, dans un marché haussier comme baissier.",
      "[19:56] Rappel : sans liquidité, pas de trade ; sans liquidité opposée (anciens hauts ou bas, equal high, equal low, trendline liquidity, fair value gap non comblés), pas de setup. Les confluences associent biais directionnel, structure, horaire, liquidité et phase de retracement ; le concept est fractal et fonctionne sur toutes les timeframes.",
      "[20:25] Avec le fibo : au-dessus des 50 % on est en premium, en dessous en discount, avec des niveaux OTE entre 0,62 et 0,79 et une importance particulière pour 0,705. Elle dit avoir vu une belle réaction sur le 0,705 du fibo dans le live trading du matin.",
      "[21:20] Une fois les confluences réunies, on attend les confirmations (une réaction du prix et un signal structurel cohérent) avant d'envisager une entrée, puis on définit une invalidation et un risque maîtrisé. Elle précise qu'aucun scénario ne garantit le mouvement attendu, et rattache l'explication au mentorat 2017 d'ICT."
    ]
  },
  {
    "id": "30387",
    "auteur": "melanie",
    "titre": "Core content mois 1 : lectures ICT 2017, éléments d'un trade et routine d'analyse",
    "type": "pdf",
    "sujet": "Core content by MELMOM",
    "date": "2026-10-15",
    "pages": 36,
    "lien": "https://t.me/c/1930901866/22809/30387",
    "mots": [
      "ICT 2017",
      "expansion",
      "retracement",
      "reversal",
      "consolidation",
      "order block",
      "OB",
      "FVG",
      "Fair Value Gap",
      "liquidity void",
      "equilibrium",
      "OTE",
      "DRT",
      "liquidity run",
      "impulse swing",
      "killzone",
      "journal"
    ],
    "resume": "PDF « Core content mois 1 » publié par Mélanie (signé Mel-Mom-Trader), qui reprend les lectures ICT 2017 (titre de chaque page). Il présente les éléments d'un trade : le contexte (expansion, retracement, reversal, consolidation) et les points de référence de l'order flow institutionnel (order blocks, FVG et liquidity voids, pools de liquidité et stop runs, equilibrium). Pour chaque contexte, le texte dit ce que c'est, son importance et ce qu'on cherche sur le prix. Suivent un focus sur le journal de price action, la routine d'analyse Daily, H4, H1, M15, puis Equilibrium vs discount avec l'OTE et le DRT, la liquidité (high et low resistance liquidity run) et les swings impulsifs. Beaucoup de pages sont des schémas avec seulement un titre.",
    "points": [
      "(p. 2) Éléments d'un trade : A. contexte (expansion, retracement, reversal, consolidation) ; B. points de référence de l'order flow institutionnel (order blocks, FVG et liquidity voids, pools de liquidité et stop runs, equilibrium).",
      "(p. 5) Expansion : le prix évolue rapidement à partir d'un niveau d'Equilibrium. Cela indique que les Market Makers sont disposés à révéler leur intention ; on cherche l'Order Block laissé au niveau ou près de l'Equilibrium.",
      "(p. 7) Retracement : le prix revient à l'intérieur de la zone de prix récemment créée. On recherche les Fair Value Gaps (FVG) et les Liquidity Voids.",
      "(p. 9) Reversal : le prix évolue dans la direction opposée. Cela indique que les Market Makers ont déclenché un niveau de stops ; on cherche les pools de liquidité juste au-dessus d'un ancien plus haut ou juste en dessous d'un ancien plus bas.",
      "(p. 11) Consolidation : le prix évolue dans une range définie, les ordres s'accumulent des deux côtés, on s'attend à une nouvelle Expansion à court terme. On cherche l'impulse swing qui s'éloigne de l'Equilibrium, au milieu de la range.",
      "(p. 15) Focus : créer un journal quotidien de price action avec Daily sur 9 à 12 mois, H4 environ 3 mois, H1 environ 3 semaines, M15 environ 3 à 4 jours.",
      "(p. 15) Ne pas chercher à prédire : noter les mouvements rapides, les highs et lows non revisités, les Clean Highs et Clean Lows (EQH, EQL), le jour du Weekly High et Weekly Low avec la Killzone, le Daily High et Low chaque jour, et faire des screenshots avant et après la session.",
      "(p. 16) Objectif : Observer, Journaliser, Répéter, Acquérir de l'expérience, Comprendre.",
      "(p. 21) Routine : Daily contexte général, H4 niveaux importants, H1 structure intermédiaire, M15 les 3-4 derniers jours et PDH/PD. Le but au début n'est pas de prédire parfaitement mais d'accumuler des observations pour reconnaître les comportements qui se répètent.",
      "(p. 22) Sections en schémas : Equilibrium vs discount, ajout de l'OTE, DRT Daily, DRT H1 dans ton daily OTE (p. 26), seulement des titres.",
      "(p. 28) Section liquidité : high resistance liquidity run, low resistance liquidity run, low vs high resistance (p. 32), seulement des titres.",
      "(p. 33) Swings impulsifs et protraction de marché : manip minuit et NY (p. 34), DRT sur les impulse swings (p. 35), seulement des titres."
    ]
  },
  {
    "id": "30572",
    "auteur": "melanie",
    "titre": "Macro breaker commentée : contexte H1, range en M1 et entrée sur le breaker",
    "type": "video",
    "sujet": "Explication charts.",
    "date": "2026-10-16",
    "duree": "5 min",
    "lien": "https://t.me/c/1930901866/16372/30572",
    "mots": [
      "macro breaker",
      "H1",
      "M1",
      "déviation standard",
      "standard deviation",
      "fair value gap",
      "FVG",
      "IFVG",
      "order block",
      "OB",
      "equal highs",
      "equal lows",
      "SMT",
      "ES",
      "turtle soup",
      "breaker",
      "volume imbalance",
      "partiel",
      "2R"
    ],
    "resume": "Mélanie commente une position macro breaker. Elle repart du H1 : pour elle, le bas de la semaine est formé et une séquence haussière se met en place ; on mesure la dernière jambe d'impulsion baissière en H1 pour viser entre 1,27 et 1,68 de déviation standard. Elle relève une fair value gap H1, des hauts équivalents et un order block H1, une bonne zone pour une continuation acheteuse. En M1, elle voit un range avec equal high et equal low, de la fair value gap non comblée en dessous, et une SMT avec l'ES à surveiller. Elle explique que si le prix met en place un breaker et une fair value gap, on n'aura pas l'entrée turtle soup mais une autre entrée. Elle entre, un peu en anticipation du breaker mais avec une IFVG, vise 2R, prend un partiel et lit un volume imbalance comme une force du prix.",
    "points": [
      "[00:13] Pour elle, le bas de la semaine a été formé et une séquence haussière se met en place.",
      "[00:20] On mesure la dernière jambe d'impulsion baissière en H1 ; la cible se situe entre 1,27 et 1,68 de déviation standard.",
      "[00:28] Fair value gap H1, hauts équivalents et order block H1 : une bonne zone de continuation acheteuse.",
      "[00:45] En M1 : un range avec equal high et equal low, de la fair value gap non comblée juste en dessous.",
      "[01:00] Point de vigilance : une SMT avec l'ES sur les bas.",
      "[01:08] Si le prix met en place un breaker et une fair value gap, on n'aura pas l'entrée turtle soup, mais on prendra une autre entrée ; ce n'est pas grave.",
      "[02:03] La stratégie vise du RR 2.",
      "[02:12] Elle a un peu anticipé l'entrée sur le breaker, mais il y avait l'IFVG, donc l'entrée restait justifiée.",
      "[02:52] Elle prend un partiel.",
      "[04:15] Un petit volume imbalance est une indication de force de la part du prix."
    ]
  },
  {
    "id": "30611",
    "auteur": "melanie",
    "titre": "Macro breaker à l'ouverture de New York : IFVG, bloc de rejet et bloc de propulsion",
    "type": "video",
    "sujet": "Explication charts.",
    "date": "2026-10-16",
    "duree": "6 min",
    "lien": "https://t.me/c/1930901866/16372/30611",
    "mots": [
      "macro breaker",
      "New York open",
      "ouverture de New York",
      "IFVG",
      "H4",
      "trendline liquidity",
      "equal highs",
      "volume imbalance",
      "breaker",
      "turtle soup",
      "bloc de rejet",
      "rejection block",
      "bloc de propulsion",
      "propulsion block",
      "New York opening price",
      "stop loss",
      "break even"
    ],
    "resume": "Mélanie commente en direct une position macro breaker à l'ouverture de New York. Elle part d'une IFVG en H4, d'une prise de liquidité et de beaucoup de trendline liquidity, puis d'une manipulation sous la bougie d'ouverture et d'un échec sur la prise des bas. Elle attend la nouvelle séquence (IFVG, peut-être breaker), en macro, avec des targets à la hausse sur des equal highs. Elle cherche plutôt des full TP à 2R, et dit qu'un trade précédent a fini à break even, que cela fait partie du jeu. Une fois l'IFVG validée, elle raccourcit son stop. Elle explique pourquoi une entrée sur un breaker oblige à couvrir la fair value gap en dessous, puis décrit le bloc de propulsion : une bougie qui retrace dans l'order block d'origine et dont les 50 % devraient être respectés. Le TP est atteint.",
    "points": [
      "[00:00] Contexte : une IFVG en H4, une prise de liquidité et beaucoup de trendline liquidity.",
      "[00:18] À l'ouverture de New York, le prix manipule sous la bougie d'ouverture puis échoue à prendre les bas.",
      "[00:42] On attend la nouvelle séquence avec IFVG, peut-être le breaker ; les equal highs donnent des targets à la hausse ; on est en macro.",
      "[01:03] En macro breaker, elle cherche plutôt des full TP à 2R.",
      "[01:18] Un trade précédent avait fait plus de 50 % de sa position puis a fini à break even : on ne peut pas avoir raison à tous les coups.",
      "[01:52] L'IFVG validée, elle raccourcit son stop loss sous le bas qui vient de se marquer.",
      "[02:45] Des hauts équivalents juste sous un petit volume imbalance lui donnent confiance pour rester dans le trade.",
      "[03:10] Entrée turtle soup dans le bloc de rejet ; rester au-dessus de ses 50 % est une bonne réaction.",
      "[03:58] Une fair value gap qui casse le New York opening price à la hausse devrait être une fair value gap à haute probabilité pour envoyer le prix en haut.",
      "[04:17] Si on entre sur un breaker avec une fair value gap en dessous, on est obligé de couvrir cette fair value gap pour avoir un stop loss assez safe.",
      "[04:53] Le bloc de propulsion : une bougie qui a retracé dans l'order block d'origine, très sensible, qui devrait offrir une accélération imminente ; ses 50 % devraient être respectés.",
      "[05:12] Avec de grosses mèches en haut et en bas, elle prend la bougie dans son intégralité ; sinon on peut ne prendre que le corps.",
      "[05:36] L'idéal : le prix touche les 50 %, mèche dessus sans clôturer dedans, puis ressort et accélère."
    ]
  },
  {
    "id": "30828",
    "auteur": "melanie",
    "titre": "Biais weekly sur le Nasdaq : lecture du weekly au H4 et points d'invalidation",
    "type": "video",
    "sujet": "Explication charts.",
    "date": "2026-10-18",
    "duree": "9 min",
    "lien": "https://t.me/c/1930901866/16372/30828",
    "mots": [
      "biais weekly",
      "weekly bias",
      "Nasdaq",
      "NQ",
      "IFVG",
      "inversion fair value gap",
      "weekly open",
      "monthly open",
      "AMD",
      "previous weekly high",
      "previous weekly low",
      "consequent encroachment",
      "CE",
      "H12",
      "institutional order flow entry drill",
      "order block",
      "OB",
      "market maker sell model",
      "invalidation"
    ],
    "resume": "Mélanie présente son biais weekly sur le Nasdaq pour la semaine du 18 octobre 2026 (analyse datée). Le biais long de la semaine précédente est invalidé : une inversion de fair value gap en weekly devrait servir de résistance. Elle explique pourquoi rester sous le weekly open, et sous le monthly open après un AMD monthly (ouverture, manipulation, prise de l'ATH, distribution), confirme plutôt des targets baissières. Les previous weekly high et low sont des niveaux de support et résistance, parce que les institutions tradent sur ces high time frames. Elle utilise les cadrans d'une mèche, explique l'intérêt du H12 (il coupe la bougie daily en deux), une structure H12 (market shift, fair value gap, institutional order flow entry drill, order block à haute probabilité) et un grand market maker model en H4. Elle donne ce qui invaliderait le biais et conclut : c'est bien d'avoir un biais, mieux de ne pas se marier avec.",
    "points": [
      "[00:19] Le biais long de la semaine précédente est invalidé ; une inversion de fair value gap en weekly devrait faire office de résistance.",
      "[01:18] Ne jamais réussir à passer au-dessus du weekly open en début de semaine est une bonne indication de faiblesse et de continuation baissière.",
      "[01:43] AMD monthly : ouverture, manipulation, prise de l'ATH, distribution ; tant qu'on est sous le monthly open, cela confirme plutôt des targets baissières.",
      "[02:29] Les previous weekly high et low sont des niveaux de support et résistance, parce que les institutions tradent sur ces high time frames : ce sont de gros niveaux de liquidité.",
      "[03:12] En daily : manipulation au-dessus du monthly open, distribution, fair value gap qui casse la structure, donc fair value gap à haute probabilité pour la continuation baissière.",
      "[03:51] Quand ça baisse, la vélocité du mouvement est beaucoup plus rapide que quand ça monte.",
      "[04:12] Elle utilise les cadrans d'une mèche comme niveaux de support et résistance ; pour confirmer les shorts, le prix resterait sous les 50 % de la mèche.",
      "[05:20] Le H12 est intéressant parce qu'il divise la bougie daily en deux.",
      "[05:37] En H12 : market shift, fair value gap qui casse la structure, institutional order flow entry drill, puis un order block à haute probabilité parce qu'une fair value gap a déjà été rééquilibrée avant.",
      "[06:36] Avec un biais baissier, lundi et mardi peuvent accumuler ou monter un peu et créer de la liquidité, avant une baisse agressive mercredi, jeudi, vendredi.",
      "[06:54] Invalidation du biais short : une clôture agressive au-dessus des 50 % de la mèche ; invalidation totale avec un market shift et une ouverture de déséquilibre qui relancent une séquence haussière.",
      "[07:25] Une fair value gap avec un swing laisse deux choses à faire au prix : combler le déséquilibre et prendre la liquidité.",
      "[07:54] En H4, un grand market maker model : consolidation d'origine, expansions et consolidations successives, smart money reversal.",
      "[08:46] C'est bien d'avoir un biais, c'est mieux de ne pas se marier avec, de ne pas être têtu et de s'adapter aux conditions de marché."
    ]
  },
  {
    "id": "31204",
    "auteur": "melanie",
    "titre": "Macro breaker : un trade commenté en direct, entrée sur IFVG pendant la macro de 4h20, 4h40",
    "type": "video",
    "sujet": "Macro Breaker strat",
    "date": "2026-10-21",
    "duree": "2 min",
    "lien": "https://t.me/c/1930901866/24392/31204",
    "mots": [
      "macro breaker",
      "macro",
      "fair value gap",
      "FVG",
      "IFVG",
      "inverse fair value gap",
      "breaker",
      "premium",
      "liquidité",
      "equal lows",
      "stop loss",
      "SL",
      "H1"
    ],
    "resume": "Courte vidéo où Mélanie commente un trade macro breaker en cours. Le contexte : une fair value gap en H1, un retracement dans un premium, puis une prise de la liquidité créée juste sous cette FVG H1. Elle montre une première entrée possible pendant la macro de 3h50, 4h10, qu'elle n'a pas eue, en précisant qu'à l'endroit montré on était hors macro et qu'elle ne l'aurait donc pas prise. Elle entre sur la deuxième occasion, pendant la macro de 4h20, 4h40 : début de macro, manipulation haussière, puis IFVG, et elle entre dès l'IFVG. Elle vise 2R, avec un SL qui couvre le haut de l'IFVG, le breaker et les fair value gaps ; elle relève des equal lows et une tendance baissière. Le trade est ensuite clôturé.",
    "points": [
      "[00:08] Contexte : une fair value gap en H1, un retracement dans un premium, puis une prise de la liquidité créée juste en dessous de cette FVG H1.",
      "[00:26] Une première entrée se présentait pendant la macro de 3h50, 4h10 ; elle ne l'a pas eue.",
      "[00:36] Elle explique qu'à cet endroit on était hors macro, donc qu'elle ne l'aurait pas pris.",
      "[00:39] Deuxième entrée pendant la macro de 4h20, 4h40 : début de la macro, manipulation haussière, puis IFVG ; elle entre dès que l'IFVG est là.",
      "[00:57] Objectif : 2R.",
      "[01:01] Le SL couvre le haut de l'IFVG, le breaker et toutes les fair value gaps de la zone ; elle le juge assez safe. Elle relève aussi des equal lows et une tendance baissière.",
      "[01:39] Le trade est clôturé après une livraison du prix qu'elle qualifie de très belle."
    ]
  },
  {
    "id": "31809",
    "auteur": "melanie",
    "titre": "Biais de la semaine : Nasdaq et S&P 500, TGIF, consequent encroachment et invalidation",
    "type": "video",
    "sujet": "Explication charts.",
    "date": "2026-10-26",
    "duree": "8 min",
    "lien": "https://t.me/c/1930901866/16372/31809",
    "mots": [
      "biais de la semaine",
      "weekly bias",
      "Nasdaq",
      "NQ",
      "S&P 500",
      "ES",
      "SMT",
      "TGIF",
      "weekly range",
      "volume imbalance",
      "IFVG",
      "previous weekly low",
      "consequent encroachment",
      "CE",
      "mean threshold",
      "bearish order block",
      "OB",
      "market maker sell model",
      "sell side liquidity",
      "tendance saisonnière",
      "invalidation"
    ],
    "resume": "Mélanie présente son biais de la semaine du 26 octobre 2026 (analyse datée) en comparant le Nasdaq et le S&P 500 : pas de SMT ici, les deux actifs ayant pris le même bas. Elle explique le TGIF : le vendredi, on s'attend en règle générale à un retracement dans les 20 à 30 % du weekly range de la semaine. Elle lit un volume imbalance comme une faiblesse du prix et attend que l'IFVG weekly fasse résistance, en direction du previous weekly low. Elle précise le vocabulaire ICT : les 50 % d'une mèche s'appellent le consequent encroachment (CE), les 50 % d'un order block le mean threshold. En daily elle relève un bearish order block et un petit market maker sell model complété, en H12 une structure order block, market shift, tout en notant qu'on est à contresens de la tendance saisonnière. Elle explique pourquoi le marché vient souvent rejouer l'atténuation des ordres sous un ancien bas, et donne ce qui invaliderait le biais.",
    "points": [
      "[00:09] Elle compare le Nasdaq et le S&P 500 ; pas forcément de SMT ici, parce que les deux ont pris le même bas.",
      "[00:51] Le vendredi, on s'attend en règle générale à un retracement dans les 20 à 30 % du weekly range : c'est ce qu'on appelle le TGIF.",
      "[01:14] Un volume imbalance est plutôt une indication de faiblesse du prix.",
      "[01:41] Elle s'attend à ce que l'IFVG weekly fasse résistance, puis à une baisse en direction du previous weekly low.",
      "[03:02] Les 50 % d'une mèche s'appellent le CE, consequent encroachment ; les 50 % d'un order block, le mean threshold.",
      "[03:38] En daily, un bearish order block s'est formé dans la continuation d'un market shift.",
      "[03:59] Elle rappelle qu'on est à contresens de la tendance saisonnière, mais que graphiquement on est baissier.",
      "[04:16] Un petit market maker sell model vient d'être complété.",
      "[04:32] Tant que le déséquilibre daily tient, on va en direction du previous daily low et des objectifs déterminés.",
      "[04:45] Une clôture au-dessus du niveau qu'elle indique invaliderait le biais baissier.",
      "[05:11] En H12 : order block, prise de liquidité, nouvelle séquence, market shift, order block : plutôt de la baisse.",
      "[05:46] Quand le prix accélère sous un ancien bas, il déclenche les stop loss des acheteurs et les ordres des breakout traders ; le marché revient souvent les obliger à sortir ou à passer à break even avant de continuer vers les targets.",
      "[06:29] Le prix n'est pas forcément obligé de revenir dans la zone qu'elle montre ; on peut regarder comment le prix réagit dans la fair value gap qui casse la structure.",
      "[07:22] Pour savoir ce qui invaliderait l'idée de trade, elle repasse sur le daily et regarde comment le marché se comporte."
    ]
  },
  {
    "id": "31816",
    "auteur": "melanie",
    "titre": "Macro breaker : revue des top positions de la semaine, du lundi au vendredi",
    "type": "video",
    "sujet": "Macro Breaker strat",
    "date": "2026-10-26",
    "duree": "19 min",
    "lien": "https://t.me/c/1930901866/24392/31816",
    "mots": [
      "macro breaker",
      "macro",
      "breaker",
      "bearish breaker",
      "IFVG",
      "fair value gap",
      "FVG",
      "turtle soup",
      "equal lows",
      "equal highs",
      "market shift",
      "new week opening gap",
      "NWOG",
      "trendline liquidity",
      "range"
    ],
    "resume": "Mélanie passe en revue, jour par jour, les top positions de la semaine précédente avec la macro breaker, du lundi au vendredi, en les montrant sur le graphique (H1 et M15). Elle répète le même schéma : une structure en H1 (fair value gap, new week opening gap, market shift), puis en M15 des equal lows, des equal highs ou de la trendline liquidity, et une entrée pendant une macro, par exemple sur IFVG, sur breaker ou en turtle soup. Le SL couvre le breaker ou la fair value gap, et la cible est 2R, vers les targets HTF. Elle insiste sur le fait que le but n'est pas de chercher du 9R mais du 2R régulièrement. Elle montre aussi des entrées hors macro qu'on ne prend pas, des trades qu'elle n'a pas pu prendre, et un vendredi où il y avait peu de positions. Elle conclut sur ce qu'il faut observer : la structure H1, puis en M15 où se trouvent les equal lows, equal highs et la trendline liquidity.",
    "points": [
      "[00:00] Revue des top positions de la semaine précédente avec la macro breaker.",
      "[01:10] Lundi, en M15 : activation d'un bearish breaker, qu'elle appelle zone d'intérêt, avec plusieurs possibilités d'entrée.",
      "[01:54] Lundi : entrée possible avec IFVG pendant la macro ; sortie en couvrant un petit déséquilibre, objectif 2R. Une autre entrée était possible sur un nouveau 1, 2, 3.",
      "[02:43] Le but n'est pas d'aller chercher du 9R, c'est de chercher du 2R régulièrement.",
      "[05:35] Mardi, ouverture de New York : après une grosse trendline liquidity, trade pendant la macro de 8h20, 8h40, qu'elle décrit comme à forte probabilité pour un retournement : entrée longue sur l'IFVG, 2R vers les targets HTF.",
      "[06:44] Mardi, second trade : on attend la structure en H1, avec un market shift et une ouverture de déséquilibre ; en M15, des equal highs créent un range à l'intérieur de la structure H1.",
      "[08:02] Mardi : la macro de 15h50, 16h10 avait fait un modèle d'achat, pour ceux qui tradent la PM, avec 2R touchés assez rapidement.",
      "[08:31] Toujours observer ses zones en H1 et où se trouve sa liquidité en low time frame.",
      "[09:00] Mercredi : nouvelle structure en H1 (market shift, ouverture de déséquilibre, prise de liquidité), puis equal lows en M15, dans la macro de retournement de Londres de 3h20, 3h40.",
      "[09:43] Mercredi : un turtle soup à 3h48 avec le SL au-dessus, qu'elle trouve peu agréable à placer ; elle propose plutôt la macro de 4h20, 4h40, avec entrée turtle soup et cible 2R vers les targets.",
      "[10:47] Pour prendre 2R, pas besoin d'avoir raison sur toute la direction du marché.",
      "[12:20] Jeudi : equal highs et equal lows forment un range ; macro de 9h50, 10h10 vers les equal lows ; entrée sur le breaker, avec le SL qui couvre le breaker et la fair value gap, et 2R atteints avant la première target HTF. Elle dit qu'on n'a pas besoin de trader jusque-là.",
      "[14:46] Vendredi : peu de positions. Elle évoque un order block en H1 et un retour dans le retracement de 20 à 30 % du weekly range, en macro, en précisant que ce sont des positions plus compliquées.",
      "[16:17] Vendredi : un petit breaker en macro avec fair value gap ; l'entrée hors macro n'est pas à prendre ; turtle soup sur les equal lows en couvrant le breaker pour viser 2R, ou entrée de continuation sur un breaker, toujours en macro.",
      "[18:05] Ce qu'on cherche en général : une structure H1 (IOF, fair value gap, new week opening gap), puis en M15 les equal lows, equal highs ou la trendline liquidity qui serviront de target."
    ]
  },
  {
    "id": "33432",
    "auteur": "melanie",
    "titre": "Core content mois 2 : RR vs win rate et alignement des timeframes (daily, H1, M5)",
    "type": "video",
    "sujet": "Core content by MELMOM",
    "date": "2026-11-01",
    "duree": "12 min",
    "lien": "https://t.me/c/1930901866/22809/33432",
    "mots": [
      "risk ratio (RR)",
      "win rate (taux de réussite)",
      "alignement des timeframes (timeframe alignment)",
      "HTF",
      "LTF",
      "order block (OB)",
      "bullish order block",
      "turtle soup",
      "rejection block (bloc de rejet)",
      "equal highs",
      "equal lows",
      "trendline liquidity",
      "FVG",
      "BPR"
    ],
    "resume": "Vidéo de Mélanie sur le Core Content, mois 2 du Mentorship ICT en version raccourcie. Elle commence par le lien entre RR et win rate : pour être rentable, il faut connaître ce qu'on gagne par rapport à ce qu'on risque et son taux de réussite, et les suivre dans son journaling. Elle introduit ensuite pour la première fois l'alignement des timeframes : les unités de temps supérieures priment, les niveaux HTF se reportent sur les petites unités pour affiner l'entrée, resserrer le stop loss et améliorer le ratio gain/risque. Elle l'illustre avec un exemple d'ICT de 2016 sur l'AUD USD (daily vers H1), puis sur graphique avec un order block haussier daily travaillé en H1, et un cas baissier où le H1 s'aligne avec le M5. Elle montre des entrées en turtle soup dans un bloc de rejet, avec des cibles en equal highs, trendline liquidity ou Asian Low, et des RR de 2, 3 ou plus.",
    "points": [
      "[00:08] RR vs win rate : pour être rentable, il faut savoir combien on gagne par rapport à combien on risque par position, et son taux de réussite ; cela permet de savoir s'il faut augmenter le taux de réussite ou le RR, à observer dans le journaling.",
      "[00:48] Première introduction de l'alignement des timeframes, pour structurer un trade à faible risque.",
      "[01:01] On sélectionne les setups sur les unités de temps supérieures : les timeframes parents ont raison sur les timeframes enfants ; les niveaux HTF sont plus importants car les institutions tradent plutôt le daily, le weekly, le monthly.",
      "[01:32] On cherche des niveaux de prix alignés avec le flux d'ordre institutionnel (order flow) en daily ou weekly, et les setups HTF se forment plus lentement, ce qui laisse le temps de planifier.",
      "[02:12] Pour réduire le risque : l'unité supérieure influence d'abord davantage le prix ; tout est fractal, donc on reporte les niveaux HTF sur les graphiques LTF pour affiner les niveaux, avoir une confirmation supplémentaire et placer des stop loss plus serrés.",
      "[03:07] Exemple donné par ICT en 2016 sur l'AUD USD, avec alignement daily, H1 et M5 : un order block haussier daily, comparé au modèle Macro Breaker (liquidation des equal lows, retour dans une zone HTF, puis recherche de la trendline liquidity ou des equal highs). Niveau retenu : 0.7512.",
      "[04:05] En H1, le prix prend les equal lows, revient toucher 0.7512 et forme un bloc de rejet ; entrées turtle soup long dans ce bloc pour aller chercher la trendline liquidity vue en daily, qui apparaît en H1 sous forme d'equal highs.",
      "[05:00] Sur graphique : prise de liquidité et bullish order block, qui peut être une bougie ou un ensemble de bougies ; elle le prend ici parce qu'il y a un BPR (balance price range), un range de prix équilibré avec des alternances sell side et buy side.",
      "[06:25] Une fois la bougie clôturée, le swing est validé et le bloc de rejet est validé ; de l'autre côté il y a de nombreux equal highs, qui forment en daily une trendline liquidity.",
      "[07:09] Entrée : turtle soup long dans le bloc de rejet, cible les premiers equal highs ; un RR de 5 a été atteint, mais on peut viser 2 ou 3 ; le SL reste le même car le niveau d'invalidation est le même ; elle note qu'elle n'a utilisé que deux concepts.",
      "[08:09] Cas baissier : le H1 s'aligne avec le M5. Bearish order block et fair value gap en H1 (breakout d'une consolidation) ; en M5, bloc de rejet, short possible à partir de la bougie suivante, première cible l'Asian Low et la trendline liquidity.",
      "[09:24] Si l'entrée turtle soup est ratée, on peut shorter sur l'impulsion baissière, au-dessus du 50 %, avec le SL au-dessus du haut ; 2,75 R en visant seulement l'Asian Low.",
      "[10:19] Nouvelle séquence dans la même zone, avec seulement le H1 et le M5 : fair value gap, short, avec un SL placé à l'endroit qu'elle montre à l'écran, car il y a eu prise de liquidité (ce point devient un swing à long terme, l'autre un intermédiaire) ; cibles de 2R ou 3R, des 3R atteints assez vite.",
      "[11:09] Conclusion : première introduction avec daily, H1 et M5, sans surcompliquer pour l'instant."
    ]
  },
  {
    "id": "36",
    "auteur": "melanie",
    "titre": "Résoudre tes problèmes de discipline en trading",
    "type": "pdf",
    "sujet": "PDF",
    "date": "2026-05-26",
    "pages": 114,
    "lien": "https://t.me/c/1930901866/34/36",
    "mots": [
      "discipline",
      "force mentale",
      "volonté",
      "inchworm",
      "C-game",
      "impatience",
      "ennui (boredom)",
      "sur-trading (overtrading)",
      "distractibilité",
      "paresse",
      "procrastination",
      "plan de 21 jours",
      "journal de discipline"
    ],
    "resume": "PDF de 114 pages, intitulé « Résoudre tes problèmes de discipline » (level up ton trading). Il s'appuie sur un ouvrage dont l'auteur n'est pas nommé (le texte parle de « l'auteur » et de « ce livre »). Le texte défend que le manque de discipline vient souvent d'émotions fortes, et que la discipline se situe sur une échelle : il s'agit de réduire l'écart entre son meilleur et son pire niveau (le « discipline C-game », méthode inchworm). Il présente la force mentale et la volonté comme deux moteurs, des pratiques concrètes, un plan d'entraînement de 21 jours, une cartographie des niveaux de discipline de 1 à 10, puis des chapitres sur l'impatience, l'ennui, le focus sur le processus plutôt que le résultat, la distractibilité, la paresse et la procrastination, avec fiches de travail et exercices.",
    "points": [
      "(p. 4) La discipline n'est pas noir ou blanc, elle existe sur une échelle : le « discipline C-game » est le plus bas niveau, et la vraie discipline consiste à réduire l'écart entre meilleur et pire niveau (principe de l'inchworm).",
      "(p. 6) La discipline naît d'un équilibre entre force mentale (les muscles) et volonté (l'énergie qui les fait fonctionner).",
      "(p. 14) Pratiques concrètes citées : rituels pré-trading (méditation 2 à 5 min, visualisation du plan, relecture des règles), journal de discipline, punition ou récompense symbolique, rappels visuels des règles.",
      "(p. 18) Micro-engagement quotidien : une tâche-clé du trading (journal, prépa marché, revues) faite même 2 minutes par jour, sans exception pendant 21 jours, pour bâtir la régularité et non la performance.",
      "(p. 23) Plan d'entraînement mental de 21 jours : jours 1 à 7 micro-habitudes, jours 8 à 14 tentations et volonté, jours 15 à 21 consolider et automatiser, avec un journal de bord quotidien.",
      "(p. 38) Cartographie de la discipline : échelle de 1 à 10 (1 = minimale, 10 = optimale), avec des aspects mental/émotionnel et technique ; 3 à 5 niveaux décrits suffisent au départ.",
      "(p. 42) Tableau des niveaux : au niveau 10 le trader attend ses zones et ne touche pas aux trades ; au niveau 1 (C-Game) il est en tilt total, double ses tailles et vend au marché.",
      "(p. 47) Impatience : le texte dit qu'on ne devient pas patient en se forçant ; la patience est un effet secondaire d'un processus bien maîtrisé.",
      "(p. 59) Ennui : il peut indiquer que les conditions de marché ne conviennent pas à la stratégie ; le texte met en garde contre la réaction binaire ON/OFF.",
      "(p. 69) Fiche ennui : en cas d'ennui, revue de trades passés, fixer une plage minimale d'engagement actif (ex. : 2 premières heures).",
      "(p. 85) Objectifs de processus (routine pré- et post-marché, règles de risque, hygiène mentale) : le contrôle ne peut porter que sur le processus, jamais sur l'issue (p. 88).",
      "(p. 99) Concentration : viser une augmentation de 10 % du temps de concentration chaque semaine, travailler par séquences de 5, 10 ou 20 minutes ; la paresse est présentée comme un symptôme et non une identité (p. 102)."
    ]
  },
  {
    "id": "36802",
    "auteur": "melanie",
    "titre": "Top-down analyse : construire un scénario à partir de trois niveaux d'analyse",
    "type": "video",
    "sujet": "Core content by MELMOM",
    "date": "2026-11-11",
    "duree": "21 min",
    "lien": "https://t.me/c/1930901866/22809/36802",
    "mots": [
      "top-down analysis (analyse top-down)",
      "narration à haute probabilité",
      "analyse macro",
      "corrélations intermarchés",
      "saisonnalité (seasonality)",
      "COT (commitment of traders)",
      "sentiment de marché",
      "SMT (smart money technique)",
      "time and price (temps et prix)",
      "IPDA (interbank price delivery algorithm)",
      "kill zones",
      "fair value gap (FVG)",
      "checklist des sept confirmations ICT"
    ],
    "resume": "Vidéo de Mélanie sur la top-down analyse, un module qu'elle n'avait pas prévu de faire mais qu'elle juge nécessaire, car beaucoup de membres ont encore du mal avec elle. L'objectif est de créer une narration à haute probabilité et de ne pas prendre un trade simplement parce qu'on voit un fair value gap. Elle présente, en suivant ce que conseille ICT, trois niveaux d'analyse : macro (économie, inflation, taux d'intérêt, corrélations intermarchés, saisonnalité), intermédiaire (top-down par unités de temps, COT, sentiment de marché) et court terme (divergences SMT, temps et prix, IPDA). Elle assemble ces éléments dans un exemple de setup en cinq étapes, donne une checklist des sept confirmations ICT, liste des erreurs à éviter, puis propose un programme d'entraînement sur 7 jours. Elle conclut qu'une méthode structurée n'est pas forcément rentable et qu'il faut tester ses règles sur un échantillon assez long.",
    "points": [
      "[00:10] Objectif du module : apprendre à identifier un contexte de marché favorable, sélectionner les configurations les plus intéressantes et éviter de prendre des trades simplement parce qu'on voit un fair value gap. Le scénario se construit à partir de trois niveaux d'analyse : macroéconomique (la big figure, le long terme), intermédiaire et court terme ; [01:07] selon la philosophie d'ICT, il y a une grande différence entre trouver un setup et un setup de qualité : le trader débutant voit un order block et entre en position. L'autre approche commence par des questions : direction la plus probable, facteurs qui la soutiennent, où le prix pourrait chercher la liquidité, est-ce le bon moment, quel événement invaliderait le scénario.",
      "[01:42] Répartition : macro = l'économie et les marchés liés, pour déterminer un biais général ; intermédiaire = structure, COT et sentiments de marché pour confirmer le scénario ; court terme = SMT, structure, temps, prix, livraison du prix pour préparer l'exécution. Le but n'est pas de multiplier les indicateurs : une belle entrée technique dans un mauvais contexte peut rester un mauvais trade.",
      "[03:09] Analyse macro : avant de regarder un graphique, on cherche à comprendre les forces qui influencent les mouvements importants, qui ne sont qu'un accélérateur de ce qui était déjà prévu. Exemples : l'inflation (une inflation américaine plus élevée que prévu peut faire anticiper une politique de la Fed plus restrictive et soutenir le dollar, mais la réaction dépend de ce qui était déjà intégré dans le prix), les différences de taux d'intérêt (elles influencent les flux de capitaux, avec un exemple sur l'euro-USD), les corrélations intermarchés (par exemple le DXY et l'euro-USD, ou le DXY et les indices américains).",
      "[04:54] Saisonnalité : certains marchés, elle dit pratiquement tous, présentent des tendances récurrentes à certaines périodes de l'année. Elle propose d'en tenir compte pour renforcer ou affaiblir un biais ; c'est une observation historique et pas une garantie. Elle dit avoir publié les tendances saisonnières sur le canal Telegram.",
      "[05:40] Exercice du module (macro) : observer le calendrier économique, le DXY, les anticipations de taux et la structure weekly, puis écrire un biais (haussier, baissier ou neutre) avec les arguments qui peuvent le justifier.",
      "[06:09] Analyse intermédiaire : vérifier que le comportement du marché reste cohérent avec le scénario macro. La top-down descend des grandes unités de temps vers les plus petites : monthly = contexte général et zones majeures ; weekly = structure et objectifs potentiels (se demander où la prochaine bougie weekly va manipuler et où elle va aller) ; daily = biais opérationnel et niveaux importants pour l'intraday ; H4 et H1 = affinement des zones d'intérêt et structure de marché ; M15, M5, M1 = recherche d'entrées. Ces unités de temps ne sont pas des exigences fixes et peuvent être modifiées selon la structure observée.",
      "[07:37] COT (commitment of traders) : le rapport donne des informations sur les positions des différentes catégories d'intervenants sur les marchés à terme ; on s'en sert pour étudier le positionnement des grands participants et chercher une confirmation du scénario, en sachant que les données sont publiées avec un décalage et ne révèlent pas directement les intentions futures des institutions. Elle dit qu'elle y reviendra plus tard ; [08:30] sentiment de marché : évaluer si le marché est fortement orienté, si les intervenants sont déjà positionnés, si le contexte favorise une poursuite ou un retournement. Un sentiment extrême peut être intéressant mais ne constitue pas un signal suffisant à lui seul. Les perspectives big figure et intermédiaire servent à donner un contexte général.",
      "[09:45] Court terme, divergences SMT (qu'elle traduit par Smart Money Technique) : une divergence apparaît quand deux marchés normalement positivement corrélés font des hauts ou des bas différents, par exemple euro-USD fait un nouveau plus bas alors que GBP-USD garde un bas plus haut, ce qui peut suggérer un affaiblissement du mouvement vendeur. Elle précise que la SMT ne suffit pas seule : il faut une zone pertinente, un contexte directionnel, le bon timing et un déclencheur d'entrée ; elle donne une indication sur la force relative du prix.",
      "[10:48] Temps et prix (Time and Price) : deux dimensions indissociables ; le prix répond à où le marché pourrait réagir, le temps à quand la réaction est plus susceptible de se produire. Séquence d'exemple : identifier une zone de liquidité sur un time frame supérieur, attendre que le marché s'en approche pendant une période pertinente, observer la réaction sans anticiper automatiquement un retournement, chercher une confirmation structurelle avant d'envisager une entrée. Les horaires de session et les kill zones aident à organiser l'observation et doivent être adaptés au fuseau horaire et au changement d'heure ; elle dit que l'on traite souvent en heure de New York.",
      "[12:22] IPDA (Interbank Price Delivery Algorithm, transcrit IBDA), qu'elle traduit par algorithme de distribution du prix interbancaire : concept portant sur la manière dont le prix se déplace entre différentes zones et les caractéristiques de ces déplacements (phases de consolidation, expansion, retracement, reversal ; mouvements impulsifs, déséquilibres, zones de liquidité). Un fair value gap peut être une zone d'intérêt pour une entrée ou un retour du prix, mais il n'est pas garanti qu'il soit revisité ni qu'il provoque une réaction ; il faut déterminer où se forme un fair value gap à haute probabilité selon les conditions de marché (breakout de consolidation pour continuation, pour manipulation, pour reversal).",
      "[13:56] Exemple de setup complet en cinq étapes : 1) contexte, biais daily haussier et marché qui approche une zone de liquidité sous d'anciens bas ; 2) liquidité, le prix passe sous un ancien bas puis réintègre la zone, et on observe s'il s'agit d'un sell-side liquidity sweep ou d'une clôture sous l'ancien bas ; 3) confirmation, divergence SMT haussière avec displacement qui casse la structure et récupère un ancien haut ; 4) entrée potentielle, retour dans un FVG, un order block ou un breaker ; 5) risque et objectif, niveau d'invalidation, ratio, target.",
      "[15:29] Checklist des sept confirmations ICT : macro (inflation, taux d'intérêt, corrélations intermarchés, saisonnalité), intermédiaire (top-down, COT, sentiment de marché), court terme (divergence SMT, temps et prix, IPDA), chacune avec la question de la cohérence avec le biais, oui ou non.",
      "[16:24] Erreurs à éviter : trader chaque fair value gap au lieu d'attendre le bon contexte et le fair value gap qui raconte une histoire ; entrer sans biais ou à contre-tendance (analyser les time frames supérieurs, et si on est bullish tout en haut, attendre le retour plutôt que de shorter le retracement) ; confondre SMT et signal d'entrée (la SMT n'a de valeur qu'à un niveau clé et à un moment clé de la journée, comme confirmation supplémentaire) ; croire que le setup est bon parce qu'on est en kill zone (il faut exiger un scénario précis) ; placer son stop loss au hasard ou pas du tout (définir une invalidation logique) ; chercher absolument un trade chaque jour (accepter aussi de ne pas trader).",
      "[18:22] Programme d'entraînement sur 7 jours, à corriger dans la section correction exercice : jour 1 contexte macro de l'EURUSD ; jour 2 analyse monthly, weekly, daily ; jour 3 comparer EURUSD, GBPUSD et DXY ; jour 4 repérer cinq divergences SMT importantes ; jour 5 étudier les horaires de réaction du marché ; jour 6 construire trois scénarios complets.",
      "[19:35] Conclusion : la véritable compétence n'est pas de connaître 50 concepts ICT mais de savoir quand un contexte mérite l'attention et quand rester à l'écart. À retenir : contexte macro, biais directionnel, confirmation intermédiaire, analyse court terme, setup, gestion du risque. Une méthode structurée n'est pas nécessairement rentable ; pour évaluer son efficacité, il faut tester ses règles sur un échantillon suffisamment long."
    ]
  },
  {
    "id": "37",
    "auteur": "melanie",
    "titre": "Résoudre tes problèmes en trading (gestion mentale et émotionnelle)",
    "type": "pdf",
    "sujet": "PDF",
    "date": "2026-05-26",
    "pages": 36,
    "lien": "https://t.me/c/1930901866/34/37",
    "mots": [
      "psychologie du trading",
      "émotions",
      "injecting logic (injection de logique)",
      "rappel stratégique (strategic reminder)",
      "mental hand history",
      "cooldown",
      "routine mentale",
      "FOMO",
      "tilt",
      "C-game",
      "B-game",
      "loi de Yerkes-Dodson"
    ],
    "resume": "PDF de 36 pages signé « Notes melmomtrader » (Mel-Mom-Trader), consacré à la résolution des problèmes mentaux et émotionnels en trading. Il insiste sur la résolution plutôt que sur la simple identification des erreurs, et sur le fait que ce travail n'est pas linéaire. Il explique d'abord comment les émotions trop intenses dérèglent la prise de décision (loi de Yerkes-Dodson), puis déroule une stratégie en temps réel en 4 étapes : reconnaître le déclenchement, perturber l'élan, injecter de la logique, utiliser un rappel stratégique. Il propose ensuite une routine mentale quotidienne de 3 à 5 minutes, un cooldown après la session en 3 étapes, et des indicateurs pour évaluer son progrès. Le texte emploie des termes anglais (Injecting Logic, Mental Hand History) sans nommer de source.",
    "points": [
      "(p. 4) Loi de Yerkes-Dodson : la performance augmente avec l'intensité émotionnelle jusqu'à un certain point, après quoi elle diminue ; au-delà, le système émotionnel bloque les fonctions cérébrales supérieures.",
      "(p. 6) Étape 1 : reconnaître qu'un problème a été déclenché, en s'aidant de la carte de son schéma, qu'on ne peut corriger un problème qu'on ne voit pas.",
      "(p. 7) Étape 2, perturber l'élan, 4 méthodes : respiration diaphragmatique, écrire ses pensées, se lever ou marcher, parler à un collègue ou à un ami.",
      "(p. 8) Étape 3, injecter de la logique : des affirmations logiques préparées à l'avance (self-talk) pour contrer les émotions négatives.",
      "(p. 9) Exemples d'affirmations : FOMO « Le marché offre toujours des opportunités. » ; détestation de la perte « Les pertes font partie du processus. Je vais rester calme et continuer ma stratégie. » ; ennui « Chercher de l'action pour l'action ne fait pas de moi un trader, mais un joueur. »",
      "(p. 14) Si l'injection de logique ne fonctionne pas, causes citées : utilisée trop tard, déclaration mal adaptée, émotion accumulée, problème qui a changé, logique pas assez forte.",
      "(p. 18) Étape 4, rappel stratégique, 3 options : noter ses erreurs courantes, noter tout son processus de décision, ou noter seulement les facteurs négligés.",
      "(p. 20) Stratégie complète en 4 étapes : reconnaître, interrompre l'élan, injecter de la logique, rappel stratégique ; avec la pratique, cela peut se faire en quelques secondes.",
      "(p. 23) Routine mentale quotidienne de 3 à 5 minutes : revue des erreurs récurrentes, lecture de l'Injecting Logic, lecture du rappel stratégique (p. 24 : visualisation de 30 à 60 secondes, objectif de session).",
      "(p. 26) Cooldown après le trading : idéalement dans les 30 minutes après la fin de la session ; guide en 3 étapes de 5 à 15 minutes (p. 27).",
      "(p. 28) Étapes du cooldown : analyse factuelle (trades, PnL), revue émotionnelle et mentale (p. 29), puis actions selon le type de journée : stable, chargée, ou très intense avec mental dump (p. 30 à 32).",
      "(p. 34) Indicateurs de progrès mental : reconnaissance des schémas, contrôle émotionnel, amélioration progressive, moins d'émotion à gérer ; le C-game peut évoluer (p. 35)."
    ]
  },
  {
    "id": "39",
    "auteur": "melanie",
    "titre": "Core Content ICT 2017 mois 10 : commodities, obligations, indices et actions",
    "type": "pdf",
    "sujet": "PDF",
    "date": "2026-05-26",
    "pages": 183,
    "lien": "https://t.me/c/1930901866/34/39",
    "mots": [
      "commodities",
      "matières premières",
      "COT",
      "Commitment of Traders",
      "relative strength",
      "force relative",
      "seasonal tendencies",
      "tendances saisonnières",
      "carrying charge",
      "premium market",
      "open interest",
      "intérêt ouvert",
      "T-Bond",
      "opening range",
      "SMT",
      "indices",
      "watchlist",
      "CANSLIM"
    ],
    "resume": "PDF de notes publié par Mélanie, qui reprend le Core Content ICT 2016/2017, mois 10 (le fichier porte le nom 20162017, le contenu est celui du mois 10). Il suit 19 vidéos. Commodities : lecture du rapport COT et des positions nettes des commerciaux, force relative et SMT avec le DXY, tendances saisonnières (soja, blé, maïs, bovins d'engraissement et vivants), marché à prime contre marché à coût de portage, open interest. Obligations : T-Bond, opening range de 8h à 9h heure de New York, sessions, jours de consolidation et de tendance, divergence entre obligations à 30 ans et à 10 ans. Indices (S&P 500, Nasdaq, Dow) : opening range, sessions AM et PM, SMT entre indices, scénarios de journée. Actions : saisonnalité, watchlists d'achat et de vente, critères CANSLIM de l'Investor's Business Daily. La plupart des pages d'exemples sont des graphiques sans texte extrait ; le texte n'est complet qu'en partie.",
    "points": [
      "(p. 2) COT : les données brutes sortent chaque semaine de la CFTC ; on soustrait les positions short commerciales des long. Exemple du texte : 143450 contrats long moins 76426 short, soit une position nette de 67024 contrats long.",
      "(p. 5) Sur le graphique COT (barchart), la ligne zéro sépare net short et net long ; des commerciaux au-dessus de zéro entre décembre 2016 et le 5 juin 2017 sont décrits comme dans un buy program de six mois.",
      "(p. 8) Un sell program plus large des commerciaux peut contenir un buy program haussier à plus court terme (exemple du sucre).",
      "(p. 11) Commodities : le DXY donne le ton ; la SMT divergence à un niveau clé est ce que l'on cherche, par exemple une commodity qui ne fait pas de plus bas quand le DXY fait un plus haut. Le marché qui crée la SMT avec le DXY est le plus fort (p. 12).",
      "(p. 14) Dans un groupe, on se concentre sur le leader : exemple du soja, qui fait un haut plus bas alors que le blé et le maïs font des plus hauts.",
      "(p. 22) Saisonnalité du soja : la ligne noire représente 40 ans de données, la rouge 15 ans ; hausse dès début février, sommet vers juin-juillet, creux vers septembre-octobre.",
      "(p. 29) Maïs : si le prix ne suit pas sa baisse saisonnière d'avril-mai, cela peut indiquer une force sous-jacente ; le support à 3,50 $ est cité comme niveau à surveiller.",
      "(p. 51-55) Marché à coût de portage : prix croissants selon les mois de livraison (exemple du soja, 9,40 $ en juillet 2017 à 9,52 $ en janvier 2018). Marché à prime : le contrat proche est plus cher que les suivants (exemple des bovins d'engraissement), lu comme une force de demande.",
      "(p. 70) Open interest en consolidation : hausse = signal baissier (les hedgers commerciaux vendent massivement), baisse = signal haussier (ils couvrent leurs positions courtes).",
      "(p. 78-80) Opening range du T-Bond entre 8h et 9h heure de New York : un stop run sous le plus bas après 9h avec volume plus faible est lu comme un possible retournement haussier.",
      "(p. 102-108) Indices : plage d'ouverture entre 9h30 et 10h00 heure de New York ; SMT entre 5:00am et 9:30am ; session PM de 1:00pm à 4:00pm, prix d'ouverture 1:30pm, vrai haut ou bas de la journée entre 3:00pm et 4:00pm.",
      "(p. 164-181) Critères CANSLIM de l'Investor's Business Daily détaillés lettre par lettre (bénéfices d'au moins 25 %, soutien d'au moins 10 fonds communs, direction du marché), avec les watchlists d'achat (p. 132) et de vente (p. 148) et l'exercice sur le Nasdaq-100 (p. 159)."
    ]
  },
  {
    "id": "39804",
    "auteur": "melanie",
    "titre": "Anticiper les pièges : faux bull flags et bear flags, le contexte HTF et le premium discount",
    "type": "video",
    "sujet": "Core content by MELMOM",
    "date": "2026-11-24",
    "duree": "21 min",
    "lien": "https://t.me/c/1930901866/22809/39804",
    "mots": [
      "bull flag (drapeau haussier)",
      "bear flag (drapeau baissier)",
      "faux bull flag (piège)",
      "measured move (mouvement mesuré)",
      "premium discount",
      "dealing range",
      "HTF (contexte des unités de temps supérieures)",
      "tendance mature",
      "top-down",
      "breaker",
      "fair value gap (FVG)",
      "market shift",
      "Turtle Soup",
      "liquidité (liquidity)",
      "traders retail"
    ],
    "resume": "Vidéo de Mélanie sur la manière d'anticiper les pièges, à partir d'une lecture où, dit-elle, ICT aborde les market makers et les faux bull flags ou bear flags. Elle explique que les traders retail tombent dans le piège quand ils basent leurs décisions uniquement sur des figures ou des modèles (bull flag, modèle 2022, breaker) sans comprendre le contexte. Elle décrit le bull flag de l'analyse technique traditionnelle (impulsion, consolidation, nouvelle expansion, measured move), puis montre qu'une même figure peut avoir deux significations opposées selon son emplacement : dans une tendance déjà mature ou près d'une zone de distribution HTF, le contexte et le premium discount comptent plus que la figure. Elle liste les questions à se poser avant une décision, puis passe sur des graphiques (gold, daily, H4, H1, M1) où des breakouts de bull flags, des fair value gaps ou des breakers en low time frame ne fonctionnent pas parce que le contexte HTF n'est pas du même côté. Elle conclut sur l'importance d'utiliser les HTF.",
    "points": [
      "[00:11] Lecture où ICT aborde particulièrement les market makers et les faux bull flags ou bear flags (signaux haussiers et baissiers), comme les faux modèles 2022 ou les faux breakers ; c'est un piège dans lequel tombent régulièrement les traders retail qui se basent uniquement sur des figures chartistes ou sur la présence d'un modèle 2022 ou d'un breaker.",
      "[01:03] Le problème : on apprend souvent à identifier les structures sans comprendre le contexte dans lequel elles apparaissent ; un bull flag, comme un bullish breaker, peut être un piège qui induit dans une mauvaise direction.",
      "[01:35] Bull flag en analyse technique traditionnelle, figure de continuation haussière en trois étapes : impulsion haussière relativement importante, phase de consolidation, nouvelle expansion haussière potentiellement d'amplitude similaire à la première (principe du pattern ABCD et du measured move, le mouvement mesuré).",
      "[02:02] Une impulsion haussière suivie d'une consolidation ne signifie pas forcément une figure de continuation : dans une tendance haussière déjà mature ou quand le prix atteint une zone de distribution sur des HTF, le marché peut former un faux bull flag, et le marché peut se retourner.",
      "[02:45] Le premium discount aide à éviter ce piège, avec les unités de temps supérieures et le dealing range ; près d'une zone de distribution ou d'une zone d'intérêt baissière sur le HTF, il faut être vigilant face à un bull flag. Tous les bull flags en premium ne sont pas des pièges, mais le contexte pousse à chercher des confirmations supplémentaires pour acheter dans un premium ; pour le bear flag, c'est la même chose dans l'autre sens, avec une importance particulière pour le discount.",
      "[03:56] Questions avant une décision : où est-on sur les HTF, en premium ou en discount (par rapport à quelle jambe de prix, premium discount daily, weekly, etc.), la tendance est-elle naissante ou mature (déjà vers la fin), est-on dans une zone d'accumulation ou de distribution, où se trouve la liquidité, le prix confirme-t-il le scénario.",
      "[04:34] Objectif de la leçon : reconnaître les circonstances dans lesquelles ces figures peuvent devenir des pièges, pas apprendre à traiter les bull flags ou bear flags ; une même structure graphique peut avoir deux significations opposées selon son emplacement. Elle dit : ce n'est pas la figure qui donne sa pertinence au contexte, c'est le contexte qui donne sa pertinence à la figure.",
      "[05:38] Description du bull flag (drapeau en français) : première impulsion haussière, consolidation latérale ou un peu inclinée vers le bas, puis nouvelle impulsion approximativement de même taille (measured move) ; la première impulsion est le mât du drapeau et la consolidation est le drapeau.",
      "[06:52] Elle rapporte les propos d'une personne que la transcription ne nomme pas (« il ») sur les limites de l'analyse chartiste traditionnelle : au début de sa carrière sur les matières premières (céréales, bovins, porcs), le pattern associé à des divergences de l'indicateur stochastique en H1 donnait parfois de très bons résultats, mais sans prendre en compte les unités de temps supérieures ni le premium et le discount, ce qui est la limite de cette méthode.",
      "[08:13] Quand la figure est pertinente : dans une tendance forte pas encore arrivée à maturité et avec un potentiel d'expansion, elle peut fonctionner comme figure de continuation ; le vrai problème est de ne pas savoir à quel stade de la tendance on se trouve, et dans une tendance mature chercher systématiquement des figures de continuation peut devenir dangereux.",
      "[10:28] Exemple sur gold en daily et low time frame : un bull flag avec retracement puis breakout semble annoncer la hausse, mais le prix est seulement venu chasser le haut ou la liquidité qui était là ; elle recommande de reprendre le contexte HTF, préparer ses niveaux sur le daily puis faire une top-down.",
      "[12:09] Exemple en H1 : cassure de consolidation avec fair value gap censé continuer la hausse, mais ce fair value gap est inversé et le prix part dans l'autre sens, parce qu'on arrivait sur une zone de maturité ; autres exemples du même type : dernière impulsion baissière qui n'atteint pas les 50% (indication de faiblesse du prix), puis retour au-dessus des 50% avec un fair value gap qui casse la structure, dans un premium.",
      "[14:05] Exemple avec fair value gap H4, consolidation sous un ancien bas et sous un ancien breaker : en low time frame, prise de liquidité, market shift et activation d'un bullish breaker font penser à un long avec stop sous le breaker, mais c'était un retour dans le fair value gap H4. Lecture inverse proposée : entrée Turtle Soup short après la formation du bloc de rejet avec stop au-dessus, ou, après le market shift, récupération d'un ancien bas et ouverture de déséquilibre (avec le volume imbalance à l'intérieur), un trade de continuation baissière, parce que le HTF est intégré.",
      "[16:33] Autre exemple H1 : retour dans les 0,75% de la dernière impulsion baissière (deep premium) avec fair value gap H1 qui casse la structure ; le breakout d'un bull flag ne fonctionne pas car le contexte HTF n'est pas du bon côté, et elle cherche plutôt un modèle baissier (prise de liquidité, bloc de rejet, market shift, déséquilibre). Elle dit que la narrative et le contexte HTF prennent le dessus sur les modèles vus en low time frame.",
      "[19:01] Exemple en M1 : le long sur fair value gap après un breakout de bull flag, ou sur un bullish breaker après prise de liquidité, ne marche pas parce que le contexte HTF est baissier : le prix est revenu dans un premium pour toucher le fair value gap H1 qui avait cassé la structure, et la tendance haussière à court terme était déjà arrivée à maturité ; elle conclut en rappelant l'importance d'utiliser les HTF."
    ]
  },
  {
    "id": "40",
    "auteur": "melanie",
    "titre": "Core content ICT mois 3 : sélection de timeframe, flux d'ordres institutionnel, SMT et trendlines (notes de Mélanie)",
    "type": "pdf",
    "sujet": "PDF",
    "date": "2026-05-26",
    "pages": 41,
    "lien": "https://t.me/c/1930901866/34/40",
    "mots": [
      "sélection de timeframe",
      "setups",
      "Monthly OB",
      "EQL",
      "institutional order flow",
      "institutional sponsorship",
      "midnight open",
      "SMT",
      "DXY",
      "T-Bond",
      "trendline",
      "turtle soup",
      "OTE",
      "breaker",
      "quadrants"
    ],
    "resume": "Notes de Mélanie (Mel-Mom-Trader) sur le « Month 03 core content » du mentorat ICT. Le PDF commence par le choix du timeframe (Monthly, Weekly, Daily, H4 ou moins) et les types de setups (trend trader, swing, contrarian, court terme, daytrader). Il déroule ensuite un exemple Monthly vers Weekly vers Daily autour d'un Monthly OB et d'EQL, puis l'institutional order flow (penser comme un market maker, TP sur le corps des bougies). Viennent l'institutional sponsorship (HTF displacement, déséquilibre intermédiaire, STH, le temps, midnight open), la méthode « The Next Setup » pour tracer un range Monthly, la market structure institutionnelle et le SMT avec le DXY, l'usage des T-Bond comme baromètre à 3-6 mois, et enfin les trendlines vues comme pièges de market maker. Beaucoup de pages sont des graphiques avec peu de texte.",
    "points": [
      "(p. 2) Sélection de timeframe : Monthly = trading de position, Weekly = swing, Daily = court terme, H4 ou moins = intraday. Setups possibles : trend trader (sens de la tendance HTF monthly et weekly), swing (Daily), contrarian (reversals aux extrémités), court terme (range weekly, 1-5 jours), daytrader (journée finie vers 15pm).",
      "(p. 3) Monthly : trader en direction du monthly donne des setups haute proba avec un low risque ; exemple : retour dans un Monthly OB, stops au-dessus d'anciens hauts monthly, puis short en direction des EQL en bas, avec environ 6 mois pour trader short.",
      "(p. 5) Daily : niveaux de quadrant sur la dernière impulsion haussière revenue dans l'OB ; on attend des retours OTE, des prises de liquidité interne au-dessus d'anciens hauts (buy stops), des OB et la puissance des breakers daily.",
      "(p. 7) Institutional order flow : le volume institutionnel se trouve dans le corps des bougies ; astuce : quand on target une liquidité extrême, mettre son TP sur le corps des bougies ; les mèches dépassant les 50% d'un OB sont normales.",
      "(p. 11) Institutional sponsorship long : 1 HTF displacement, 2 déséquilibre intermédiaire (retour en discount ou prise de sellside), 3 STH (niveau idéal pour prendre ses profits long), 4 le temps (bas de Londres ou création du bas de NY). Bearish : inverser.",
      "(p. 15) Si le prix arrive sur la zone et ne réagit pas tout de suite, il n'y a pas de volonté institutionnelle : mieux vaut sortir ou réduire son risque.",
      "(p. 17) ICT met en avant le prix d'ouverture à minuit NY Time : en biais bullish, on s'attend à une manipulation sous le midnight open avant de continuer à la hausse, avec un OB H1 qui se forme après.",
      "(p. 19-23) The Next Setup : sur le Monthly, prendre la première bougie baissière en allant de droite à gauche, puis la première bougie verte après elle, toujours en allant vers la gauche ; la clôture de la noire et l'ouverture de la verte délimitent le range ; une clôture au-dessus de la bougie noire donne le bullish OB.",
      "(p. 25) Market structure institutionnelle : comparer chaque swing entre la devise et le DXY ; DXY plus haut = devises plus bas, et inversement ; si devise et DXY sont décorrélés, la smart money trade activement.",
      "(p. 26-28) SMT (smart money tool ou technique) : marché symétrique (DXY fait un bas, la devise un haut) = continuation, reversal pas high proba ; marché non symétrique (DXY prend un bas et EUR ne prend pas un haut) = on ne confirme pas la trend = high proba reversal.",
      "(p. 31-35) Macro vers micro : ICT utilise les T-Bond (30 ans et 10 ans) comme baromètre pour voir 3-6 mois d'avance, avec un quarterly shift tous les 4 mois ; un SMT entre T-Bond et DXY signale une divergence de taux d'intérêt (p. 33) ; des SMT entre le 10 ans et le 30 ans donnent le biais pour les 3-6 mois suivants (p. 34).",
      "(p. 36-40) Trendlines (market maker trap) : les retails utilisent les lignes diagonales comme support ou résistance ; selon ICT, après la 3e touche il cherche un bearish orderblock, ou un turtle soup short si ça passe au-dessus ; conclusion : on ne trade pas la chance, on essaie de comprendre ce que le marché fait."
    ]
  },
  {
    "id": "40162",
    "auteur": "melanie",
    "titre": "Macro breaker : trade d'un matin, mitigation block avec SMT (vidéo)",
    "type": "video",
    "sujet": "Macro Breaker strat",
    "date": "2026-11-25",
    "duree": "3 min",
    "lien": "https://t.me/c/1930901866/24392/40162",
    "mots": [
      "macro breaker",
      "mitigation block",
      "SMT",
      "ES",
      "NAS",
      "breaker",
      "bullish order block (OB)",
      "trendline liquidity",
      "equal high (EQH)",
      "cadran supérieur",
      "macro reversal 3h20 3h40",
      "H1",
      "M15"
    ],
    "resume": "Courte vidéo où Mélanie commente une position exécutée le matin même. En H1, elle relève une grosse mèche qui a pris la liquidité du bas du gros mouvement haussier de lundi, avec de la trendline liquidity de l'autre côté (« pas de target, pas de trade »). En M15, elle montre un bullish order block et un bullish breaker, une fair value gap non comblée et des equal high. Elle explique ensuite les SMT entre ES et NAS, indication de force du NAS, et pourquoi elle est entrée sur l'activation du mitigation block, pendant la macro reversal de 3h20, 3h40. Elle termine en disant que le TP a été touché au tic près.",
    "points": [
      "[00:08] En H1, grosse mèche : prise de liquidité importante, notamment le bas du gros mouvement haussier de lundi ; de l'autre côté, de la trendline liquidity. Citation : « on n'a pas de trade si on n'a pas de target ».",
      "[00:49] À l'ouverture de la nouvelle bougie H1, le prix manipule à l'intérieur de la mèche mais reste au-dessus du cadran supérieur de cette mèche, ce qu'elle lit comme une indication de force du prix.",
      "[01:02] Un bullish breaker est présent ; accumuler au-dessus du breaker est normal selon elle.",
      "[01:16] Elle relève une fair value gap non comblée et des equal high (certains en train de se créer), et note que le prix n'était pas encore revenu dans un premium.",
      "[01:34] SMT : elle montre l'ES, qui fait trois prises de liquidité consécutives, et relève deux SMT de suite avec le NAS, qu'elle lit comme une indication de force de la part du NAS.",
      "[02:07] Elle est entrée sur l'activation du mitigation block, parce qu'il y a eu SMT avec ES : la bougie qui a activé le mitigation block sur le NAS est celle qui a activé le breaker sur l'ES, après une prise de liquidité.",
      "[02:38] Le tout s'est passé en macro reversal haute probabilité de 3h20, 3h40, et le TP a été déclenché au tic près."
    ]
  },
  {
    "id": "41",
    "auteur": "melanie",
    "titre": "Advanced ICT Liquidity Concepts : RTH GAP, niveaux de quadrants et staging shorts (mentorat ICT du 11 octobre 2025)",
    "type": "pdf",
    "sujet": "PDF",
    "date": "2026-05-26",
    "pages": 17,
    "lien": "https://t.me/c/1930901866/34/41",
    "mots": [
      "RTH GAP",
      "niveaux de quadrants",
      "quadrant levels",
      "FVG",
      "IFVG",
      "ATH",
      "EQH",
      "STH",
      "BISI",
      "smart money staging",
      "staging shorts",
      "OPR",
      "macro",
      "50%",
      "Daily",
      "M5"
    ],
    "resume": "Notes de Mélanie (MELMOMTRADER) sur le mentorat ICT 2025, séance « Advanced ICT Liquidity Concepts » du 11 octobre 2025 : le PDF reprend ce qu'ICT a présenté et le commente. Il part du Daily comparé au M5 : on prend le RTH GAP et les niveaux de quadrants et on les projette dans le futur. Un FVG sur un de ces niveaux, avec le temps en confluence, donne selon les notes une très haute probabilité. La suite est un cas d'étude autour du nouvel ATH du 2 octobre : les 3 derniers RTH GAP plus celui du jour, le RTH GAP d'une bougie qui clôture au-dessus d'un ATH, le « staging shorts » de la smart money au-dessus du prix de clôture, puis la chute de vendredi (macro 10:50-11:10, corps sous les 50%). Beaucoup de pages sont des graphiques légendés par de courtes phrases.",
    "points": [
      "(p. 1) Daily vs M5 : on prend le RTH GAP et les niveaux de quadrants et on projette dans le futur ; un FVG sur un de ces niveaux de quadrants avec le temps en confluence = très haute proba.",
      "(p. 2) Le temps en confluence = soit pendant l'OPR, soit en macro. Il faut l'observer sur ses propres charts, avec ses yeux, pour avoir confiance.",
      "(p. 2) N'essaye jamais de choper le haut ou le bas : attendre la continuation de tendance, que le marché montre sa main.",
      "(p. 3) On note sur le Daily l'ancien ATH formé comme des EQH ; un STH (haut à court terme) ATH est créé, puis percé avec une mèche : le business n'est pas fini. Quand on clôture au-dessus de l'ATH, le RTH sur le M5 d'ICT est celui de ce jour.",
      "(p. 4) On garde toujours les 3 derniers RTH GAP plus celui du jour, donc 4. Le RTH GAP d'une bougie qui clôture au-dessus d'un ATH est beaucoup plus significatif.",
      "(p. 5) Ce RTH GAP compte surtout à l'ATH mais fonctionne aussi avec un ancien Daily haut ; ICT met en avant une BISI et le prix de clôture de la bougie : tout ce qui se passe au-dessus de ce prix (le texte écrit ensuite « prix d'ouverture »), la smart money prépare un positionnement short stratégique (« staging shorts »).",
      "(p. 8) Après 3 étapes de smart money short, la montée a servi de distribution de longs pour l'accumulation short de la smart money ; le texte précise que cela se voit avec l'expérience, pas en 1 jour.",
      "(p. 9) Le haut de la semaine est fait jeudi (on mesure la mèche de jeudi) ; la baisse a été attribuée aux taux de Trump sur la Chine, mais les notes la présentent comme une excuse pour faire ce qui était déjà prévu : il faut comprendre ce que le marché fait avant qu'il parle.",
      "(p. 11) Les annotations se réfèrent uniquement au 2 octobre, car c'est la bougie qui a clôturé au corps au-dessus de l'ancien ATH.",
      "(p. 12) Astuce : un IFVG à haute proba se crée avec une bougie ; le RTH du 2 est utilisé parfaitement 6 jours après.",
      "(p. 14) Les corps ne passent pas au-dessus des 50% = faiblesse ; avec le time vendredi et la macro 10:50-11:10 = gros drop.",
      "(p. 15) FVG qui casse sous le RTH High et sous les 50% = haute proba short ; les mèches retouchent le 50% du RTH GAP 2 fois avant de retomber. Page 16 : ne pas hold overnight avec le GAP risque actuellement."
    ]
  },
  {
    "id": "41069",
    "auteur": "melanie",
    "titre": "Faux breakouts : les fausses cassures de consolidation et la liquidité",
    "type": "video",
    "sujet": "Core content by MELMOM",
    "date": "2026-11-28",
    "duree": "12 min",
    "lien": "https://t.me/c/1930901866/22809/41069",
    "mots": [
      "faux breakout (fausse cassure)",
      "consolidation",
      "buy stops",
      "sell stops",
      "liquidité (liquidity)",
      "market makers",
      "equal highs",
      "trendline liquidity",
      "TRT (dealing range)",
      "power of three",
      "accumulation",
      "manipulation",
      "distribution",
      "fair value gap (FVG)"
    ],
    "resume": "Vidéo de Mélanie sur les faux breakouts, les fausses cassures au-dessus ou en dessous d'une consolidation. Elle explique pourquoi un marché consolide à un niveau d'équilibre, comment les traders de cassure placent leurs ordres de part et d'autre du range, et comment les market makers viennent chercher ces ordres. Elle rappelle ce que sont les buy stops et les sell stops selon ICT et pourquoi la liquidité agit comme un aimant pour le prix. Sur graphique, elle montre des consolidations de mi-expansion sur les 50 %, les phases d'accumulation, manipulation, distribution, et comment projeter une expansion en la dupliquant, y compris après un retracement plus profond. Elle conclut qu'il faut observer le fair value gap qui casse la consolidation, car une cassure de consolidation signifie en règle générale une prise de liquidité et pas forcément un retournement.",
    "points": [
      "[00:10] Sujet : les fausses cassures au-dessus d'une consolidation. À un niveau d'équilibre du prix, le marché entre en consolidation (range), par exemple une consolidation de mi-expansion ou un range sur les 50 % du TRT, du dealing range ; c'est normal.",
      "[00:39] Les traders débutants ou de cassure placent des ordres de part et d'autre du range ; les market makers envoient le prix au-dessus du range pour déclencher les stops d'achat puis repartent dans l'autre sens (marché baissier) ; à l'inverse en marché haussier, ils envoient le prix sous le range pour déclencher les ordres de vente.",
      "[01:14] Selon ICT : au-dessus des anciens hauts se trouvent les buy stops (stop loss des vendeurs et ordres d'achat des traders de breakout) ; en dessous des bas, les sell stops (stop loss des acheteurs et ordres de vente des traders qui anticipent une cassure baissière).",
      "[02:16] Ces ordres créent des réserves de liquidité : chercher les buy stops déclenche des ordres d'achat qui peuvent permettre aux gros intervenants de vendre, et inversement avec les sell stops. La liquidité est un aimant pour le prix ; l'objectif du trader est d'identifier où elle se trouve et d'anticiper où le prix peut aller.",
      "[03:00] Sur graphique : la cible est les equal highs, la trendline liquidity ; les consolidations observées sont des consolidations de mi-expansion, sur les 50 %. Elle dit de le noter : très souvent les consolidations se forment sur les 50 % de l'expansion depuis la dernière impulsion haussière.",
      "[04:12] Phases de consolidation avec manipulation : hauts et bas équivalents, buy stops au-dessus et sell stops en dessous. Quand le marché liquide les sell stops, il sort les acheteurs et déclenche les ordres de ceux qui veulent trader cette accélération sous le range.",
      "[05:30] Projection : on prend le bas de retournement de la première expansion et la phase consolidation, manipulation, distribution (power of three : accumulation, manipulation, distribution). L'expansion est répétable : à partir de la deuxième, on peut s'attendre à quasiment la même, sans être à quelques points près.",
      "[06:40] Retracement plus profond : on retrace sous les 50 % de l'impulsion haussière, on liquide la trendline liquidity et les equal lows. Cela arrive quand le marché a déjà pris des liquidités importantes.",
      "[07:25] Choix de target : elle préfère le haut du corps d'une bougie plutôt que la mèche, car la majorité du volume est contenue dans le corps ; le haut de la dernière impulsion baissière est aussi une target à forte probabilité, car les vendeurs placent leur stop au-dessus ; c'est aussi un bloc de rejet.",
      "[08:31] Les jambes de prix sont duplicables : à partir de la première phase consolidation, manipulation, distribution, on a plus ou moins la même expansion ensuite.",
      "[09:02] Après un retracement plus profond, on peut à nouveau dupliquer la projection pour voir jusqu'où le marché peut aller, puis la dupliquer encore.",
      "[10:01] On a des retracements plus profonds quand on prend de la liquidité externe ; elle repère à l'écran accumulation (violet), manipulation (vert) et distribution (orange), pratiquement duplicables à chaque fois.",
      "[11:35] Conclusion : il faut toujours observer le fair value gap qui casse la consolidation par le haut ou par le bas, et ne pas croire qu'une cassure de consolidation veut forcément dire retournement : en règle générale, c'est une prise de liquidité pour que le marché continue ensuite dans sa direction."
    ]
  },
  {
    "id": "41740",
    "auteur": "melanie",
    "titre": "Le boom de l'intelligence artificielle, un risque sous-estimé pour les marchés : une révolution qui coûte cher",
    "type": "video",
    "sujet": "Core content by MELMOM",
    "date": "2026-12-01",
    "duree": "33 min",
    "lien": "https://t.me/c/1930901866/22809/41740",
    "mots": [
      "intelligence artificielle (IA)",
      "CAPEX (capital expenditures",
      "dépenses d'investissement)",
      "émissions obligataires (corporate bonds)",
      "spread de crédit (credit spread)",
      "US Treasuries (obligations du Trésor américain)",
      "US yields (rendements américains)",
      "US10",
      "terme premium (term premium)",
      "taux d'actualisation (discount rate)",
      "Nasdaq",
      "free cash flow",
      "DXY (dollar index)",
      "corrélations intermarchés",
      "investment grade",
      "analyse macro"
    ],
    "resume": "Mini-formation macro de Mélanie, dans un format différent de d'habitude : elle regarde le boom de l'intelligence artificielle sous l'angle de ce qu'il coûte et de la façon dont il est financé. Elle explique le principe d'une obligation, le spread de crédit, puis comment une vague d'émissions d'entreprises pourrait peser sur les rendements du Trésor américain et sur le terme premium. Elle relie cela à la sensibilité du Nasdaq aux taux via le taux d'actualisation, puis aborde la rentabilité et le free cash flow. Elle montre que la même hausse du US10 peut avoir six causes différentes, rappelle que la corrélation entre DXY et rendements n'est pas une règle fixe, et propose un tableau de bord en quatre catégories. Elle termine par trois scénarios et précise qu'elle n'annonce pas de crash et ne donne pas de biais à suivre : l'objectif est d'apprendre à construire sa propre réflexion.",
    "points": [
      "[00:15] Thème : une mécanique macro que beaucoup de traders négligent, l'IA comme moteur de croissance des marchés qui pourrait aussi devenir un facteur de fragilité ; elle veut regarder ce qu'elle coûte, comment elle est financée et les conséquences sur les classes d'actifs.",
      "[01:40] Une révolution qui coûte cher : Microsoft, Google, Amazon et Meta construisent des data centers, achètent des puces et sécurisent l'énergie, ce qui demande des CAPEX ; elles peuvent compléter leur trésorerie en empruntant. Elle cite une publication sur un volume record d'émissions obligataires d'entreprises américaines, en précisant que ces chiffres restent à vérifier, notamment leur périmètre ; ce qui l'intéresse est la différence de contexte macro avec 2020 (financement plus cher aujourd'hui).",
      "[03:57] Obligation : un titre de dette ; acheter une action fait propriétaire d'une petite part de l'entreprise, acheter une obligation fait créancier. Quand plusieurs géants émettent en même temps, cela devient un sujet d'offre, de demande et de coût du capital : l'IA devient aussi une thématique obligataire.",
      "[06:01] Spread de crédit : un investisseur institutionnel peut choisir entre US Treasuries et obligations d'entreprise ; la différence de rendement est le spread de crédit, qui rémunère le risque de crédit supplémentaire. Elle rappelle que 100 points de base font un point de pourcentage (exemple théorique).",
      "[07:10] Si l'offre d'obligations d'entreprise augmente plus vite que la demande, les investisseurs peuvent exiger plus de rendement : le spread s'élargit et le coût de financement de l'entreprise monte même sans hausse des rendements souverains. Le coût du crédit ne dépend donc pas que de la Fed mais aussi de l'offre et de la demande obligataires.",
      "[08:22] Pourquoi les US yields pourraient monter : des investisseurs peuvent vendre des Treasuries pour acheter de la dette corporate. Prix et rendement d'une obligation évoluent en sens inverse. Elle nuance : cela ne provoque pas automatiquement une hausse du US10, car la demande étrangère, la politique monétaire ou d'autres flux peuvent compenser.",
      "[10:10] Terme premium : rémunération supplémentaire exigée pour détenir des obligations longues ; elle peut augmenter si les incertitudes montent ou si l'offre de dette est difficile à absorber. C'est pourquoi une baisse des taux directeurs de la Fed ne garantit pas une baisse équivalente du US10 ou du US30.",
      "[11:04] Sensibilité du Nasdaq aux taux : la valorisation repose sur des flux futurs actualisés ; avec un taux d'actualisation plus élevé, la valeur actuelle des mêmes revenus futurs baisse, d'où la sensibilité des entreprises de croissance. Le taux d'actualisation n'est pas simplement égal au US10, il intègre aussi des primes de risque. Une entreprise peut croître tout en voyant sa valorisation baisser : une excellente entreprise n'est pas nécessairement un excellent investissement à n'importe quel prix.",
      "[14:02] Rentabilité et free cash flow : les intérêts de la dette courent tout de suite alors que les bénéfices des infrastructures peuvent mettre des années ; s'ajoutent énergie, maintenance, renouvellement et amortissement. Le free cash flow est le flux de trésorerie de l'activité après dépenses d'investissement ; si les dépenses croissent plus vite que le chiffre d'affaires, la trésorerie disponible peut baisser. Le marché pourrait passer d'un marché qui valorise les promesses à un marché qui exige des résultats concrets.",
      "[16:47] Un même mouvement peut avoir des sens macro différents : une hausse du US10 peut venir de la croissance (le Nasdaq peut alors continuer à monter), de l'inflation persistante, d'une Fed hawkish, des prix de l'énergie, de l'offre obligataire ou du terme premium. Le graphique montre ce qui se passe, la macroéconomie aide à comprendre pourquoi ; le travail du trader est d'identifier le catalyseur.",
      "[20:12] DXY et rendements : la règle « US yields qui montent, dollar qui monte » est un raccourci. La demande de dollars dépend aussi des flux de capitaux étrangers, des différentiels de taux entre économies et de l'aversion au risque (actifs refuges). Les corrélations changent selon le régime macro ; une décorrélation entre DXY et US10 n'est pas forcément une anomalie, les deux actifs peuvent réagir à des catalyseurs différents.",
      "[23:07] Tableau de bord en quatre catégories : 1) marché du crédit (émissions d'entreprises, spreads investment grade, spreads stables ou qui s'élargissent) ; 2) résultats des entreprises tech (CAPEX, free cash flow, marges, rentabilité) ; 3) marché des taux (US10, US30, rendements réels, terme premium) ; 4) analyse intermarché (Nasdaq, DXY face au mouvement obligataire). Le but n'est pas un indicateur magique mais de construire un scénario macro et de chercher ce qui le confirme ou l'invalide.",
      "[26:42] Trois scénarios à envisager (elle rappelle qu'un trader ne doit pas tomber amoureux de son biais directionnel et que comprendre un risque ne signifie pas qu'il va se matérialiser) : 1) l'IA justifie les investissements (revenus et productivité en hausse, dette absorbée, Nasdaq potentiellement soutenu) ; 2) le coût du capital devient problématique (émission massive, spreads élargis, taux longs élevés, risque de correction du Nasdaq) ; 3) une baisse des taux qui masque des tensions (rendements en baisse mais spreads en hausse, ce qui peut piéger ceux qui n'utilisent que les corrélations classiques). Elle conclut qu'on ne peut pas analyser les taux indépendamment du crédit.",
      "[31:05] Conclusion : une révolution technologique n'est pas synonyme de hausse permanente des marchés ; l'enjeu est de savoir si les bénéfices justifieront les investissements et compenseront leur coût de financement. Elle dit ne pas annoncer un crash ni donner un biais haussier ou baissier, et renvoie au live club pour trader en direct ; l'objectif est que chacun construise sa propre réflexion."
    ]
  },
  {
    "id": "42",
    "auteur": "melanie",
    "titre": "Core Content ICT 2017 mois 12 : analyse top down du mensuel à l'intraday",
    "type": "pdf",
    "sujet": "PDF",
    "date": "2026-05-26",
    "pages": 118,
    "lien": "https://t.me/c/1930901866/34/42",
    "mots": [
      "top down analysis",
      "analyse descendante",
      "bias monthly",
      "biais mensuel",
      "tendances saisonnières",
      "seasonal tendencies",
      "quarterly shift",
      "taux d'intérêt",
      "COT",
      "open interest",
      "PD array matrix",
      "CBDR",
      "Asian range",
      "FLOUT",
      "SMT",
      "killzones",
      "turtle soup",
      "breaker",
      "OB"
    ],
    "resume": "PDF de notes publié par Mélanie, qui reprend le Core Content ICT 2016/2017, mois 12 (une page d'introduction sur les commodity mega-trades du mois 11). Il déroule une analyse top down en quatre vidéos. Vidéo 1, long terme : comment obtenir un bias monthly (saisonnalité, changement trimestriel, différentiels de taux d'intérêt, profil de marché, intermarché, structure, PD arrays arrondis à des niveaux clés). Vidéo 2, intermédiaire (weekly) : force relative, COT, sentiment de marché, profil et structure, avec un exemple sur l'AUDUSD. Vidéo 3, court terme (daily et H4) : hedgers commerciaux, open interest, flux d'ordres institutionnel, profil hebdomadaire, SMT, breakers journaliers. Vidéo 4, intraday : jours de la semaine, IPDA true day, killzones, CBDR, Asian Range, FLOUT, profils intraday, projection du range moyen, six patterns ICT et un exemple sur l'or. Beaucoup de pages d'exemples sont des captures de graphiques avec peu de texte.",
    "points": [
      "(p. 7) L'analyse part du temps d'abord, puis du prix : tendances saisonnières du mois, cycles trimestriels des trois ou quatre mois à venir, puis différentiels de taux d'intérêt.",
      "(p. 19) Quarterly shifts : on regarde la tendance de 9 à 18 mois sur le graphique mensuel, par les bougies mensuelles et non par des moyennes, pour chercher à justifier le prochain changement trimestriel dans le sens de cette tendance.",
      "(p. 22) Taux d'intérêt : comparer les taux des banques centrales (site Investing.com) et associer un pays à taux élevé avec un pays à taux faible pour former une paire et adopter un biais fondamental.",
      "(p. 30) Key price levels : chaque PD array est arrondi au niveau le plus proche en 0, 5 ou 10 ; les premium au-dessus du prix sont arrondis vers le bas, les discount sous le prix vers le haut.",
      "(p. 32) Bias monthly défini : tendance saisonnière, quarterly shift anticipé, paires fortes contre faibles selon les taux, profil de marché (trend, retracement ou consolidation), confirmation intermarché, choix d'une jambe de structure, PD arrays à niveau clé.",
      "(p. 42) COT : les commerciaux établissent les sommets et creux, les grands fonds ont raison dans la zone intermédiaire ; on utilise les commerciaux pour repérer les extrêmes.",
      "(p. 64-65) Commercial hedging : on prend le max et le min des positions nettes des commerciaux sur 12 mois (ou 6 mois), on coupe la fourchette en deux ; au-dessus de la moitié ils sont haussiers, en dessous baissiers.",
      "(p. 66) Open interest, utilisé à partir du daily : baisse d'environ 15 % ou plus avec un prix en discount sur un HTF pour le cas haussier, hausse d'environ 15 % ou plus avec un prix en premium pour le cas baissier.",
      "(p. 71-73) Weekly profile : la plage hebdomadaire se forme surtout entre mardi et jeudi ; après lundi le texte estime à environ 60 % les chances de prévoir le profil, puis environ 70 % après les scénarios du mardi.",
      "(p. 88-90) IPDA True Day : l'essentiel du volume quotidien se concentre entre 3h et 10h heure de New York ; killzone de Londres en premier point d'entrée, New York en second, clôture des positions intraday entre 10h et 11h heure de New York.",
      "(p. 98-100) FLOUT : plus haut et plus bas du CBDR jusqu'à la fermeture de l'Asian Range (minuit, heure de New York), la moitié de cette plage sert de déviation standard projetée depuis le milieu de la plage.",
      "(p. 106-112) Six patterns ICT présentés (bullish 1 à 3, bearish 1 à 3) : FVG avec prise de stops, turtle soup, breaker."
    ]
  },
  {
    "id": "42375",
    "auteur": "melanie",
    "titre": "Core content, mois 3 : sélection des timeframes, familles de setup et construction d'un modèle de trading",
    "type": "video",
    "sujet": "Core content by MELMOM",
    "date": "2026-12-04",
    "duree": "30 min",
    "lien": "https://t.me/c/1930901866/22809/42375",
    "mots": [
      "sélection des timeframes (time frame)",
      "top-down",
      "fractalité",
      "monthly",
      "weekly",
      "daily",
      "H4",
      "M15",
      "premium",
      "discount",
      "equilibrium",
      "order block (OB)",
      "turtle soup",
      "fair value gap (FVG)",
      "buy-side liquidity",
      "sell-side liquidity",
      "modèle de trading",
      "backtesting",
      "journal"
    ],
    "resume": "Première vidéo du mois 3 du Core Content, où Mélanie suit le Mentorship ICT 2016 dans un cours théorique (surtout sur PDF), avant de passer sur les graphiques au cours suivant. Elle explique comment choisir son unité de temps selon son type de trading, distingue timeframe d'analyse et timeframe d'exécution, et présente cinq profils de traders. Avec un exemple de mouvement baissier, elle descend du monthly au weekly puis au daily (top-down, fractalité), introduit le découpage d'un range en quatre parties avec equilibrium, premium et discount, puis trois familles de setup : order block, turtle soup et fair value gap. Elle montre comment bâtir un biais daily, puis les éléments d'un modèle de trading, une checklist d'exécution et un exercice de backtesting sur 100 trades historiques, avant une conclusion sur l'association du contexte et des configurations.",
    "points": [
      "[00:38] Beaucoup de traders apprennent order blocks, fair value gap ou prises de liquidité sans comprendre dans quel contexte les utiliser ; le mois 3 vise à comprendre le prix dans sa globalité et à construire son propre modèle de trading.",
      "[01:58] Quatre grandes catégories d'unités de temps : monthly (trading de position, vision long terme), weekly (swing trading), daily (référence du court terme), H4 et inférieures (day trading) ; à [02:20] elle insiste pour différencier timeframe d'analyse et timeframe d'exécution, qui doivent s'emboîter.",
      "[03:01] Cinq profils : trend trader (dans le sens du monthly et du weekly), swing trader, contrariant (retournements aux extrêmes), short-term trader (range hebdomadaire, positions de 1 à 5 jours) et day trader ; à [03:55] elle cite le modèle de day trading d'ICT, où les positions sont clôturées au plus tard à 14h New York.",
      "[06:48] Sur l'exemple baissier au monthly, trois phases : expansion (mouvement initial), retracement (correction dans le mouvement) et continuation (reprise de la direction initiale) ; à [08:12] elle demande de définir une idée et un point d'invalidation.",
      "[08:25] Fractalité et top-down : une bougie monthly contient plusieurs semaines, une weekly plusieurs journées, une journée plusieurs mouvements intraday ; on ne change pas de mouvement, seulement d'échelle d'observation, en partant d'une vision globale pour descendre vers des configurations plus précises.",
      "[13:07] Découpage d'un mouvement de référence en quatre parties égales (niveaux 0, 25%, 50%, 75%, 100%) ; le 50% est l'equilibrium, au-dessus on est en premium et en dessous en discount ; à [14:33] être en premium ne signifie pas automatiquement vendre, ni être en discount acheter ; à [15:01] placer ce découpage est un outil de localisation du prix, pas forcément un signal d'entrée.",
      "[15:24] Trois grandes familles de setup : order block, prises de liquidité (turtle soup) et fair value gap ; à [16:27] elle conseille de choisir une seule famille, de l'apprendre dans différents contextes et de développer des règles précises autour d'elle.",
      "[17:30] Order block : le contexte de la bougie et ce que le prix fait ensuite comptent, et ce n'est pas une zone qui oblige le prix à réagir ; à [18:40] identifier un order block et savoir le trader sont deux compétences différentes.",
      "[18:55] Turtle soup : au-dessus des anciens hauts se trouvent des stops de vendeurs et des ordres d'achat de traders de breakout, ce qu'elle appelle la buy-side liquidity ; on observe si le prix réintègre le range avec des éléments de configuration, et il ne faut jamais vendre automatiquement un haut parce qu'il est pris.",
      "[20:20] Fair value gap : zone que le prix a traversée rapidement, avec peu de chevauchement entre les mouvements, vue comme un déséquilibre dans lequel le marché peut revenir pour un rééquilibrage.",
      "[21:21] Biais daily : une hypothèse, pas une certitude, construite à partir du monthly et du weekly, puis des zones d'intérêt sur daily, H4 et H1, puis de l'exécution sur un timeframe comme le M15, le M5 ou le M1.",
      "[22:47] Un modèle de trading est un ensemble de règles : direction et localisation, configuration et confirmation, invalidation (le stop doit correspondre à l'invalidation du scénario), taille de position selon le risque, horaires, règles de sortie et conditions où l'on ne prend aucune position ; à [24:31] elle propose une checklist d'exécution à garder près de l'écran.",
      "[26:10] Exercice de backtesting : un seul actif, une seule configuration, des règles définies avant, 100 trades historiques en incluant les perdants, avec notes du biais HTF, de la zone d'intérêt, de l'entrée, du stop, de l'objectif et du résultat en R ; à [27:17] son exemple : 40% de positions gagnantes, gain moyen de 3 R, perte moyenne de 1 R, soit 0,6 R par position avant les coûts.",
      "[28:45] Conclusion : un order block, une prise de liquidité ou un fair value gap sans contexte restent une simple zone, un dépassement de niveau ou un déséquilibre ; ce qui compte est de les associer à une lecture cohérente du marché."
    ]
  },
  {
    "id": "43",
    "auteur": "melanie",
    "titre": "Core content mois 8 : modèle de day trading ICT (daily range, CBDR, profils intraday, quand éviter Londres, 0 GMT)",
    "type": "pdf",
    "sujet": "PDF",
    "date": "2026-05-26",
    "pages": 74,
    "lien": "https://t.me/c/1930901866/34/43",
    "mots": [
      "day trading",
      "daily range",
      "ADR",
      "IPDA true day",
      "CBDR",
      "Asian range",
      "killzone",
      "Londres",
      "Judas swing",
      "AMD",
      "Po3",
      "Weekly Open",
      "OSOK",
      "standard deviation",
      "0 GMT",
      "stop loss"
    ],
    "resume": "Notes de Mélanie (Mel-Mom-Trader) sur le « Core content mois 8 » consacré au modèle de day trading ICT. L'objectif annoncé est de capitaliser sur 65-70% du daily range, avec très peu de trades. Le PDF détaille les critères d'un daily setup (orderflow HTF, IPDA, jour de la semaine, moment de la journée), le découpage de la semaine à partir du Weekly Open, la définition du daily range (Asian range, killzones, IPDA true day, CBDR et ses standard deviations), puis des checklists Londres et NY. Il présente ensuite les profils intraday vendeur, les cas où éviter Londres, les trades à haute probabilité (achats, placement du stop, prises de profit), et finit par l'intégration d'entrées intraday dans un setup HTF avec l'ouverture 0 GMT et un stop basé sur l'ADR 5 jours. De nombreuses pages sont des graphiques.",
    "points": [
      "(p. 2) Objectif du modèle : profiter du mouvement intraday (24h) et viser 65-70% du daily range ; il faut être très sélectif, on ne trade pas tous les jours, et on trade uniquement dans le sens de la tendance HTF.",
      "(p. 3) 1-2 setups par jour max, avec un SL limité ; 50pts sur une journée à 150pts est présenté comme un super résultat ; on privilégie les killzones ou ouvertures de session, le temps étant un facteur déterminant.",
      "(p. 4) Jour de grosse news (ex. FOMC, NFP) = no trade, car trop imprévisible ; capturer une portion du daily range est déjà une victoire.",
      "(p. 8) Jours de la semaine : mardi bon jour, en haussier le bas de la semaine se crée pendant Londres (70%) ; mercredi scénario idéal ; jeudi peut faire un reversal de semaine pendant NY ou London close ; vendredi petit move, sauf zones non atteintes jeudi.",
      "(p. 17) Définir le daily range : Asian range 20h-00h ; London killzone 1:00am-5:00am (2-4) ; NY killzone 7:00am-10:00am.",
      "(p. 19) IPDA true day : commence à 00:00am EST (NY time) et se termine à 3:00pm, début et fin d'un cycle interbank de 24h ; l'open CME à 8:20 est ajouté (p. 21).",
      "(p. 23) CBDR : 2:00pm-8:00pm ; range idéal de moins de 40 pips, préférence 20-30 pips ; on peut utiliser mèches ou corps (ICT aime les corps).",
      "(p. 24) Checklist actuelle : déterminer le Weekly Open le dimanche et l'étendre jusqu'à jeudi sur H1 ; au-dessus du WO biais long, sous le WO biais short.",
      "(p. 27) AMD / Po3 s'applique chaque jour et chaque semaine ; CBDR et Asian = A, Londres = M, NY = D.",
      "(p. 41-42) Quand éviter Londres : lendemain d'une expansion de plus de 2x l'expansion moyenne des 5 derniers jours, après 3 jours de bougies daily acheteuses on évite les buy pendant Londres (après 3 jours de daily short, on évite les short), après un FOMC avec gros mouvements, avant le NFP du vendredi, avant un jour férié.",
      "(p. 58-59) Placement du SL et prises de profit : pas de BE avant au moins 40% du daily range ; turtle soup SL 15-30pts sous l'entrée ; un petit partiel à 30 points de profit ; autres repères : 2 stdv de l'Asian ou du CBDR, PDH, 50% d'un range H1, ADR.",
      "(p. 62-69) Entrées intraday dans un setup HTF : surveiller 0 GMT et l'ouverture de minuit NY ; en biais bullish, buy à 0 GMT avec un SL égal à l'ouverture 0 GMT moins l'ADR 5 jours (exemple EURUSD : ADR 5j 76 pips, ouverture 1.0840, SL 1.0764)."
    ]
  },
  {
    "id": "44",
    "auteur": "melanie",
    "titre": "Core content ICT mois 7 : trading à court terme (ranges Monthly et Weekly, weekly profiles, IPDA 20/40/60 jours, OSOK)",
    "type": "pdf",
    "sujet": "PDF",
    "date": "2026-05-26",
    "pages": 154,
    "lien": "https://t.me/c/1930901866/34/44",
    "mots": [
      "short term trading",
      "PD arrays",
      "premium",
      "discount",
      "Monthly range",
      "Weekly range",
      "weekly profiles",
      "Classic Tuesday",
      "Turtle Soup",
      "IPDA data ranges",
      "20 40 60 jours",
      "OSOK",
      "One Shot One Kill",
      "low resistance liquidity run",
      "Fibonacci",
      "FVG",
      "OB"
    ],
    "resume": "Notes de trading intitulées « Core content ICT 2016/2017 », mois 7, publiées par Mélanie : le PDF reprend et résume huit vidéos du cours ICT sur le trading à court terme (quelques jours à une semaine). Il traite d'abord les ranges Monthly et Weekly et la matrice des PD arrays (de premium à discount ou inversement), avec un exemple USDJPY. Viennent les weekly range profiles (Classic Tuesday low of week, Wednesday low, reversal du jeudi, seek and destroy du vendredi), les templates de manipulation de market maker avec extensions de Fibonacci, puis les IPDA data ranges sur 20, 40 et 60 jours combinés aux PD arrays. Les vidéos suivantes portent sur les low resistance liquidity runs en consolidation puis en tendance, les retournements intrasemaine et le modèle One Shot One Kill, dont la procédure est listée à la fin. Beaucoup de pages sont des graphiques.",
    "points": [
      "(p. 2) Trading court terme sur quelques jours à 1 semaine, dans la direction du biais weekly ; le setup doit être limpide, sinon on ne force pas ; c'est ce qui demande la plus grosse discipline.",
      "(p. 3-4) Matrice des PD arrays : si on est bearish, on veut un Monthly PD array premium pour aller chercher un weekly PD array discount ; depuis un premium mensuel on vise un discount hebdomadaire, et inversement.",
      "(p. 11) Short Weekly vers Daily : départ en zone premium weekly, cible en zone discount daily, entrée sur le H1 ; cette méthode est appelée « one-shot, one-kill setup ».",
      "(p. 31-33) Jours de la semaine : les bas de la semaine se forment généralement lundi, mardi et mercredi ; en marché haussier, si le haut formé entre lundi et mercredi est cassé, cela confirme un mouvement vers la zone premium identifiée.",
      "(p. 34-36) Weekly profiles : Classic Tuesday Low of Week (lundi au-dessus d'une zone clé sans la toucher, mardi manipulation dans la zone discount, puis hausse) ; Classic Wednesday low of the week sur le même schéma.",
      "(p. 39-40) Consolidation et reversal le jeudi : le prix teste et rejette le bas (ou le haut) de la semaine ; le profil baissier est dit souvent présent en semaine de FOMC.",
      "(p. 43) Seek and destroy du vendredi : profil neutre, présenté comme classique des semaines de NFP en juillet et août, généralement difficile à anticiper avec certitude.",
      "(p. 50) Classic Tuesday low : cible une zone premium (PD array ou extension de Fibonacci 127%, 168%, ou 100% pour un swing parfait), niveaux situés dans une unité de temps inférieure à celle utilisée pour identifier le point bas.",
      "(p. 66-67) Reversal du jeudi haussier : fausse cassure sous un ancien plus bas = « Turtle Soup Long », objectif sur les buy stops hebdomadaires ; l'annonce FOMC (2:00 PM EST) ou les données sur l'emploi (8:30 AM EST) déclenchent souvent ces fausses cassures ; sur les annonces de la FOMC, utiliser de petites positions et attendre une confirmation après la réaction initiale.",
      "(p. 83-87) IPDA data ranges : l'algorithme remonte sur les 20, 40 et 60 derniers jours de trading (environ 1, 2 et 3 mois) ; on regarde au-dessus du prix en premium et en dessous en discount ; un PD array déjà utilisé est « épuisé ».",
      "(p. 121) OSOK : pour débuter viser 30 à 50 PIPs par semaine, puis 50 à 75, puis 75 à 100 ; le texte ne vise pas plus de 100 PIPs et préfère 50 à 75.",
      "(p. 150-152) Modèle OSOK, procédure : PD arrays sur HTF, taux d'intérêt, tendances saisonnières, analyse des swings jusqu'au 60 minutes, weekly profiles, données COT, run à faible résistance (vendre en premium, cibler un discount), confirmation inter-marchés."
    ]
  },
  {
    "id": "45",
    "auteur": "melanie",
    "titre": "La théorie des order blocks (mentorat ICT, core content mois 4)",
    "type": "pdf",
    "sujet": "PDF",
    "date": "2026-05-26",
    "pages": 58,
    "lien": "https://t.me/c/1930901866/34/45",
    "mots": [
      "order block (OB)",
      "bloc d'ordre",
      "mitigation block",
      "breaker block",
      "rejection block (bloc de rejet)",
      "reclaimed order block",
      "propulsion block",
      "vacuum block",
      "mean threshold",
      "MSS",
      "FVG",
      "turtle soup",
      "liquidité",
      "HTF"
    ],
    "resume": "PDF de 58 pages publié par Mélanie (« Notes trading », signé Melmom), qui reprend le contenu du mentorat ICT « Core content mois 4 » et cite Michael J. Huddleston dans la définition de l'order block. Surtout des graphiques annotés, avec peu de texte. Il définit l'order block (OB), donne un exemple de bullish OB avec ses règles d'entrée et de stop, puis déroule un exemple multi-timeframe sur le DXY (monthly, weekly, daily). Viennent ensuite les différents types de blocs : mitigation block, breaker block, bloc de rejet (turtle soup), reclaimed order block, bloc de propulsion et vacuum block. Le texte donne des définitions et des repères d'entrée, de stop et de validation pour chacun.",
    "points": [
      "(p. 4) Définition simple de l'OB : la dernière bougie haussière (dans un mouvement baissier) ou baissière (dans un mouvement haussier) avant un déséquilibre clair du prix (impulsion).",
      "(p. 6) Tous les OB ne sont pas valides : le texte cite comme filtres la structure de marché (MSS), Premium/Discount, FVG et le contexte HTF.",
      "(p. 7) Bullish orderblock : validé lorsque son plus haut est franchi par une bougie formée ensuite ; le plus bas de l'OB est un emplacement de stop loss relativement sûr, et juste sous les 50 % de la plage de l'OB est cité comme bon emplacement pour remonter le stop loss une fois que le prix s'est éloigné de l'OB.",
      "(p. 9) Entrée sur le retest de l'OB ; SL agressif sous le mean threshold (50 % de l'OB), SL safe sous l'OB ; partiels sur les buystops ; on prend surtout en compte le corps de la bougie.",
      "(p. 16) ICT TIPS : pour un OB de haute qualité, ICT aime voir la bougie qui valide l'OB faire au moins 2 à 3 fois la taille de la bougie de l'OB.",
      "(p. 11) Exemple sur le DXY Monthly : prise de liquidité, création d'un OB, CISD, puis retour du prix dessus (août 2016) ; fractalité : au retour dans l'OB Monthly, des OB apparaissent en LTF (daily ou H4).",
      "(p. 22) Mitigation block : quand le prix revient au point de référence « A », les positions longues prises entre « A » et « B » peuvent être « atténuées » à cause de la perte subie lors de la chute de « B » à « C ».",
      "(p. 33) Bearish breaker block : le creux le plus récent avant qu'un ancien sommet ne soit franchi ; les acheteurs de ce creux, voyant ce niveau cassé à la baisse, chercheront à limiter leurs pertes (mitigation) ; p. 35 décrit la version haussière.",
      "(p. 41) Bloc de rejet (turtle soup sell) : plus haut établi avec de longues mèches supérieures, le prix remonte au-dessus du corps des bougies pour liquider la Buy Side Liquidity avant de décliner.",
      "(p. 45) Reclaimed orderblock : bougie ayant servi à acheter le prix (version haussière) ; p. 48 la version baissière, pour les positions short.",
      "(p. 50) Bloc de propulsion : les 50 % (meantreashold) doivent tenir ; p. 51 le prix ne doit pas revenir aux 50 %, on veut une réponse immédiate et agressive, sinon l'idée de trade n'est pas bonne.",
      "(p. 53) Vacuum block : « gap » créé après un événement de volatilité (ex. rapport NFP, ou ouverture de session sur les marchés à terme) ; p. 55 on cherche un OB qui empêcherait de clôturer le gap, avec SL sous l'OB et réponse immédiate."
    ]
  },
  {
    "id": "46",
    "auteur": "melanie",
    "titre": "Notes du mentorat ICT 2024, partie 2 (tape reading, high et low resistance, du 7 au 28 octobre)",
    "type": "pdf",
    "sujet": "PDF",
    "date": "2026-05-26",
    "pages": 92,
    "lien": "https://t.me/c/1930901866/34/46",
    "mots": [
      "tape reading",
      "high resistance (HRLR)",
      "low resistance (LRLR)",
      "DOL (draw on liquidity)",
      "RTH gap",
      "overnight range",
      "dealing range",
      "quadrants",
      "FVG",
      "IFVG (inverse FVG)",
      "breaker",
      "turtle soup",
      "macro 50-10",
      "NWOG",
      "NDOG",
      "gallow"
    ],
    "resume": "PDF de 92 pages publié par Mélanie (page de titre « Notes trading, Mentorship 2024 ICT, Partie 2 »), qui reprend le mentorat ICT 2024 : chaque page de notes porte un en-tête de date (du 07 au 28 octobre) et le titre de la séance, avec des captures de graphiques et de courtes notes en français. Les notes reprennent ce qu'ICT montre en direct : tape reading de plusieurs matins, lecture des journées high resistance et low resistance, revue de CPI et de PPI, utilisation du RTH gap, de l'overnight range, des quadrants d'un dealing range, des FVG et de leurs inversions, des macros, des NWOG et NDOG, une journée sur un marché décorrélé (YM, ES, NQ), un nouveau PD array appelé le gallow, puis des règles de discipline et de gestion de trade. Surtout des graphiques annotés avec peu de texte.",
    "points": [
      "(p. 6) Tape reading du 07 octobre : quand le prix passe beaucoup de temps dans ses inefficacités, c'est un signe de high resistance ; ces jours-là, la note conseille d'attendre ses setups low resistance plutôt que de trader frustré et stressé, ce qui crée un mauvais mindset.",
      "(p. 8) Le biais pour l'AM est toujours le retour au RTH gap ; 50 % du RTH gap atteint, DOL atteint même si on n'a pas tradé.",
      "(p. 21) ICT utilise toujours au moins 3 éléments pour entrer dans un trade (pas seulement un FVG, un OB ou un breaker), sinon le trade reste de basse probabilité ; p. 22 exemple : un FVG bullish à l'intérieur d'un bullish breaker, après avoir pris de la liquidité opposée.",
      "(p. 14) Si le DOL est le PWH, il faut avoir des objectifs dans cette direction (ex. les 50 % de la mèche daily, ou les 0.75 % de la mèche) ; on peut ne pas avoir raison sur son DOL et être profitable quand même. ICT appelle « premium wick » une mèche en haut de bougie et « discount wick » une mèche en bas.",
      "(p. 24) Premium et discount sont définis entre le SMR et la target finale ; tout ce qui est en premium peut être ajouté (add in), tout ce qui est en discount non.",
      "(p. 28-29) Overnight range : on prend le plus haut et le plus bas entre 00:00 NY time et 5:00 am (sans les bougies de minuit et de 5:00 am), on mesure le dealing range et on pose les quadrants ; ce concept ne s'utilise que dans un grand range daily (consolidation HTF), pas en tendance (p. 29 et p. 36).",
      "(p. 32) Exemple du 15 octobre : une FVG bullish se forme juste sous le lower quadrant de l'overnight range lors de la macro de 5:50-6:10, puis devient un reclaimed FVG ; p. 36 la note insiste sur les macros 50-10, plus sensibles car l'algo est programmé pour faciliter la distribution pendant ces macros.",
      "(p. 38) Les PD arrays bullish utilisés pendant l'overnight peuvent servir à l'inverse : IFVG, inversion OB, inversion breaker (tout ce qui n'est plus respecté peut être utilisé dans l'autre sens).",
      "(p. 42) Meilleurs FVG : premium/discount, niveau clé et temps, valable pour tous les PD arrays ; sur la 2e entrée (retour dans le breaker et appui sur les 0.75 % de la SIBI daily), ICT ne rentre pas directement, il attend du displacement.",
      "(p. 43-49) Marché décorrélé du 16 octobre : trade en low probability, RTH gap ridicule, YM monte, ES squatte, NQ short ; même pour ICT c'est difficile d'être précis quand chaque actif fait ce qu'il veut, et le biais NQ a été pris en fonction des EQH de ES.",
      "(p. 54) Le 17 octobre, ICT introduit un nouveau PD array, le gallow ; la note dit que ICT a 81 PD arrays et autant d'inversés, et que bias et narrative sont deux choses différentes (la narration est le comment et le pourquoi du daily bias). La note dit aussi de faire attention au premier FVG de la semaine, le lundi, et de l'étendre sur toute la semaine pour observer ; p. 61 le gallow est un fibo (50 %) posé entre le haut de la mèche de l'annonce et le haut des EQH.",
      "(p. 69-70) Protocole d'ouverture d'un RTH gap : référence = clôture de vendredi (un lundi) ; si on ouvre en dessous, biais bullish pour les 30 premières minutes avec un retour aux 50 % attendu entre 9:30 et 10:00 ; sans news, on se concentre sur les hauts et bas de sessions.",
      "(p. 82) LRLR (bullish) : les bougies baissières supportent le prix et les FVG ne sont pas comblés entièrement ; high resistance : beaucoup d'allers-retours et chaque FVG est fermé complètement ; IOFED est décrit comme un mécanisme d'entrée où l'on revient dans un FVG dont une partie reste ouverte ; « ALL YOU NEED IS A DOL ».",
      "(p. 85) Règle du 28 octobre : pas de news de 8:30 à 10:00 un lundi, on ne trade pas l'AM mais le pré-market ; la note dit que chaque lundi de NFP on peut trader et que le mercredi matin AM est un STOP pour la semaine.",
      "(p. 86-87) Gestion et discipline : se demander si le plan est toujours valide et sortir si non, viser le premier objectif plausible vers le DOL (le prix n'a pas à l'atteindre pour être rentable), préférer de petits objectifs réguliers (exemple de 35 points au lieu de 100, de 200 $ par jour) ; p. 91-92 le SL en LRLR est au-dessus de la bougie qui fait la SIBI, en high resistance au-dessus de la première bougie."
    ]
  },
  {
    "id": "47-1",
    "auteur": "melanie",
    "titre": "Notes du mentorat ICT 2024, partie 1, 1 : débuts du mentorat (épisodes 1 à 7, NWOG et NDOG, IFVG, EQH et EQL, mindset)",
    "type": "pdf",
    "sujet": "PDF",
    "date": "2026-05-26",
    "pages": 500,
    "lien": "https://t.me/c/1930901866/34/47",
    "mots": [
      "NWOG",
      "NDOG",
      "event horizon",
      "EQH",
      "EQL",
      "IFVG (inverse FVG)",
      "SIBI",
      "BISI",
      "immediate rebalance",
      "standard deviation (STDV)",
      "judas",
      "DOL",
      "CPI et PPI",
      "3 drive pattern",
      "macros"
    ],
    "resume": "Première partie (pages 1 à 83) d'un PDF de 500 pages, publié par Mélanie dans le sujet PDF : ses notes personnelles (signées « Notes de Mélanie Sara Sommer » à la page 500) qui reprennent le mentorat ICT 2024 épisode par épisode, avec minutages de la vidéo, captures de graphiques et courtes notes. Cette partie couvre les épisodes 1 à 7, à partir du 05/08/2024 : psychologie de trading, l'event horizon (50 % entre deux NWOG ou deux NDOG), les graphiques en M15, M5, M1, les plages horaires 7h, 8h, 9h, la recherche d'EQH et d'EQL, l'IFVG, l'immediate rebalance, le volume, les NWOG et NDOG comme cibles, l'attente du judas, la prise en compte de CPI et PPI, le 3 drive pattern, les macros et le mindset (processus, pratique, compétence ; trader sans se soucier des réseaux).",
    "points": [
      "(p. 3) Event horizon : c'est le niveau des 50 % entre 2 NWOG ou 2 NDOG ; le prix essaie de le combler mais n'a pas besoin d'aller jusque là haut, la question est de savoir où sont les « low hanging fruit ».",
      "(p. 4) Time frames M15, M5, M1 : chercher des EQH et EQL faits juste avant son laps de temps ; si on en a des deux côtés, attendre qu'un côté soit pris pour cibler l'autre.",
      "(p. 9) Charts organisés et uniformes, M15 utilisé comme HTF pour l'intraday ; lignes verticales sur 7am, 8am et 9am ; on ne regarde rien avant 7am et on ne cherche pas d'EQH ou EQL avant 7am (on ne se réfère pas à la London ici) ; la s15 seulement si l'entrée idéale sur la M1 a été ratée.",
      "(p. 11) IFVG : la première FVG créée avant le stop run sert d'IFVG, donc de confirmation de changement dans la livraison du prix ; un volume imbalance sous la FVG s'incorpore à la FVG ; le modèle consiste à trader direction NWOG ou NDOG tout en prenant les objectifs les plus proches.",
      "(p. 13) On ne se réfère à la London que si le prix a pris le London high ou low ; revenir une 3e fois dans une FVG la rend low probability ; la manipulation de l'open se mesure avec la standard deviation, en combo avec un ancien haut ou bas, pour avoir un DOL plausible.",
      "(p. 15) Immediate rebalance : une grosse bougie complètement couverte par la suivante, sans déséquilibre ouvert ; quand on perd le nord, on dézoome ; voir le prix faire ce qu'on avait prédit est très addictif, il faut enlever l'adrénaline.",
      "(p. 18) Ce n'est pas le volume qui fait bouger le prix, le volume précède le prix : il y aura plus de volume dans la zone où des stops ont été pris.",
      "(p. 21) NDOG : le marché ferme à 5pm (sauf le vendredi) et réouvre à 6pm, la fermeture de 4:59pm à l'ouverture de 6pm est le NDOG ; garder 5 NWOG (5 semaines) et 5 NDOG (5 jours) ; le marché va là où il y a le plus de déséquilibres et vient re-pricer les NWOG et NDOG.",
      "(p. 22) On attend toujours son judas : si des EQH se forment après 7:00 alors qu'un NDOG existe, on s'attend d'abord à la prise des EQH avant d'aller vers le NDOG ; on couple narration et création de liquidité (engineering liquidity).",
      "(p. 24) Mindset : pour être rentable, processus, pratique, compétence, dans cet ordre.",
      "(p. 27) Si le prix revient dans la FVG sans toucher les 50 % puis ferme en dessous, la bougie verte d'après est un bearish order block ; quand le prix ne revient pas au CE, le marché montre qu'il n'a pas envie de reverse.",
      "(p. 32) Même sans news à 8:30, l'ouverture de 8:30 est regardée car l'élément temps est là ; l'algo fait un spooling à 8:30 dans tous les cas, et avant une grosse annonce il est classique d'être pris en sandwich entre 2 NDOG.",
      "(p. 61 et 63) Jours CPI et PPI : très durs à prédire et extrêmement manipulés, d'où l'intérêt de les laisser passer et de trader après l'open ; les chiffres publiés n'intéressent pas, c'est le temps et le moment du mouvement qui comptent.",
      "(p. 75) Dans un 3 drive pattern, on mesure le premier bas et le premier haut, on fait une projection et on s'attend à un retour dans les 50 %.",
      "(p. 82 et 83) Pour entrer, attendre le retracement dans la FVG, son rejet, puis la formation d'un OB et entrer sur l'OB avec SL sous l'OB (macro 10:50-11:10) ; on met son focus sur les macros car le prix est clair, le reste du price action hors macro est du chop ; étudier le price action chaque jour, mais ne pas trader chaque jour."
    ]
  },
  {
    "id": "47-2",
    "auteur": "melanie",
    "titre": "Notes du mentorat ICT 2024, partie 1, 2 : IOFED, RTH gap, opening range, TGIF et lunch (épisodes 8 à 13)",
    "type": "pdf",
    "sujet": "PDF",
    "date": "2026-05-26",
    "pages": 500,
    "lien": "https://t.me/c/1930901866/34/47",
    "mots": [
      "IOFED",
      "RTH gap",
      "opening range",
      "opening range GAP",
      "TGIF",
      "lunch hour",
      "turtle soup",
      "OB inversé",
      "IFVG",
      "balanced price range (BPR)",
      "quadrants",
      "partiels",
      "daily volume imbalance"
    ],
    "resume": "Deuxième partie (pages 84 à 166) du PDF de 500 pages publié par Mélanie dans le sujet PDF : ses notes sur le mentorat ICT 2024, épisodes 8 à 13 (ces notes mentionnent notamment un NDOG du 16 août, un NDOG du 20 août et la vidéo du 13 août). On y trouve la lecture des bougies et des mèches (toujours noter le CE), l'IOFED (OB + FVG), les OB et FVG inversés, le balanced price range, la turtle soup, l'opening range et l'opening range GAP, le RTH GAP, le lunch hour, le TGIF et le retracement de 20 % à 30 % du weekly range, les règles de partiels, la règle d'un trade par jour, la validité des EQH, le runner jusqu'à 3:45pm, plus des rappels de discipline (ne pas chasser le prix, étudier par soi-même, les screens ne suffisent pas). Plusieurs pages montrent des trades de Mélanie.",
    "points": [
      "(p. 85) Quand il y a une bougie, elle doit toujours attirer l'attention et on note son CE, toujours.",
      "(p. 88) Astuce ICT (min 39:50) : il met un petit cercle sur les swings daily pour avoir un plan de la structure du marché ; des swing highs plus bas qu'un regroupement de swing highs indiquent un price run intermédiaire.",
      "(p. 90) IOFED, « institutionale orderflow entry drill », c'est OB + FVG ; la question à se poser est « qui est la victime dans la pièce ? », savoir où le marché veut prendre de la liquidité.",
      "(p. 91) Quand il n'y a pas de NDOG, on utilise le prix d'ouverture de 6pm, car c'est le first print et l'algo va revenir dessus ; les OB peuvent aussi être inversés.",
      "(p. 95) Pas toutes les FVG deviennent des IFVG ; dans ses bearish PD arrays, la note veut voir au moins le upper quadrant rester ouvert ; ce price action est du « trading inside the range ».",
      "(p. 98) Fib projeté sur le range de la buyside of the curve : la target est à STDV -0.25, juste sous la sellside.",
      "(p. 99) Turtle soup : tout en haut du range, pas en plein milieu ; prise de buyside ou sellside avec un PD array juste au-dessus ; entrées très difficiles qui demandent une compréhension avancée du marché.",
      "(p. 111) Opening range : les 30 premières minutes de 9:30am à 10:00am, on mesure le mouvement et on y met des quadrants ; opening range GAP : le RTH GAP (fermeture de la veille à l'ouverture 9:30am du jour) ; chaque opening range GAP peut être utilisé pour les 3 jours suivants.",
      "(p. 115) Lunch hour : période de 2h classique, 11:30am-13:30pm ; après un run plus haut avec quasi 0 retracement, on peut anticiper un retracement pendant le lunch vers le premier bas après 10am.",
      "(p. 119) TGIF peut commencer à se former dès 13:00pm le jeudi, et on anticipe jusqu'à la clôture du vendredi un retracement de 20 % à 30 % dans le weekly range ; une fois ce retracement fait, on ne retrade pas dans l'incertitude.",
      "(p. 124, 157 et 163) Règle de partiel : si un STH se forme avant que le run aille à la target à au moins 50 % du mouvement, on prend un partiel (mesure de l'entrée à la target) ; laisser un contrat (un runner) jusqu'à 3:45pm pour capter les gros mouvements ; quand on est long, passer un STH = prendre un partiel, mieux que de bouger son SL.",
      "(p. 131) Pas de trade pendant l'opening range 9:30-10:00 ; tant que le haut du RTH GAP n'est pas touché, la livraison de buyside est inefficace ou incomplète.",
      "(p. 134) L'entrée doit être précise mais la prise de liquidité n'a pas besoin de l'être ; on doit autoriser le marché à trader ses inefficacités plusieurs fois.",
      "(p. 137) 1 trade par jour ; on ne sera jamais bon à déterminer un daily bias sans pouvoir déterminer un bias de session ; l'IOFED vaut si on rentre avant la FVG en anticipant sa formation.",
      "(p. 143) EQH valides : quand celui de droite est un peu plus bas ; s'il est plus haut, il n'est valide que s'il a fait une mèche au-dessus sans clôture au-dessus."
    ]
  },
  {
    "id": "47-3",
    "auteur": "melanie",
    "titre": "Notes du mentorat ICT 2024, partie 1, 3 : block de rejet, IPDA 60 jours, PDH et PDL, Jackson Hole (épisodes 14 à 21)",
    "type": "pdf",
    "sujet": "PDF",
    "date": "2026-05-26",
    "pages": 500,
    "lien": "https://t.me/c/1930901866/34/47",
    "mots": [
      "block de rejet (rejection block)",
      "block de propulsion (propulsion block)",
      "reclaimed FVG",
      "IPDA 60 jours",
      "event horizon",
      "PDH",
      "PDL",
      "STDV",
      "macros",
      "high resistance liquidity run",
      "mean threshold",
      "OBMT",
      "Jackson Hole",
      "trail stop"
    ],
    "resume": "Troisième partie (pages 167 à 264) du PDF de 500 pages publié par Mélanie dans le sujet PDF : ses notes sur le mentorat ICT 2024, épisodes 14 à 21 (fin août 2024 d'après les dates des NDOG citées). Elle y note le block de rejet, le premier FVG après l'open et sa transformation en IFVG, le minimum de 2 PD arrays pour un trade, la semaine de Jackson Hole, la manière d'annoter ses charts chaque jour, le daily VI, le mean threshold de l'OB, le block de propulsion, l'IPDA et ses 60 jours de trading, le PDH et le PDL comme pot de miel, les partiels et le trail stop, les macros de l'après-midi, les conditions high resistance, avec de longs passages de mindset (épisode 17) et des exercices à faire sur ses propres charts.",
    "points": [
      "(p. 170 et 208) La première question est toujours de savoir si le prix veut revenir au moins aux 50 % du RTH GAP ; l'opening range est un range dynamique sur 30 min, et le premier FVG qui se forme après 9:30 est qualifié de « power house » ; on place ses quadrants sur l'opening range ; p. 208, première FVG après l'open : au moins 9:31, car si on passe en RTH la bougie de 9:30 ne sera pas là ; chaque FVG ne devient pas une IFVG.",
      "(p. 173) Le block de rejet peut servir de reversal pattern (renvoi au core content 2017) ; dès que le prix revient au-dessus du block de rejet à 9:56, c'est une turtle soup.",
      "(p. 175) Minimum 2 PD arrays pour chercher un trade ; un DD est supportable jusqu'au CE d'une bougie immediate rebalanced, où l'on place son SL.",
      "(p. 185) Si « Jackson hole symposium » apparaît au calendrier éco, la semaine sera choppy ; sans partiels on laisse passer ses meilleurs wins ; l'important n'est pas quel PD array, mais quand il se forme.",
      "(p. 193) Avec des EQH et des EQL, on attend que l'un des deux côtés soit pris pour cibler l'autre ; dans 70 % des cas les 50 % du RTH GAP sont récupérés ; la note décrit ensuite un trade avec partiels sur la minor sellside et sur l'opening range low.",
      "(p. 194) Comment annoter ses charts chaque jour, pas seulement les bons jours : HTF PD arrays, opening range high et low, RTH GAP, les 5 derniers NDOG et NWOG, première FVG après l'open.",
      "(p. 196) Daily VI : quand le prix de clôture et le prix d'ouverture de la bougie d'après ne se touchent pas ; on mesure le VI.",
      "(p. 200, 231 et 234) Block de propulsion : un OB suivi d'un autre OB, une forme d'OB qui fonctionne comme accélérateur du prix.",
      "(p. 205) Event horizon : fib entre deux NDOG (ou NWOG) proches, les 50 % sont l'event horizon, en accord avec les 60 jours IPDA (on ne peut pas utiliser un niveau de plus de 60 jours).",
      "(p. 213 et 216) Immediate rebalance : la bougie qui suit une grosse bougie la couvre en intégralité ; si le setup n'est pas obvious, on ne prend rien (sinon c'est du FOMO) ; ne pas forcer son modèle chaque jour.",
      "(p. 220) Mindset (épisode 17) : ne pas chasser le prix est la chose la plus dure ; être confortable à fermer un trade en perte ; mettre dans son journal ses peurs, ses erreurs et ce qui fait mal.",
      "(p. 228) IPDA range : 60 trading days de look back, des jours de trading et non calendaires ; le PD array de 20 jours a plus de valeur que celui de 40, lui-même plus que celui de 60.",
      "(p. 234 et 235) PDH et PDL sont un pot de miel ; si on ouvre dans le 0.25 % du previous day range, regarder un retour au PDL ; noter le PDL, le PDH et le haut et le bas des 3 derniers jours.",
      "(p. 237 et 245) Quand on cible un PDL, le partiel se prend sur le mouvement qui repasse le low créé après la prise du PDL ; trail stop dynamique sur la M1 (SL sur l'ouverture de la bougie d'avant) ; en pyramidant, la plus grosse partie de la position entre en premier.",
      "(p. 252, 259 et 261) PM reversal avec macro de 2:50pm (l'algo commence à spooler) ; quand c'est du 50/50, la note dit de fermer le chart ; dans un high resistance liquidity run, les partiels récompensent toujours ; exercice p. 264 : regarder le dimanche combien de fois le marché est revenu dans des NDOG et NWOG."
    ]
  },
  {
    "id": "47-4",
    "auteur": "melanie",
    "titre": "Notes du mentorat ICT 2024, partie 1, 4 : top down du 1er septembre, le modèle, NFP du 6 septembre et semaine du 9 au 13 septembre",
    "type": "pdf",
    "sujet": "PDF",
    "date": "2026-05-26",
    "pages": 500,
    "lien": "https://t.me/c/1930901866/34/47",
    "mots": [
      "top down",
      "weekly OB",
      "BISI",
      "SIBI",
      "quadrants",
      "bearish order block",
      "mean threshold",
      "NFP",
      "macros",
      "price continuum theory",
      "SL dynamique",
      "PM session",
      "settlement macro",
      "time distortion",
      "high resistance"
    ],
    "resume": "Quatrième partie (pages 265 à 374) du PDF de 500 pages publié par Mélanie dans le sujet PDF : ses notes sur le mentorat ICT 2024 pour la période du 1er au 13 septembre 2024. Elle y reprend le top down du 1er septembre (weekly, daily, M15, M5, M1), le trade du 02 septembre, une page intitulée « Le modèle » (double purge, fenêtre 7:00am à 11:00am, règle du SL), les tutelages des 03 et 04 septembre, la journée NFP du 06 septembre (bearish OB, SIBI, FVG, turtle soup, price continuum theory), le lundi sans news du 09, les journées des 11, 12 et 13 septembre (tips pour trader l'après-midi, macros, settlement macro de 3:55pm). Les pages mélangent captures annotées, exercices et rappels de mindset (FOMO, respiration, attendre).",
    "points": [
      "(p. 266 et 267) Top down du 1er septembre : en weekly le prix a clôturé au-dessus de la bougie qui a formé le swing bas, donc bullish ; la bougie noire est un OB non pas parce qu'elle est noire mais parce que c'est un swing low au-dessus duquel on a clôturé ; mieux si une partie de la BISI reste ouverte.",
      "(p. 268) Dans le upper quadrant on a le plus d'opportunités, dans le under quadrant les meilleurs trades ; tracer NWOG et NDOG sur la M1.",
      "(p. 272) On inscrit le PDL de mardi 27.08 ; on regarde les hauts et bas des 3 derniers jours ; la note rappelle qu'avec 1 ou 2 bons trades par semaine on fait mieux que 99 % des traders.",
      "(p. 280) Macros notées : 1:50pm-2:10pm, 2:50pm-3:10pm (connue pour faire un spooling), 3:15pm-3:45pm (« l'algo run again »), 3:45pm-4:00pm MOC (spooling agressif).",
      "(p. 282) Le modèle : le marché doit créer de la liquidité des deux côtés (double purge), puis le vrai mouvement vient à un moment clef entre 7:00am et 11:00am ; stop à BE dès qu'on passe le premier haut ; 1 SL = stop for the day ; à 11:00 sans trade, stop.",
      "(p. 274 et 291) Après un jour férié le lundi, il est bien de reprendre le trading le mercredi ; ne pas trader l'AM directement après un bank holiday, mais on peut trader la PM.",
      "(p. 293) Après un gros range, mieux vaut s'asseoir sur ses mains pendant l'AM et trader la PM ; dans 70 % des cas, entre 9:30 et 10:00 on revient au CE du RTH GAP.",
      "(p. 303) La FVG qui se crée juste avant de toucher ton DOL est celle à prendre comme IFVG.",
      "(p. 304 et 306) Jour de NFP : ne pas trader NFP, tracer ses niveaux clés M15 ; ICT prend 2 à 3 trades live par semaine, extra high probability, « un sniper, pas une mitraillette ».",
      "(p. 309 et 314) Le bearish order block de ce jour est formé des deux bougies vertes avant la SIBI ; la FVG est seulement l'espace sous la mèche de l'OB dans la SIBI ; pour valider un bearish OB il suffit que le prix passe sous son prix d'ouverture, SL au-dessus de l'OB + 1 tick.",
      "(p. 324 et 340) Sur un FVG, le prix peut colorer en dehors du bord de STDV -1 de la taille du FVG ; price continuum theory : quand le prix respecte les HTF en LTF, un premier FVG en M5 après l'open évite d'attendre celui de la M1.",
      "(p. 341 et 343) Note de Mélanie à elle-même : attendre au moins 15-20 min après les annonces ; apprendre à rester calme, moins faire pour plus gagner ; exercice : regarder chaque bougie de la London.",
      "(p. 352) SL dynamique : ne veut pas dire SL direct à BE, mais le bouger là où le prix ne devrait pas revenir ; il faut être confortable avec son risque initial.",
      "(p. 355 et 362) Après une expansion de plus de 700 points on évite l'AM ; tips pour l'après-midi : M15, laisser passer le lunch, revenir vers 1:15-1:30pm, 2:00pm session PM, 4 macros dans la dernière heure ; la PM est plus simple à trader que l'AM.",
      "(p. 373) 3:55pm est la settlement macro, la macro cherche de la liquidité ou une inefficacité, pas plus loin."
    ]
  },
  {
    "id": "47-5",
    "auteur": "melanie",
    "titre": "Notes du mentorat ICT 2024, partie 1, 5 : choisir la bonne FVG, CFD, seek and destroy, high resistance, premarket (16 au 30 septembre)",
    "type": "pdf",
    "sujet": "PDF",
    "date": "2026-05-26",
    "pages": 500,
    "lien": "https://t.me/c/1930901866/34/47",
    "mots": [
      "FVG valide",
      "BPR (balanced price range)",
      "VI",
      "primary et minor buyside/sellside",
      "silver bullet",
      "STDV",
      "CFD vs futures",
      "time distortion",
      "high resistance",
      "low resistance",
      "seek and destroy",
      "premarket",
      "premium et discount",
      "NDOG"
    ],
    "resume": "Cinquième partie (pages 375 à 464) du PDF de 500 pages publié par Mélanie dans le sujet PDF : ses notes sur le mentorat ICT 2024 du 16 au 30 septembre 2024. Elle y traite le choix de la bonne FVG (et le comportement du prix quand la FVG n'est pas valide), le balanced price range, le silver bullet de 9:50-10:10, les premières 30 minutes, l'usage du fibo et des STDV, le trading en micro, la gestion de ses émotions, les différences entre CFD et futures, la time distortion, le tape reading des NDOG, les conditions high resistance du 27 septembre (opening range GAP pourri, seek and destroy) et le premarket du 30 septembre. Elle ajoute des pages de mindset et des techniques de respiration pour se calmer en trading. Surtout des graphiques annotés.",
    "points": [
      "(p. 377) Pour tracer une FVG il faut intégrer le VI ; une zone où une SIBI est récupérée par une BISI est un BPR ; en bullish, les meilleures entrées sont dans la partie supérieure de la FVG, en bearish dans la partie inférieure ; considérer l'entrée + 1 tick ; SL 1 tick au-dessus ou en dessous de la bougie qui a créé la FVG.",
      "(p. 379) Une FVG en discount n'est pas valide pour une short ; le mouvement vers le bas est le judas, rapide et énergique, sans STH ni STL dans son dealing range.",
      "(p. 384) Le carré vert de la note représente 20 points : chercher des setups qui donnent au moins 20 points ; venir ennuyé pour être focus.",
      "(p. 380, 386 et 387) Le mouvement qui prend le bas de l'opening range s'appelle primary sellside, celui qui prend le haut, primary buyside. Silver bullet : focus sur la macro de 9:50-10:10 et le premier FVG après l'open ; dans les premières 30 minutes, le bias est toujours un retour dans le RTH GAP ; selon ICT les SMT les plus fortes sont entre ES et NQ.",
      "(p. 388) Retracement dans le RTH GAP depuis le premier FVG : « easy trade » à 50 points, présenté comme vrai dans 70 % des cas, « le trading c'est juste des statistiques ».",
      "(p. 394) 50 % d'un OB = mean threshold.",
      "(p. 402) ICT conseille de trader 1 micro jusqu'à ce que le trading ne procure plus d'émotions ; noter son self talk dans un trade.",
      "(p. 404) Pour une short en premium : clôture sous le premier FVG M1, création d'une SIBI, retour dans cette SIBI et short ; sans cela, pas de short.",
      "(p. 407 et 408) Balanced price range : l'espace entre la buyside d'origine et le nouveau high ; fib posé sur le mouvement qui a pris la buyside d'origine : premier step -0.25 STDV, puis -0.50 ; -1 STDV était presque au même endroit que le 0.25 % du RTH GAP.",
      "(p. 417 et 423) Le RTH GAP n'existe pas sur CFD ; sur CFD US100, on met son close 4:15 et son open 9:30, il n'y a pas de stop de trading, et les concepts restent les mêmes.",
      "(p. 418) Une consolidation pendant l'opening range est une time distortion ; 9:15am à 10:00am est présenté comme un laps de temps algorithmique où le marché commence à spooler.",
      "(p. 425 et 426) Il ne suffit pas d'être dans la bonne zone : le prix doit montrer un displacement dans cette zone ; une portion de RTH GAP restée ouverte peut être une target plus tard.",
      "(p. 433) NDOG ICT : RTH close to ETH open 4:14pm-6:00pm ; ETH close to ETH open 4:59pm-18:00pm ; quand l'ouverture et la fermeture sont au même prix, on trace une ligne ; on les annote sur la M1.",
      "(p. 450 et 453) 27 septembre, high resistance : un opening range GAP pourri (moins de 75 points) rend les conditions difficiles ; le prix qui reste longtemps dans ses inefficacités est la signature ; on ne peut pas avoir 2 seek and destroy dans la même semaine, mais un seek and destroy et un high resistance liquidity ; réduire son risque si on trade ces conditions (p. 445).",
      "(p. 458 et 460) Premarket : tout ce qui se passe avant 9:00am ; les jours de speak Powell ou FOMC, trouver un trade avant 10:30 ; une mèche au-dessus du prix est un premium, en dessous un discount ; le marché va de discount à premium."
    ]
  },
  {
    "id": "47-6",
    "auteur": "melanie",
    "titre": "Notes du mentorat ICT 2024, partie 1, 6 : pinball drills, trade asian, tape reading et semaine de NFP (1er au 7 octobre)",
    "type": "pdf",
    "sujet": "PDF",
    "date": "2026-05-26",
    "pages": 500,
    "lien": "https://t.me/c/1930901866/34/47",
    "mots": [
      "volatility pinball drills",
      "trade asian",
      "VI daily",
      "quadrants",
      "primary et minor buyside/sellside",
      "NFP",
      "premium et discount",
      "add in",
      "high resistance",
      "break away GAP",
      "RTH GAP",
      "tape reading",
      "macros asian"
    ],
    "resume": "Dernière partie (pages 465 à 500) du PDF de 500 pages publié par Mélanie dans le sujet PDF : ses notes sur le mentorat ICT 2024 du 1er au 7 octobre 2024. Elle y reprend les volatility pinball drills et le trade asian du 1er octobre (deux VI, quadrants, DOL de la buyside, journal des trades), le tape reading du 2 octobre, le market review du 3 octobre, la journée NFP du 4 octobre (que faire en semaine de NFP, tips pour trader l'asian avec les macros) et le début du tape reading high resistance du 7 octobre. Le document se termine par une page de remerciement signée « Notes de Mélanie Sara Sommer » (p. 500).",
    "points": [
      "(p. 466) Quand on a 2 VI, on trace l'intégralité et on met des quadrants dessus, car en LTF on s'attend à la création de PD arrays dans les quadrants (0.25 %, 0.50 %, 0.75 %).",
      "(p. 467) Trade asian du 1er octobre : la buyside à 20.287 est le DOL ; on anticipe un run et on ne réagit pas aux mouvements du marché ; la zone bleue est le VI daily.",
      "(p. 468) « Indigo modèle » : run on stops + orderblock + VI au-dessus de l'orderblock ; livre cité : John Murphy, analyse technique, présenté comme « la bible des retails ».",
      "(p. 470) Les mèches peuvent faire les dégâts, mais les corps racontent l'histoire.",
      "(p. 472) Pour journaliser les trades, noter combien de temps le trade a duré, le DD, les profits latents, et le temps pour le SL ou le TP.",
      "(p. 475) S'entraîner en démo à faire des executions pendant toute la session, puis étudier lesquelles ont marché, pour créer de la confiance dans son plan et apprendre à gérer la pression du trade.",
      "(p. 476) Partiel sur les 50 % de la grosse mèche de la news, partiel sur le data low, et un runner jusqu'aux EQL visés depuis la veille.",
      "(p. 478 et 484) ICT conseille aux nouveaux traders de ne pas trader après 11h les mercredis avant NFP ; en semaine de NFP on trade le lundi et pourquoi pas le mardi, la London du mercredi (max jusqu'à 11am), puis stop jusqu'après NFP.",
      "(p. 479) Primary buyside et primary sellside à l'intérieur du range, avec des minor dedans ; souvent avant l'open le marché prend des minor, et après l'open on va vers les primary.",
      "(p. 482) Tout ce qui est au-dessus des 50 % entre l'entrée et la cible est premium, en dessous discount ; un add in doit être en premium, jamais en discount.",
      "(p. 491 et 492) Jour de NFP : attendre au moins 15 min ; les nouveaux traders ne doivent pas trader les jours de NFP ni de mercredi à vendredi ; il n'y a aucun moyen consistant d'entrer avant NFP, si on prend profit c'est de la chance ; en M15 à 8:15, prendre un primary loin de là où le prix semble pouvoir aller.",
      "(p. 494 et 495) Une inefficacité récupérée par une inefficacité est normale ; si elle est récupérée par un high resistance run, c'est artificiellement retenu ; dans un trade à haute résistance, ne pas trailer le stop, mettre le SL à BE + commissions et laisser courir.",
      "(p. 496) Protocole asian d'ICT d'après la note : si la dernière heure de trading prend des EQL puis que le marché reprend à 6pm, attendre la macro 6:50-7:10pm pour chercher un buy (ICT conseille plutôt 7:50-8:10pm), setups jusqu'à 10h max, avec absence de news entre 8:30 et 10am le lendemain ; asian sweet spot 7:00-9:00 ; classique : asian expansion, london consolidation, NY continuation de l'asian.",
      "(p. 498 et 499) 7 octobre, tape reading high resistance : bias initial VI sur la M5, gros RTH GAP premium, pas de news en début de semaine, CPI et PPI en fin de semaine, donc prix lent attendu ; on attend de voir si NQ touche les 50 % du RTH GAP."
    ]
  },
  {
    "id": "49",
    "auteur": "melanie",
    "titre": "Modèle de trading complet : breaker, unicorn et macros horaires",
    "type": "pdf",
    "sujet": "PDF",
    "date": "2026-05-26",
    "pages": 14,
    "lien": "https://t.me/c/1930901866/34/49",
    "mots": [
      "breaker",
      "bullish breaker",
      "bearish breaker",
      "unicorn",
      "FVG",
      "Fair Value Gap",
      "order block",
      "OB",
      "macro",
      "silver bullet",
      "turtle soup",
      "PD array",
      "EQH",
      "EQL",
      "MSS",
      "HTF"
    ],
    "resume": "PDF publié par Mélanie, intitulé « Présentation de mon modèle de trading complet ». Il commence par le breaker : un modèle (2020 Archive) avec checklists pour le bullish breaker et le bearish breaker, la définition du breaker comme variété d'order block, puis le cas de l'Unicorn (FVG dans un breaker) et le breaker classique sans FVG. Il présente ensuite les macros, avec les horaires des 3 silver bullet, des macros de Londres, des early NY macros et des macros de NY, chacune avec son rôle. Une page de tips regroupe des règles sur les breakers haute proba. Le PDF finit par des exemples de setups en images (turtle soup, FVG high prob, trois possibilités d'entrée) dont le texte est très court : surtout des schémas.",
    "points": [
      "(p. 2) Pour confirmer un breaker, le corps de la bougie doit clôturer au-dessus (ou en dessous) du corps de la bougie, pas de la mèche, qui a formé le swing haut (ou bas). Checklist stop hunt sell side récupérée : 1. nouveau plus bas, 2. expansion pour créer un nouveau plus haut, 3. confirmation du breaker. Checklist stop hunt buy side récupérée : l'inverse.",
      "(p. 3) Le breaker est une variété d'order block.",
      "(p. 4) Quand le prix crée un FVG à l'intérieur d'un breaker, ça devient un Unicorn : on entre quand le prix revient dans le FVG à l'intérieur du breaker et on place le SL au dessus du breaker block.",
      "(p. 4) Breaker classique sans FVG : on attend qu'une bougie clôture en dessous du breaker, puis on rentre sur la bougie d'après dès qu'elle vient toucher le breaker.",
      "(p. 4) Mouvement très agressif qui ne laisse pas entrer de façon idéale : c'est mieux d'attendre le prochain setup.",
      "(p. 5) La macro est un laps de temps pendant lequel l'algorithme fait des choses répétitives. On s'y attend à : breakout de consolidation, spooling en direction d'une zone HTF, prise de liquidité externe (swing), changement de tendance, volatilité (run à faible résistance).",
      "(p. 5) 3 silver bullet : 3:00-4:00 am NY time, 10:00-11:00 am NY time, 2:00-3:00pm Ny time. Macros de silver bullet : 3:20-3:40 Market shift / retracement ; 3:50-4:10 continuation 3:20 ; 10:20-10:40 Reversal / retracement ; 10:50-11:10 continuation de 10:20 ; 2:20-2:40pm Volatilité + HTF zone.",
      "(p. 6) Macros de Londres : 1:50-2:10 Manipulation ; 2:50-3:10 Power hour / expansion ; 3:20-3:40 reversal / retracement ; 3:50-4:10 continuation de 3:20 ; 4:20-4:10 (écrit ainsi). Early NY macros : 6:50-7:10 et 7:50-8:10.",
      "(p. 7) Macros de NY : 8:20-8:40 Manipulation / spooling, souvent MSS ; 8:50-9:10 low proba ; 9:20-9:40 High prob manipulation / retour zone HTF ; 9:50-10:10 continuation de 9:20 ; 10:20-10:40 reversal / retracement / High prob ; 10:50-11:10 continuation de 10:20.",
      "(p. 7) Après la fin de session AM, pendant le lunch le prix vient chercher les stops des personnes en profit durant l'AM. Suite : 11:20-11:40 changement de tendance ; 11:50-12:10 changement de tendance / continuation ; 12:20-12:40 volatilité ; 13:20-13:40 High prob + début opening range PM ; 14:20-14:40 volatilité + livraison du prix à un swing ; 15:15-15:40 attention high prob spooling ; 15:50-16:10 Final hour macro HIGH PROB spooling.",
      "(p. 9) Tips : les breakers haute proba se forment à l'intérieur d'une macro ; avec plusieurs breakers, prendre le premier ; un breaker avec EQH ou EQL au dessus ou en dessous n'est pas high prob ; 1 macro = 1 trade ; si la target est prise avant que le marché donne une entrée, pas de trade. Pendant la macro de 9:20, être plus généreux avec les zones et les SL à cause de la volatilité ; un autre PD array (FVG, OB, IFVG) dans le breaker le rend encore plus puissant.",
      "(p. 13) Trois possibilités d'entrée : sur la manip (SL 10 points sous la zone au moins), sur la FVG (SL sous le swing), sur le breaker (SL sous le breaker)."
    ]
  },
  {
    "id": "50",
    "auteur": "melanie",
    "titre": "London OPR Strategy : Midnight Opening Range sur le Nasdaq",
    "type": "pdf",
    "sujet": "PDF",
    "date": "2026-05-26",
    "pages": 17,
    "lien": "https://t.me/c/1930901866/34/50",
    "mots": [
      "OPR",
      "MOR",
      "Midnight Opening Range",
      "Opening Range",
      "FPFVG",
      "First Presented Fair Value Gap",
      "FVG",
      "orderblock",
      "breaker",
      "déviation standard",
      "standard deviation",
      "session asiatique",
      "Londres",
      "Nasdaq",
      "time distortion"
    ],
    "resume": "PDF décrivant la stratégie de Mélanie sur le Midnight Opening Range (MOR, ou OPR), exécutée sur le Nasdaq pendant une partie de la session de Londres, entre 2:50 et 4:10 (heure de New York). Le texte liste les concepts à maîtriser (Midnight Opening Range, First Presented Fair Value Gap, FVG / Orderblocks / Breaker Blocks, Standard Deviation), puis détaille la stratégie en quatre étapes : tracer la session asiatique et son FPFVG en M15, tracer le MOR de minuit et son FPFVG en M1, repérer les liquidités et les déviations standard, attendre la fenêtre. Des informations complémentaires, quatre exemples de trades et trois annexes suivent, mais ils sont surtout en images.",
    "points": [
      "(p. 2) La stratégie s'exécute sur le Nasdaq pendant une partie de la session de Londres, entre 2:50 et 4:10 (heure de New York). Concepts requis : Midnight Opening Range, First Presented Fair Value Gap, Fair Value Gaps / Orderblocks / Breaker Blocks, Standard Deviation.",
      "(p. 4) Étape 1 : se présenter sur le marché avant 2:50, tracer la session asiatique et le First Presented Fair Value Gap en M15 de la session asiatique.",
      "(p. 5) Étape 2 : le Midnight Opening Range est l'amplitude du marché entre 0:00 et 0:30 ; tracer ensuite le First Presented Fair Value Gap en M1 après l'ouverture de minuit.",
      "(p. 5) Le FPFVG de la session asiatique peut apparaître sur le corps de la bougie de 20:00 en M15. Le FPFVG de minuit doit être le premier displacement observé à partir de minuit et pas nécessairement le premier FVG ; son tracé est discrétionnaire.",
      "(p. 7) Étape 3 : repérer les liquidités au dessus et en dessous du cours (hauts ou bas équivalents, haut ou bas de session asiatique, hauts ou bas simples, en priorité en M15) et les niveaux de déviation standard dérivés du MOR, avec leurs confluences.",
      "(p. 7) Étape 4 : attendre la fenêtre entre 2:50 et 4:10. La Macro doit commencer par prendre une liquidité, puis on exécute le trade sur un Fair Value Gap, un Breaker ou un Orderblock.",
      "(p. 7) Si le marché est en dessous du Midnight Opening Range à 2:50, rechercher une vente ; au dessus, rechercher un achat.",
      "(p. 9) FPFVG asiatique (M15) : en général le premier déséquilibre en M15, sauf s'il a été retravaillé ou si une nouvelle structure s'est formée pour Londres. FPFVG de minuit (M1) : le plus évident, le plus gros ou celui qui raconte une histoire, par exemple qui casse une structure.",
      "(p. 9) Si le FPFVG M15 asiatique n'est pas retouché ou comblé pendant Londres, il sera probablement revisité pendant la session de New York AM. Les FPFVG servent de repère : indication de retournement, cible, ou indication de patienter.",
      "(p. 9) En cas de consolidation dans l'OPR : attendre une clôture d'un côté ou de l'autre et l'ouverture d'un déséquilibre pour confirmer la direction, entrer en Macro sur le déséquilibre.",
      "(p. 11) Exemple n° 2 : sortie au niveau -3 de déviation standard. Exemple n° 4 (p. 13) : illustre la patience, le marché a beaucoup retracé mais on était toujours haussier."
    ]
  },
  {
    "id": "52-1",
    "auteur": "brice",
    "titre": "Maîtrise des marchés financiers (formation de Brice), partie 1 : fondations, Smart Money, règles du trading, psychologie et règles de la formation",
    "type": "pdf",
    "sujet": "PDF",
    "date": "2026-05-26",
    "pages": 940,
    "lien": "https://t.me/c/1930901866/34/52",
    "mots": [
      "trading",
      "Smart Money Technique (SMT)",
      "Smart Money Concepts (SMC)",
      "ICT (Inner Circle Trader)",
      "Michael J. Huddleston",
      "IPDA",
      "market maker",
      "retail (tradeur indépendant)",
      "money management",
      "plan de trading",
      "stratégie",
      "ratio",
      "swing",
      "intraday (scalping)",
      "démo"
    ],
    "resume": "Première partie (pages 3 à 70) du support de la formation Maîtrise des marchés financiers de Brice, publié par Mélanie dans le groupe (PDF de 940 pages, titre et nom de Brice Delannay page 2). Elle pose le cadre avant la technique : ce qu'il faut savoir dès le début, la définition du trading, puis l'histoire de la Smart Money Technique, attribuée à Michael J. Huddleston (ICT), avec la différence que le texte fait entre SMT et SMC et une présentation de l'algorithme IPDA. Viennent les règles du trading (acheter pour revendre plus cher, jeu à somme nulle), l'univers du trading (stratégie, plan de trading, forex, indices), un long volet sur la psychologie (rigueur, émotions, pertes et gains, ratios) et une auto-évaluation pour choisir son style. La partie se termine par les règles de la formation : pas de trading les premiers mois, appliquer thème par thème, et le modèle de suivi sur Notion.",
    "points": [
      "(p. 4) Le texte définit le trading en une phrase : avoir l'audace de prédire le futur d'un produit et sa valeur.",
      "(p. 6) « Copie et Applique, Be a Monkey » : avant d'adapter l'approche à sa vision, être sûr de l'appliquer correctement.",
      "(p. 15) Michael J. Huddleston est présenté comme un pionnier du trading moderne : il a popularisé le terme Smart Money Technique en 2010 en partageant ses savoirs sur internet via le site babypips, savoirs qu'il enseigne depuis les années 90.",
      "(p. 17) La SMC est présentée comme un dérivé de la SMT qui lui enlève son contexte d'utilisation ; p. 18, le pattern devient un simple signal d'entrée à faible probabilité.",
      "(p. 20) ICT (Inner Circle Trader) est le nom sous lequel Michael se fait connaître ; le texte précise que la formation n'est pas une copie ou une traduction des formations d'ICT.",
      "(p. 24) Trois prismes de lecture des marchés : le retail trader, le market maker et le smart money trader.",
      "(p. 26) Selon le texte, la clé de la rentabilité est le money management et non les concepts utilisés.",
      "(p. 30) Ce que le texte veut : vendre là où la majorité des tradeurs indépendants achètent, acheter là où ils vendent ; p. 33, le trading est un jeu à somme nulle.",
      "(p. 43) Il faut en moyenne 2 ans à trader régulièrement pour être confronté à assez de situations et de pièges tendus par les market makers.",
      "(p. 46) Le texte cite une étude de l'autorité des marchés financiers : 90 % des tradeurs particuliers échouent.",
      "(p. 49) Un trade gagné n'est pas forcément un bon trade : seul le respect du plan de trading et de la stratégie compte.",
      "(p. 54) Auto-évaluation sur une semaine : qui réfléchit vite est orienté vers l'intraday ou le scalping, qui a besoin de temps vers le swing ou le position trading.",
      "(p. 58) Selon le texte, 5 jours de recherche et d'apprentissage à raison de 2 à 3 heures par jour seront « généralement » plus efficaces que 7 jours sur 7 devant les graphiques, qui provoque un burn-out.",
      "(p. 62) Ratio : 1:1 = 50 € de gain potentiel pour 50 € de risque ; 2:1 = 100 € de gain potentiel pour 50 € de risque.",
      "(p. 68) Durant les premiers mois de formation, ne pas essayer de trader, même pas en démo ; TradingView suffit pour s'entraîner à voir les set-ups."
    ]
  },
  {
    "id": "52-2",
    "auteur": "brice",
    "titre": "Maîtrise des marchés financiers (formation de Brice), partie 2 : TradingView, lecture du graphique, aperçu du modèle ICT 2022, horaires clés, points de pression et création de richesse",
    "type": "pdf",
    "sujet": "PDF",
    "date": "2026-05-26",
    "pages": 940,
    "lien": "https://t.me/c/1930901866/34/52",
    "mots": [
      "TradingView",
      "replay",
      "backtest",
      "forward test",
      "pips (micro pips)",
      "timeframe",
      "fuseau horaire New-York",
      "modèle ICT 2022",
      "FVG (Fair Value Gap)",
      "IPDA",
      "journal d'étude",
      "horaires clés",
      "swing point",
      "points de pression (support et résistance)",
      "buy side et sell side"
    ],
    "resume": "Deuxième partie (pages 71 à 221) du support de la formation Maîtrise des marchés financiers de Brice, publié par Mélanie dans le groupe. Elle commence par les outils : TradingView (watchlist, arrêts de sessions, outils de position long et short, publication d'analyse, alerte sur les fausses analyses fabriquées avec le replay), la lecture d'un graphique (devises, symboles, timeframe, bougies, pips, cotation), les symboles et données CFD ou futures. Elle donne ensuite un aperçu du modèle de position d'ICT 2022, le journal d'étude, l'algorithme IPDA et les manipulations de marché. Suivent l'impact des émotions, la théorie du temps et du prix avec ses exercices de backtest, la vision du graphique, les horaires clés, les swing points, la façon dont l'algo dirige le marché, les points de pression, un calcul de création de richesse en pips et le support et résistance.",
    "points": [
      "(p. 80) Les outils Position Short et Position Long servent à spéculer : on les place sur son niveau d'entrée, si le marché sort dans le vert l'analyse est réussie, s'il sort dans le rouge elle est perdue.",
      "(p. 93) Mise en garde sur les « scams » : la fonction replay de TradingView permet de fabriquer une fausse analyse (p. 91 à 94) ; p. 95, des screenshots ou rapports MT4 ne suffisent pas pour faire confiance à un tradeur.",
      "(p. 105) Il faut choisir la New-York time zone ; tous les horaires communiqués dans le PDF sont liés à ce fuseau horaire.",
      "(p. 107) Les graphiques sont affichés en micro pips : 1 pip = 10 micropips (points ou ticks) ; +50 pips = +500 points.",
      "(p. 120) Pour les indices, données de type Future du CME : ES1! = S&P500, YM1! = Dow Jones, NQ1! = Nasdaq ; p. 121, le contrat change chaque trimestre (H, M, U, Z) et les données ont un délai de 15 min sans abonnement de 4 $ par mois.",
      "(p. 125) En 2022 ICT a partagé dans une série de vidéos un modèle de positions « épuré » ; le texte précise que la formation n'est pas une traduction de son mentorat 2022.",
      "(p. 127) Le marché n'est attiré que par deux choses : les stops (liquidité) au-dessus des anciens hauts (buy stop) ou sous les anciens bas (sell stop), et les déséquilibres (imbalance).",
      "(p. 130) Aperçu du modèle : dès que la buyside est prise, descendre de timeframe ; p. 131, rupture de la structure et déséquilibre laissé par une grande bougie ; p. 132, dès que le marché revient dans ce déséquilibre (FVG), c'est le moment de vendre.",
      "(p. 134) Un Fibonacci tracé sur le range avec son seul niveau 50 % sépare un Premium (au-dessus) d'un Discount (en dessous).",
      "(p. 142) Chaque principe appris devrait être testé une centaine de fois au minimum, et les tests rangés dans le journal d'étude.",
      "(p. 145) Deux catégories de manipulation citées : les faux mouvements (Judas Swing) et les chasses aux stops (Stop hunt) ; p. 146, connaître l'algorithme ne change pas son fonctionnement et il est fractal.",
      "(p. 153) Parmi les solutions contre les émotions : se fixer une limite de temps entre deux prises de position, par exemple attendre 15 min après la clôture.",
      "(p. 167) Repères de vision du graphique : Daily entre 9 et 12 mois, H4 au moins 3 mois, H1 au moins 3 semaines, M15 entre 3 et 4 jours.",
      "(p. 193) Horaires clés indices (fuseau New-York, UTC -4/-5) : Londres 2:00 - 5:00, New-York matin 9:30 - 11h, New-York soir 13:30 - 15h30, Asiatique 20:00 - 00:00 ; p. 194 pour le forex : London 2:00 - 5:00, New-York 7:00 - 10:00, London close 10:00 - 12:00, Asiatique 20:00 - 00:00.",
      "(p. 203 et 212) Le texte dit qu'il n'en faut pas beaucoup : ne pas chercher une opportunité tous les jours, travailler sur la gestion de ses risques et laisser ses compétences et ses ratios faire le reste, en visant de petits objectifs réguliers (« Less is More ») ; les chiffres d'illustration sont à lire dans leur contexte dans le PDF, pages 203 à 212."
    ]
  },
  {
    "id": "52-3",
    "auteur": "brice",
    "titre": "Maîtrise des marchés financiers (formation de Brice), partie 3 : Premium et Discount, Fibonacci, liquidité, IOF, swings, FVG, market shift et stratégie multi-écrans",
    "type": "pdf",
    "sujet": "PDF",
    "date": "2026-05-26",
    "pages": 940,
    "lien": "https://t.me/c/1930901866/34/52",
    "mots": [
      "premium et discount",
      "PD array",
      "équilibre (50 %)",
      "Fibonacci",
      "OTE (Optimal Trade Entry)",
      "liquidité interne et externe",
      "IOF (Institutional Order Flow)",
      "displacement",
      "FVG (Fair Value Gap)",
      "imbalance (déséquilibre)",
      "market shift",
      "swing projection",
      "STH ITH LTH",
      "multi-timeframe (multi-écrans)"
    ],
    "resume": "Troisième partie (pages 222 à 369) du support de la formation Maîtrise des marchés financiers de Brice, publié par Mélanie dans le groupe. Elle traite des points de retournement du marché : les niveaux clés, les éléments de préparation d'un trade (expansion, retracement, retournement, consolidation), la définition du champ d'action en haute unité de temps avec le Premium et le Discount, puis le Fibonacci (simple, puis personnalisé avec OTE). Elle enchaîne sur la liquidité (buy side, sell side, interne et externe), l'Institutional Order Flow, les caractéristiques d'un price swing avec le displacement, le replay, les fractals des prix, la livraison imparfaite ou parfaite, le déséquilibre, le Fair Value Gap, le market shift, la priorité des swings, la structure de marché, le swing projection et la stratégie multi-écrans (biais, analyse, entrée).",
    "points": [
      "(p. 228) Éléments de préparation d'un trade : le contexte (expansion, retracement, reversal, consolidation) et les points de référence de l'Institutional Order Flow (orderblocks, Fair Value Gaps et Liquidity Voids, Liquidity Pools et Stop Runs, Equilibrium).",
      "(p. 229) Ce que le texte cherche dans chaque contexte : après une expansion, l'Orderblock laissé près de l'équilibre ; en retracement (p. 232), les Fair Value Gaps et Liquidity Voids ; en retournement (p. 235), les réserves de liquidité au-dessus d'un ancien haut ou sous un ancien bas ; en consolidation (p. 238), l'impulsion qui s'éloigne du niveau d'équilibre.",
      "(p. 254) Pour séparer Premium et Discount : définir un range entre un haut et un bas, puis prendre son milieu comme point d'équilibre ; p. 255, sous ce point on cherche une hausse, au-dessus une baisse.",
      "(p. 256) Dans le cadre d'une vente on entre en Premium et on sort en Discount, en visant le premier obstacle rencontré dans la zone inverse ; ces principes s'appliquent aux petits timeframes pour les positions et aux grands pour le sens des trades.",
      "(p. 266) Distinction liquidité externe (hauts et bas d'un mouvement composé d'un range important) et liquidité interne (hauts et bas à l'intérieur de ce range).",
      "(p. 277) Dans l'IOF, le retracement doit clôturer dans la zone, la mèche peut tomber plus bas mais le corps doit clôturer dans le bloc ; l'order block est défini avec le corps de sa bougie.",
      "(p. 281) Fibonacci personnalisé : 0 %, 50 %, 62 %, 70,5 %, 79 %, 100 % ; entre 62 et 70 % se trouve la zone optimale d'attaque (OTE).",
      "(p. 287) Le displacement désigne les mouvements non communs résultant d'un déplacement de volume financier par les market makers.",
      "(p. 320) Livraison imparfaite : l'algorithme n'équilibre pas sa livraison du prix entre vente et achat, ce qui laisse un trou visible sur 3 bougies (mèches comprises) ; en livraison parfaite le prix retrace sans laisser de trou.",
      "(p. 330) Fair Value Gap = écart de valeur correct ; sa particularité est d'être placé du bon côté du rayon de Premium et Discount pour vendre ou acheter, il n'est pas forcément un trou dans la livraison du prix.",
      "(p. 334) Un market shift à prendre en compte doit se former après la prise d'un side of liquidity, et le swing de changement de sens doit être récupéré par un mouvement franc comprenant un déséquilibre.",
      "(p. 339) Classement des swings : STH, ITH, LTH pour les hauts et STL, ITL, LTL pour les bas (court, intermédiaire, long terme).",
      "(p. 341) Un trade se structure sur au moins 3 timeframes (biais, gestion, prise de position) ; exemples cités : Position Trading Monthly - Weekly - Daily, Swing Daily - 4H - 1H, Court Terme 4H - 1H - 15Min, Daytrading et Scalps 1H - 15Min - 5Min.",
      "(p. 352) Swing projection : une fois l'ancien swing bas important cassé, reporter la hauteur du mouvement de l'autre côté du swing pour obtenir l'objectif, sans Fibonacci ; le texte conseille de sortir avant que l'objectif soit atteint.",
      "(p. 369) Utilité des 3 écrans : le premier définit un biais, le deuxième analyse le marché et applique le plan d'action, le troisième permet d'entrer précisément et d'accompagner un trade ; sous l'intraday, la tendance doit être liée au Daily."
    ]
  },
  {
    "id": "52-4",
    "auteur": "brice",
    "titre": "Maîtrise des marchés financiers (formation de Brice), partie 4 : modèle ICT 2022 en 10 étapes, divergence, déviation standard, order block et compte démo",
    "type": "pdf",
    "sujet": "PDF",
    "date": "2026-05-26",
    "pages": 940,
    "lien": "https://t.me/c/1930901866/34/52",
    "mots": [
      "modèle ICT 2022",
      "biais",
      "draw on liquidity (DOL)",
      "seek of liquidity",
      "market structure shift (MSS)",
      "break of structure (BOS)",
      "FVG",
      "divergence",
      "déviation standard",
      "Fibonacci",
      "order block (bloc de contrat)",
      "mean threshold",
      "over trade",
      "compte démo",
      "MetaTrader"
    ],
    "resume": "Quatrième partie (pages 370 à 447) du support de la formation Maîtrise des marchés financiers de Brice, publié par Mélanie dans le groupe. Elle reprend le modèle de position d'ICT 2022 et le déroule en 10 étapes, de « 1. Définir un biais » à « 10. Pas d'over trade » : biais Weekly et Daily, bon timing, draw on liquidity, seek of liquidity, imbalance, market structure shift, zone du prix, stop loss, take profit. Elle distingue ensuite Market Shift, Market Structure Shift et Break of Structure, explique la divergence entre actifs corrélés, la déviation standard avec le Fibonacci pour les take profits, la différence entre idée de trading, trade et positions, puis l'order block (bloc de contrat) avec ses raffinements par timeframe. La fin est pratique : création d'un compte démo (Admiral Markets, SimpleFX), MetaTrader, passer un ordre.",
    "points": [
      "(p. 371) Le modèle a été enseigné dans une série de 40 vidéos d'environ 40 min ; le texte dit qu'il est visé actuellement sur les indices, actifs les moins manipulés « en ce moment », et que cela change de manière cyclique.",
      "(p. 372) Étape 1, biais : en Weekly et Daily, se projeter sur la direction de la semaine à venir sans chercher le sens final de la semaine ; il n'y aura pas d'opportunité tous les jours.",
      "(p. 374) Étape 2, timing : sessions New-York morning (8:30 - 12:00) et evening (13:00 - 16:30), fuseau new-yorkais (p. 373) ; avoir un plan d'action avant 11h le matin et pour l'après-midi 13:30 -> 15:30 ; ne laisser aucune position dépasser 16:30.",
      "(p. 375) Étape 3, Draw on Liquidity en M15 : opening price, swing bas et swing haut les plus proches de l'ouverture, haut et bas de la journée en cours ou de la session précédente, définis avant l'ouverture de 8:30.",
      "(p. 379) Étape 7 : si l'imbalance est dans un Discount, il s'agit d'un Fair Value Gap, bon niveau pour acheter ; étapes 4 à 6 : seek of liquidity (p. 376), imbalance (p. 377) et market structure shift (p. 378).",
      "(p. 380) Étape 8, stop loss : il doit couvrir la totalité des gaps présents dans le discount, au dernier swing précédant le ou les FVG ; étape 9 (p. 381) : TP au premier objectif dans le premium, avec possibilité de clôture partielle.",
      "(p. 382) Étape 10 : pas plus de deux tentatives par session et 4 sur une journée ; arrêter de trader dès qu'un trade est positif ; s'il n'y a pas d'opportunité, il n'y a pas de trade.",
      "(p. 385) Market Shift : changement de sens dans la livraison de l'algorithme (programme directionnel) ; Market Structure Shift (p. 386) : changement dans la structure, vu sur le swing à la base du mouvement ; Break of Structure (p. 387) : au moins un swing intermédiaire doit être récupéré.",
      "(p. 389) Divergence : EURUSD et GBPUSD sont corrélées, la divergence survient quand l'une récupère un niveau de liquidité que l'autre ne récupère pas ; p. 392, exemple ES et NQ.",
      "(p. 395) Déviation standard : faire évoluer le range d'observation par sa propre taille à chaque étape de continuation, calculée sur les corps de bougie ; p. 394, les take profits sont avant tout un moyen de gérer le risque.",
      "(p. 399) Un Fibonacci a plusieurs usages : Premium et Discount (0 ; 0,5 ; 1), OTE (0 ; 0,5 ; 0,62 ; 0,705 ; 0,79 ; 1), déviation standard (0 ; 1 ; 2 ; 3 ; 4 ; 5...).",
      "(p. 406) Segmenter un trade en plusieurs positions segmente son risque et le réduit : c'est du money management.",
      "(p. 409) Bloc de contrat haussier : la bougie baissière la plus basse avec le plus grand corps, proche d'une sellside ; validé quand son sommet est traversé par une bougie suivante ; entrée au contact du corps ; stop loss sous le bas du bloc.",
      "(p. 421) Un order block à contresens d'un order block du timeframe supérieur n'est pas pris en compte ; p. 423, le texte préfère une expansion de 2 à 3 fois la hauteur du bloc avant le retracement.",
      "(p. 439) Règles du compte démo : capital démo pas plus grand que le dépôt prévu en réel, respecter la gestion des risques, ne pas en faire un terrain de jeu ; p. 430, compte démo limité à 1 mois chez Admiral Markets, illimité chez SimpleFX."
    ]
  },
  {
    "id": "52-5",
    "auteur": "brice",
    "titre": "Maîtrise des marchés financiers (formation de Brice), partie 5 : money management, types de trading, ratios, levier et commissions, gestion des risques, stop loss et breakeven",
    "type": "pdf",
    "sujet": "PDF",
    "date": "2026-05-26",
    "pages": 940,
    "lien": "https://t.me/c/1930901866/34/52",
    "mots": [
      "money management",
      "gestion des risques",
      "ratio risque/gain",
      "profit factor",
      "table des lots",
      "levier",
      "spread",
      "swap",
      "scalping",
      "day trading (intraday)",
      "swing trading",
      "stop loss",
      "breakeven",
      "clôture partielle",
      "croissance exponentielle"
    ],
    "resume": "Cinquième partie (pages 448 à 542) du support de la formation Maîtrise des marchés financiers de Brice, publié par Mélanie dans le groupe. Elle porte sur la protection et la croissance du capital : money management, exemple d'un risque de 30 % par trade, tableaux de croissance exponentielle et table des lots. Elle décrit ensuite les types de trading (scalping, day trading, swing, avec un tableau récapitulatif), le risque comme variable la plus importante, les ratios perte et gain avec des semaines types, le profit factor, puis les notions techniques de levier, lots, commissions (spread fixe ou flottant, comptes zéro, swap) avec une formule de calcul. Suivent la gestion des risques en cinq étapes, la gestion des fonds (dépôts, retraits), le stop loss et un long chapitre sur le breakeven, la clôture partielle et le stop suiveur.",
    "points": [
      "(p. 451) Exemple d'un capital de 100 000 € avec 30 % de risque par trade : en 2 trades la moitié du capital est brûlée ; à risque égal la descente est toujours plus rapide que la montée.",
      "(p. 454) Le cumul des pertes potentielles sur l'ensemble des trades ne doit pas dépasser 3 % du capital.",
      "(p. 459) La croissance d'un capital se planifie avec un objectif de gain et un risque maximum par jour, en sachant qu'il est impossible d'avoir 100 % de réussite ; le texte dit que retirer une part des bénéfices chaque mois ne freine pas la croissance d'un capital. Le tableau détaillé est à lire dans le PDF, page 459.",
      "(p. 460) Table des lots pour guider les débutants ; avec un capital entre 101 et 199 €, ne pas utiliser le lot 0.02 et rester à 0.01.",
      "(p. 467) Scalping : petites variations de 3 à 10 pips, parfois 20 ou 30 ; day trading (p. 469) : positions conservées de 15 minutes à 1 journée ; swing (p. 470) : de plusieurs jours à quelques semaines.",
      "(p. 471) Tableau récapitulatif : par exemple scalping sur M15-M5-M1 avec 10 à 50 positions par jour et 3 à 20 pips par position ; swing sur W-D1-H4 avec 1 à 10 positions par mois et 100 à 500 pips.",
      "(p. 483) Le texte dit que le risque est la variable la plus importante et qu'elle prime sur le profit et sa maximisation.",
      "(p. 486) Ratio : si le ratio est inférieur à 1 (1:1) et que le stop loss engendre plus de pips que le take profit, passer son chemin ; p. 487, avec 60 % de trades réussis et des ratios de 1, on est profitable.",
      "(p. 496) Profit Factor = somme des gains / somme des pertes ; exemple : gains de 45 et 135 € et perte de 60 € donne un PF de 3 ; un trading rentable a un Profit Factor supérieur à 1.",
      "(p. 502) Leviers de 20/30/50/100 pour les tradeurs particuliers, 200/500/1000/2000 réservés « de manière générale » aux professionnels.",
      "(p. 512) Swap : une position gardée le week-end est chargée d'une triple commission de swap ; p. 506, le spread est la différence entre l'offre et la demande.",
      "(p. 520) Répartition des risques : séparer ses 3 % en parts égales, 3 fois 1 % ou 6 fois 0.5 %, plutôt que 2 % + 1 %.",
      "(p. 525) Le stop loss ne doit jamais dépasser 2 % du capital pour un trade unique ; p. 524, une fois fixé il ne bouge que dans le sens du profit.",
      "(p. 530) Breakeven : le texte indique de le faire évoluer tous les 30 pips en intraday, puis dit que la réalité est différente et qu'un breakeven doit s'appuyer sur des niveaux de PD Array ; p. 532, il ramène le risque à 0 % et permet de rempiler sans dépasser le risque maximal.",
      "(p. 542) Pour les débutants : si l'analyse est faite en H1, attendre au moins 1h complète avant de se prononcer sur sa viabilité, 4h pour une analyse H4."
    ]
  },
  {
    "id": "52-6",
    "auteur": "brice",
    "titre": "Maîtrise des marchés financiers (formation de Brice), partie 6 : manipulation des marchés, horaires des bourses, analyse fondamentale, devises et corrélations",
    "type": "pdf",
    "sujet": "PDF",
    "date": "2026-05-26",
    "pages": 940,
    "lien": "https://t.me/c/1930901866/34/52",
    "mots": [
      "market maker",
      "manipulation de marché",
      "faux mouvement",
      "chasse aux stops (stop hunt)",
      "buy stop et sell stop",
      "buy limit et sell limit",
      "horaires des bourses",
      "annonces économiques",
      "analyse fondamentale",
      "la tempête et le calme",
      "paires majeures mineures exotiques",
      "corrélation",
      "indice de devise (DXY)",
      "idée fondamentale",
      "sentiment du marché"
    ],
    "resume": "Sixième partie (pages 543 à 682) du support de la formation Maîtrise des marchés financiers de Brice, publié par Mélanie dans le groupe ; le texte précise page 543 que la suite n'est pas forcément à jour. Elle traite d'abord de la manipulation de marché par les market makers, des horaires des bourses et des horaires clés, des annonces économiques, des faux mouvements (de session et de journée), de la chasse aux stops et des ordres différés (buy et sell stop, buy et sell limit). Elle développe ensuite l'analyse fondamentale en 4 piliers (fondamental, sentiment, price action, technique), le calendrier économique avec la réaction en deux temps « La tempête » puis « Le calme », les gros titres, la nature des monnaies, la corrélation fondamentale des devises, l'idée fondamentale, les paires mineures et croisées, les indices de devise, l'inflation et la dévaluation, la géopolitique et le sentiment du marché.",
    "points": [
      "(p. 545) Les institutions ont des market makers (personnes ou robots) dont le travail est de structurer le marché ; quand elles ont un plan spécifique, elles leur font concevoir des structures pour piéger les tradeurs particuliers.",
      "(p. 550) New-York : la volatilité commence 30 min avant son début, pendant la session de Londres, et elle décide du sens final de la journée en la clôturant à 23h ; Londres : la volatilité commence 1h avant, dans la pré-session de Francfort, et forme généralement le haut ou le bas du jour.",
      "(p. 551) Raisons de trader pendant les horaires clés : grande volatilité, meilleurs set-ups, hauts et bas de journée formés ; le texte dit d'éviter la session asiatique, qui consolide majoritairement.",
      "(p. 556) Jours clés : le lundi continue majoritairement le sens du vendredi, le mardi forme généralement le premier point de retournement de la semaine, le mercredi peut le former s'il n'a pas eu lieu, jeudi et vendredi forment généralement le deuxième point de retournement.",
      "(p. 558) Faux mouvement : un mouvement destiné à induire les tradeurs en erreur ; le texte distingue le faux mouvement de session (début de session baissier suivi d'une forte hausse) et celui de journée.",
      "(p. 573) Différence : le faux mouvement veut induire en erreur, la chasse aux stops est un mouvement franc et brusque de forte ampleur dont le but est de clôturer des positions ; p. 572, un rejet franc et rapide signale une chasse aux stops.",
      "(p. 581) Quatre ordres différés (Buy limit, Sell limit, Buy stop, Sell stop) forment une grosse part des objectifs des market makers ; malgré ces 8 termes il n'y a que 2 actions, la vente et l'achat.",
      "(p. 592) L'analyse fondamentale s'appuie sur 4 piliers : analyse fondamentale, sentiment du marché, price action, analyse technique ; p. 596, l'analyse technique est toujours la dernière étape.",
      "(p. 603) La tempête : dès la publication du chiffre réel jusqu'à quelques minutes après (5 à 30 minutes), marché impulsif et émotionnel, traders robots et débutants ; p. 607, Le calme : jusqu'à quelques heures après, marché rationnel, traders manuels des institutions et indépendants expérimentés.",
      "(p. 609) Entre la partie 1 et la partie 2 : même conclusion, continuation du premier mouvement ; légère différence, consolidation ; partie 2 complètement opposée, inversion du premier mouvement.",
      "(p. 622) Liste de paires pour un tradeur fondamental : GBP/JPY, GBP/AUD, GBP/NZD, EUR/JPY, EUR/AUD, EUR/NZD, et XAU/USD avec beaucoup d'expérience ; p. 621, raisons de ne pas trader le dollar.",
      "(p. 633) Trois principes qui font bouger le marché : un problème fait réagir négativement la monnaie, une bonne nouvelle positivement, sans nouvelle le fondamental est plat et le marché suit l'analyse technique.",
      "(p. 635) L'idée fondamentale est la partie la plus importante du trading fondamental : avant de regarder les graphiques, savoir dans quelle direction se dirige le marché.",
      "(p. 656) Ne pas analyser un indice de devise de manière technique ou au price action : cela demande un suivi quotidien des annonces économiques sur 6 mois minimum ; p. 654, liste des indices (DXY, EXY, JXY...).",
      "(p. 680) Se positionner dans la même direction que les institutionnels et la plupart du temps contre les particuliers ; p. 679, le marché est un jeu à somme nulle ; p. 678, le top 10 des institutions contrôle 63,66 % du marché des changes."
    ]
  },
  {
    "id": "52-7",
    "auteur": "brice",
    "titre": "Maîtrise des marchés financiers (formation de Brice), partie 7 : mentalité du trader, plan de trading, carnet, 10 commandements, 7 péchés, éducation, empirisme et bilan",
    "type": "pdf",
    "sujet": "PDF",
    "date": "2026-05-26",
    "pages": 940,
    "lien": "https://t.me/c/1930901866/34/52",
    "mots": [
      "mentalité du trader rentable",
      "décision et résultat",
      "probabilités",
      "plan de trading",
      "carnet de trading",
      "10 commandements",
      "mindset",
      "7 deadly sins (sept péchés du trading)",
      "FOMO",
      "empirisme négatif",
      "évolution vers la rentabilité (paliers)",
      "bilan"
    ],
    "resume": "Septième partie (pages 683 à 780) du support de la formation Maîtrise des marchés financiers de Brice, publié par Mélanie dans le groupe. Elle est consacrée à la psychologie et à la discipline : mentalité d'un trader rentable (dissocier décision et résultat, penser en probabilités, boucle croyance-test-résultat, dopamine, approche scientifique), plan de trading, carnet de trading (bloc-note ou Excel), les 10 commandements, structurer son trading, le mindset, les règles d'or de l'investissement, les 7 péchés capitaux du trading (dont le FOMO, le sur-trading, le parieur), l'éducation intellectuelle (qui écouter, enseignabilité, étapes de compétence, maîtriser les bases), la mentalité d'évolution par paliers, l'empirisme négatif et un bilan de fin avec les règles d'or de Mehdi et de Brice.",
    "points": [
      "(p. 684) La stratégie ne représente qu'une pièce du puzzle : s'y concentrer entièrement mène inévitablement à l'échec.",
      "(p. 687) Le texte dit qu'il est possible de prendre une bonne décision et d'avoir un mauvais résultat ; p. 689, un résultat négatif malgré les meilleures probabilités ne change rien au fait que c'était la meilleure décision.",
      "(p. 692) La boucle d'apprentissage : Croyance, Test, Résultat, puis test n°2 et mise à jour de la croyance ; d'où l'importance des backtests et des journaux de trading.",
      "(p. 697) Un plan de trading n'est pas une stratégie (celle-ci n'en est qu'un élément) ni un carnet de trading ; utiliser ces documents augmenterait la vitesse d'apprentissage « par 10 ».",
      "(p. 699) Citation attribuée à Richard Dennis : même en publiant le plan dans le journal personne ne le suivrait, les clés sont la discipline et la régularité.",
      "(p. 710) 10 commandements, n°2 : déterminer un montant d'investissement fixe dès le départ, par exemple ouvrir son compte avec 500 € et rajouter 200 € chaque mois ; ne jamais remettre d'argent durant le mois en cours.",
      "(p. 713) Commandement n°5 : mieux vaut ne pas gagner que perdre, un breakeven vaut mieux qu'un stop loss ; si on entre en retard, attendre une nouvelle confirmation d'entrée et surveiller le nouveau ratio.",
      "(p. 729) Le texte dit qu'on ne mesure la difficulté qu'avec des fonds réels, qu'il faut d'abord être constant en démo, et que gagner de l'argent en réel peut être pire que d'en perdre.",
      "(p. 735) Les 7 péchés listés : « vous avez le mauvais gars » (le mauvais broker, p. 736), le joueur à long terme, le retournement de veste, le FOMO tradeur, le tradeur hyper-actif, l'anti boy scout, le parieur.",
      "(p. 747) Pour l'anti boy scout, l'acronyme PREPARE : Pattern et Price, Ratio, Entrée et sortie faciles, Past performance, A quelle heure, Raison, Environnement du marché.",
      "(p. 748) Pour le parieur, la solution est de ne jamais miser plus de 3 % sur 1 trade.",
      "(p. 755) Quatre étapes de traitement d'une information : incompétence inconsciente, incompétence consciente, compétence consciente, compétence inconsciente.",
      "(p. 762) Mentalité d'évolution : on avance dans le trading par paliers de réussite, en maîtrisant un niveau avant de passer au suivant (l'exemple chiffré est à lire dans son contexte dans le PDF, page 762) ; p. 766, le meilleur moyen de franchir un palier est de trader sa limite de gain tous les jours.",
      "(p. 771) Empirisme négatif : chercher les cas où malgré le respect des règles le trade ou la méthode a échoué ; p. 772, le texte cite Nassim Taleb et son empirisme naïf.",
      "(p. 779) Bilan : règles d'or de Brice, dont utiliser un carnet de trading, bannir l'empressement, anticiper les semaines NFP, retirer ou séparer fréquemment ses gains pour se faire un parachute, et si la méthode est bonne le résultat à court terme a peu d'importance."
    ]
  },
  {
    "id": "52-8",
    "auteur": "brice",
    "titre": "Maîtrise des marchés financiers (formation de Brice), partie 8 : figures chartistes et dojis",
    "type": "pdf",
    "sujet": "PDF",
    "date": "2026-05-26",
    "pages": 940,
    "lien": "https://t.me/c/1930901866/34/52",
    "mots": [
      "figures chartistes",
      "chart patterns",
      "consolidation",
      "canal",
      "range",
      "triangle",
      "biseau",
      "diamant",
      "double top",
      "double bottom",
      "XABCD",
      "trendline",
      "doji",
      "rejet"
    ],
    "resume": "Huitième partie (pages 781 à 851) du support de la formation Maîtrise des marchés financiers de Brice, publié par Mélanie dans le groupe. Elle présente les figures chartistes (consolidation, canal, range, ligne de coeur, triangle, biseau, diamant, double top et bottom, XABCD, structure en M et W), ce que le graphique d'un trader dit de son niveau, ce qui se cache derrière les figures, puis les dojis. Les pages suivantes du PDF (852 à 940, un bloc intitulé Formation Trading 2020) ne sont pas reprises ici.",
    "points": [
      "(p. 783) Catégories citées : continuation (support et résistance, canal), retournement (diamant, double top et bottom), essoufflement (biseau, triangle) ; le texte dit que la Trendline est le seul outil réellement nécessaire.",
      "(p. 789) Deux consolidations : dans le cas 1, un pull-back après la cassure donne une confirmation pour prendre position ; dans le cas 2, il n'y a pas de confirmation et on se retient de trader en attendant la prochaine opportunité.",
      "(p. 816) XABCD : TP 1 retracement complet du range, TP 2 retracement complet plus la taille du range, TP 3 sortie manuelle quand le marché sort du canal à contre tendance.",
      "(p. 839) Les figures s'interchangent : un maquillage qui sert soit de tuteur visuel, soit à habituer l'œil à voir les recherches de liquidité pour trader à terme avec un graphique nu ; p. 842, inutile de connaître toutes les figures.",
      "(p. 847) Pour distinguer un doji : le corps, la mèche et la proximité d'un niveau clé, pas les niveaux OHBC ; une mèche en bas signifie un rejet des acheteurs, une mèche en haut un rejet des vendeurs."
    ]
  },
  {
    "id": "18457",
    "auteur": "adrien",
    "titre": "Plan, stratégie et la stratégie des trois écrans pour analyser un graphique",
    "type": "video",
    "sujet": "Replay",
    "date": "2026-08-12",
    "duree": "60 min",
    "lien": "https://t.me/c/1930901866/12/18457",
    "mots": [
      "plan vs stratégie",
      "stratégie des trois écrans",
      "higher time frame (HTF)",
      "middle time frame",
      "lower time frame (LTF)",
      "structure de marché",
      "dealing range (range de négociation)",
      "premium et discount",
      "déséquilibre (imbalance",
      "FVG)",
      "AMD (accumulation",
      "manipulation",
      "distribution)",
      "sessions et macros (temps)",
      "edge",
      "rating des setups",
      "étude du passé"
    ],
    "resume": "Adrien répond d'abord à la question d'un membre sur sa stratégie préférée et celle qui donne le meilleur edge, en distinguant le plan (la structure de marché, haussier ou baissier, et surtout le pourquoi) de la stratégie (la façon d'entrer, choisie selon l'heure et le contexte). Il déroule ensuite sur un graphique la stratégie des trois écrans, qu'il dit tenir de la formation de Brice : higher time frame pour le sens, middle time frame pour la structure et le temps, lower time frame pour la confirmation. Il l'applique en direct puis sur la journée de la veille, en passant par le dealing range, premium et discount, les déséquilibres, les sessions et les macros. Il termine sur les trois questions pourquoi, où, quand, sur l'étude régulière du passé et sur l'ajout progressif des outils.",
    "points": [
      "[00:45] Adrien demande de bien distinguer un plan d'une stratégie, et demande aux participants ce qui compte le plus des deux.",
      "[03:23] Le plan, c'est comprendre où est la structure de marché, savoir si on est bullish ou bearish et surtout pourquoi ; on cherche ensuite des indices qui confirment ce plan, et la stratégie vient s'ajouter dedans.",
      "[03:52] Dans le sens du plan, la stratégie peut être pleine (risque global) ; à contre-tendance, il évoque une autre stratégie : risque réduit, RR réduit, target moins lointaine, ou trade à l'intérieur du range.",
      "[07:30] Il présente la stratégie des trois écrans, qu'il dit tenir de la formation de Brice et qu'on voit aussi chez ICT : un écran higher time frame, un middle time frame, un lower time frame ; peu importe les unités de temps choisies, il faut toujours un time frame supérieur pour l'analyse et le sens.",
      "[08:31] Higher time frame : la structure de marché. Middle time frame : structure et temps (jours de la semaine, session). Lower time frame : la confirmation. Il précise qu'il n'est pas nécessaire d'avoir trois écrans physiques, ce sont des vues différentes.",
      "[09:02] En daily, il regarde la bougie du jour, ce qu'il y a au-dessus et en dessous, les déséquilibres proches, le dealing range dans lequel on se trouve, et chaque jour la position par rapport à l'ouverture du mois, au previous month high/low et au previous week high/low.",
      "[11:53] Le dealing range est borné par le dernier high et le dernier low visibles marqués ; il ajoute 0, 1 et les quadrants (25, 50, 75). Il dit de ne pas aller trop loin chercher des swings, et qu'un déséquilibre doit être noté dans son time frame d'origine et n'être visible que là.",
      "[30:49] À la question d'un membre sur le choix des bornes, il répond que c'est libre selon l'analyse ; il garde le range dominant tant qu'aucun de ses extrêmes n'est cassé, le reste étant des sous-dealing range, des sous-structures.",
      "[34:21] Le dealing range sert à établir si l'on est en premium ou en discount ; en discount on veut en général acheter, en premium vendre, mais il dit qu'on peut trouver un setup d'achat en premium quand le marché a décidé de monter.",
      "[39:45] Il enchaîne les trois questions : pourquoi le prix doit faire ça, où (premium, discount, où on est et où on peut aller), quand (jours de la semaine, sessions, macros) ; il dit qu'en général le haut ou le bas de la semaine se fait en début de semaine.",
      "[41:36] Pour lui, la stratégie qui donne le meilleur edge est celle où tous les éléments sont alignés ; comme ils ne le sont pas toujours, on classe ses setups (A plus, B plus, C) selon qu'on a tous les ingrédients de la recette ou une partie.",
      "[42:16] Un setup n'est pas bon parce qu'il a bien fini : ce qui compte est le processus qui a permis de le prendre ou de l'identifier, et répondre aux trois questions pourquoi, où, quand en respectant la stratégie des trois écrans structure déjà beaucoup le trading.",
      "[48:23] Sur un setup passé, il pose les questions du respect des règles, du discount de la jambe de prix, de l'heure et de la macro ; il dit que l'autorisation de l'heure dépend de chacun et rappelle la formule d'ICT « le temps définit le prix ».",
      "[52:53] Il conseille une étude du passé une fois par jour (par exemple en fin de journée à 23h pour l'intraday ou le scalping) et le week-end sur les grands moments de la semaine, avec captures d'écran, pour éduquer son oeil, en remontant de la confirmation lower time frame jusqu'au niveau daily.",
      "[54:15] Les classifications de swing points (short term, intermediate, long term), Fibonacci, OTE, standard deviation viennent après : inutile de les ajouter si la bougie, l'AMD, le fair value gap et la liquidité ne sont pas maîtrisés ; il faut d'abord trois visions structurées."
    ]
  },
  {
    "id": "19785",
    "auteur": "adrien",
    "titre": "Pourquoi, comment, où, quand : poser son analyse et découper les time frames",
    "type": "video",
    "sujet": "Replay",
    "date": "2026-08-20",
    "duree": "68 min",
    "lien": "https://t.me/c/1930901866/12/19785",
    "mots": [
      "pourquoi comment où quand",
      "découpage des time frames (poupées russes)",
      "4H daily zoomé",
      "sessions (London",
      "pre-market",
      "AM",
      "PM)",
      "AMD (accumulation",
      "manipulation",
      "distribution)",
      "déséquilibre (imbalance",
      "FVG",
      "volume imbalance)",
      "liquidité interne et externe",
      "displacement",
      "MSS (market structure shift)",
      "confluence",
      "new week opening gap (NWOG)",
      "macros 50-10 et 20-40",
      "modèle 2022"
    ],
    "resume": "Adrien ouvre en demandant aux participants quels sont leurs réflexes en arrivant sur un graphique, puis explique que le 4 heures est un daily zoomé et que chaque bougie se découpe en bougies de time frame inférieur, avec les sessions qui s'y logent. Il pose ensuite les quatre questions qui structurent son analyse : pourquoi le prix doit bouger, comment, où, quand, avant de passer au processus de position (risque, stratégie, targets). Il montre qu'on peut aussi partir de la 1 minute et remonter, puis déroule une séquence de lecture (prise de liquidité, MSS, displacement, déséquilibre, retour) sur la journée de la veille, avant de parler de confluences, de ce qu'il garde sur son graphique pour ne pas le surcharger, et de ses macros 50-10 et 20-40.",
    "points": [
      "[01:10] Adrien demande aux participants leurs premiers réflexes sur un graphique ; il dit qu'il ne faut pas confondre se déplacer et être en mouvement : on peut backtester ou regarder beaucoup de vidéos sans progresser si on ne se pose pas les bonnes questions.",
      "[04:17] Pour lui, dès qu'il voit le 4 heures, c'est un daily zoomé, et il contient forcément les sessions ; il rappelle que la London est la plus longue, de 2 heures à 5 heures, et que la bougie 4 heures de 2 heures contient la session de Londres.",
      "[07:04] Il montre le découpage fractal : l'année en 4 trimestres (Q1 à Q4), la journée de 24 heures en 12 puis en 6 heures ; les bougies 4 heures commencent à 2 heures, 6 heures, 10 heures, et il leur rattache les sessions (London, pre-market, AM session, PM session), la lunch se juxtaposant entre deux.",
      "[09:34] Chaque bougie, de l'annuelle à celle de 4 heures, se lit en quatre phases (Q1 à Q4) et suit accumulation, manipulation, distribution ; il présente cela comme de la pure structure de marché, sans les actualités.",
      "[13:51] Les questions à se poser pour trouver son setup sont les mêmes que pour faire son biais : pourquoi le prix doit bouger (ou ne pas bouger) et comment, puis où, puis quand ; il dit qu'ICT le dit au fil de ses épisodes sans le formuler ainsi.",
      "[14:55] Le comment : high ou low resistance liquidity run, consolidation ou non, phase de marché. Le pourquoi : en premium on doit revenir à l'équilibre ou en discount, prendre une liquidité interne ou externe, ou réintégrer un déséquilibre tout juste créé (volume imbalance compris).",
      "[17:24] Le où : des limites comme le previous week low, le début d'un déséquilibre weekly, un volume imbalance daily ; il dit que le marché laisse parfois des volume imbalance ouverts mais les comble tôt ou tard.",
      "[18:07] Le quand : weekly profile (il cite l'attente d'un low of the week le mardi et d'un high of the week le mercredi), daily profile (il cite le retracement du vendredi), nouvelle session, timing clé, annonce économique ; il dit que les questions se complètent.",
      "[19:41] Si les réponses ne sont pas claires, il conseille de s'abstenir. Une fois le plan posé vient un second comment, le processus de position : combien je risque, quelle stratégie (il cite l'opening range, le FVG M15 de l'Asian, le macro-breaker, le modèle 2022), et il réduit son risque à contre-tendance.",
      "[21:16] On peut aussi procéder à l'inverse : partir de la 1 minute, marquer l'ouverture de 6 heures, le London low et le London high (un dealing range en termes d'horaire et non de structure), puis monter en 5, 15 minutes et 1 heure ; il rappelle de ne pas descendre sans savoir ce qui se passe au-dessus.",
      "[29:39] En 5 et 1 minute on veut du respect de la structure 15 minutes puis du respect du déséquilibre 5 minutes, et c'est alors qu'on cherche du displacement ; capturer une partie du mouvement suffit, le reste est le processus de position (stratégie, money management, targets, stop).",
      "[40:54] Séquence appliquée à la journée de la veille : prise de liquidité, market structure shift, displacement avec ouverture d'un déséquilibre, puis repricing du déséquilibre ; il y ajoute le test du quadrant, du premium vers le discount, et un modèle 2022.",
      "[51:37] Il insiste sur les confluences (M1, M5, H1 ou weekly sur la même zone, avec displacement sur une zone clé) ; il dit que réduire ses targets sur des zones clés à confluence fait souvent aboutir au TP, qu'on peut sortir avant sa target, et que son travail est de trouver pourquoi plutôt que d'avoir raison.",
      "[56:30] Ce qu'il garde sur son graphique : ouverture du mois, previous week high et low, déséquilibre le plus proche du prix, en daily previous day high et low ou au moins un déséquilibre, en 4 heures les déséquilibres high probability sur niveaux clés et les 5 derniers new week opening gap, hauts et bas des sessions précédentes seulement ; il ne trace pas les first FVG, et il retire les repères chaque jour.",
      "[65:17] Sur les macros, il dit que les 20-40 sont souvent des mouvements internes de retracement au milieu d'une bougie d'une heure, et que les grosses macros de distribution sont plutôt les 50-10, à cheval entre deux bougies ; les macros ne peuvent pas être toute la base du trading, la structure valide ou invalide reste l'essentiel."
    ]
  },
  {
    "id": "21953",
    "auteur": "adrien",
    "titre": "Live pre-market sur le Nasdaq : structure H4 et H1, dealing range, annonces et confirmation avant d'agir",
    "type": "video",
    "sujet": "Replay",
    "date": "2026-08-31",
    "duree": "112 min",
    "lien": "https://t.me/c/1930901866/12/21953",
    "mots": [
      "pre-market",
      "Nasdaq",
      "SP500",
      "market structure shift (MSS)",
      "dealing range",
      "premium et discount",
      "swing",
      "déséquilibre (FVG)",
      "inversion de déséquilibre (IFVG)",
      "standard deviation",
      "MMXM (market maker model)",
      "new week opening gap (NWOG)",
      "annonces",
      "manipulation et rééquilibrage",
      "niveaux clés"
    ],
    "resume": "Adrien commente en direct le Nasdaq (micro, en 1 minute) en pre-market, avec une autre voix qui l'interrompt pour poser des questions. Il part du daily et du weekly pour situer le contexte, puis descend en H4, H1, M15 et M5. Il parle de la confirmation d'un market structure shift, du choix du dealing range (bougie précédente en daily, swing imprimé plutôt que bougie H4 non terminée), des standard deviations qui tombent sur des niveaux clés et du MMXM, qui doit normalement se résoudre en prenant la liquidité, sans y être obligé. Il explique aussi comment il voit les annonces (des excuses pour que le prix bouge), la différence entre manipulation et rééquilibrage, et il suit le SP500 en parallèle. Sur un déséquilibre M15, il dit vouloir une confirmation.",
    "points": [
      "[01:07] Avant d'aller en 15 minutes, il revient en daily : previous day high, quadrants, contexte weekly. Il regarde d'abord la structure et ce qu'il y a autour, avant la liquidité [03:38].",
      "[04:50] Dans ce live, une discussion porte sur le market structure shift en H4 : la réponse donnée est qu'il est confirmé à partir de la clôture. Un même mouvement peut se lire en market shift sur une unité de temps et en market structure shift sur une autre [05:53]. Pour que le price action se déploie en daily et en weekly, il faut qu'il le fasse en H4, en H1, etc. [06:01].",
      "[08:55] Le dernier dealing range en daily, c'est la bougie précédente (son haut et son bas). En H4, il le voit comme un daily zoomé, avec son premium et son discount. Le dealing range dépend de ce qu'on décide de regarder [09:14].",
      "[09:49] Une bougie H4 non terminée n'a pas d'amplitude connue : on ne sait pas jusqu'où le mouvement ira. Il faut observer en 1 heure le dernier swing imprimé (une bougie centrale avec une bougie de chaque côté) [10:03]. Regarder son dernier range comme ça en H4, c'est une erreur [10:16].",
      "[10:26] Il pose d'abord ses points daily, leurs confluences, les déséquilibres daily et weekly, puis regarde dans quels dealing ranges le prix se trouve.",
      "[11:08] Il projette une jambe de prix en cherchant une standard deviation qui correspond à un niveau clé (ici le previous day high), et juge cela parfait.",
      "[11:49] Accumulation, manipulation : la mèche se fait dans les 15 premières minutes, et la bougie de 1 heure a une heure pour s'imprimer.",
      "[13:54] À la question de savoir si un MMXM doit se résoudre en prenant la liquidité : normalement oui, mais ce n'est pas obligé. Le SP500 peut avoir fini son market maker model alors que l'autre indice est en retard, car les marchés bougent ensemble [14:00].",
      "[14:36] Les niveaux affichés en M15 sont des niveaux clés de time frame supérieur : c'est à l'intérieur qu'il veut voir des réactions, des mouvements et des séquences se créer. À l'approche d'une nouvelle bougie M15, il essaie de comprendre ce qui se passe en M15 [16:44].",
      "[22:47] Sur les annonces : il ne sait pas ce qui va être dit ni comment le marché va réagir ; tant qu'il y a de la volatilité et qu'il peut lire le price action, ce sont des excuses pour que le price action bouge. Il distingue moments de séquence et moments de pause [23:08], et manipulation (déséquilibrer) contre rééquilibrage (structure de marché) [23:51].",
      "[24:52] En M15, c'est quand on commence à ajouter le temps et les sessions ; une séquence faite par une session peut être dupliquée.",
      "[26:39] Quand le regular trading hours n'est pas encore ouvert sur les futures, il repasse en electronic trading hours, seul ce qu'on peut observer.",
      "[48:09] Un déséquilibre M15 peut jouer le rôle de ballast : il tient ou il bascule, et on veut une confirmation [48:20]. Il regarde si le prix clôture en dessous ou si les déséquilibres commencent à s'inverser [49:53].",
      "[77:38] Il suit le SP500 en M15 en parallèle du Nasdaq, par exemple l'inversion d'un déséquilibre sur le SP500, puis une divergence entre les deux [98:55]."
    ]
  },
  {
    "id": "24276",
    "auteur": "adrien",
    "titre": "Parcours des contenus d'ICT, lire un sweep and close par le time frame supérieur et garder un plan simple",
    "type": "video",
    "sujet": "Replay",
    "date": "2026-09-12",
    "duree": "66 min",
    "lien": "https://t.me/c/1930901866/12/24276",
    "mots": [
      "ICT",
      "mentorat 2017 (core content)",
      "mentorat 2022",
      "Candle Range Theory",
      "AMD",
      "sweep and close",
      "new week opening gap (NWOG)",
      "new day opening gap (NDOG)",
      "RTH gap",
      "first FVG",
      "FVG high probability",
      "breakout traders",
      "plan de trading",
      "stratégie des 3 écrans",
      "structure de marché HTF"
    ],
    "resume": "Live à plusieurs voix : Adrien, des membres et Brice, qui intervient vers la fin. Adrien répond d'abord à une question d'un membre sur l'évolution des contenus d'ICT (le mentorat 2017, le mentorat 2022, puis 2023 et 2024) et sur les noms de concepts qui changent. Il enchaîne sur la question de reconnaître un vrai sweep de liquidité quand une grosse bougie fait une mèche sans clôturer. Sa réponse : un sweep and close ne vaut que par rapport aux niveaux de time frame supérieur (déséquilibres weekly, daily et 4h, liquidités, anciens new day et new week opening gap, RTH gap, first FVG) ; le reste est du bruit d'une minute. Il parle aussi de la décision de prendre un partiel, de la revue de marché et de la liquidité installée des deux côtés avant une grosse annonce. Il plaide ensuite, avec Brice, pour un plan de trading simple qui tient sur une carte de visite, puis explique la stratégie des trois écrans.",
    "points": [
      "[01:15] Adrien dit que le live trading et le live formation sont tous deux très bien et se complètent : en live trading, on ne prend pas forcément les bons réflexes, car celui qui trade ne dit pas forcément tout ce qu'il pense ; ce live est ouvert à tous, débutants compris, sert à travailler et approfondir les bases, et reste sur du price action et de l'ICT.",
      "[05:56] Sur l'évolution des contenus d'ICT : Adrien dit que le mentorat 2017 (core content) était un cursus privé de 12 mois, très dense, qui explique tout ce qu'il y a derrière un modèle (structure de marché, corrélations, forex, matières premières, indices, taux d'intérêt, zones), ICT l'ayant ensuite mis gratuitement sur YouTube.",
      "[09:59] Pour Adrien, le mentorat 2022 est un bon point de départ, car accessible : un modèle pour la direction, le biais, l'invalidation du biais et l'entrée, qui marche sur tous les marchés ; en revenant au 2017, il a retrouvé les mêmes choses expliquées de façon plus compliquée. Les mentorats 2023 et 2024 ajoutent de la précision (new week opening gap, zones temporelles, RTH gap, stop hunts en pré-market). Le core content donne la vision globale des classes d'actifs, alors que le 2022 et la suite sont très concentrés sur les indices.",
      "[12:59] Un autre intervenant du live ajoute qu'ICT faisait un 13e mois, qu'il croit non remis sur YouTube, et que le modèle 2022 en vient ; il dit qu'ICT reprend chaque année un modèle avec des concepts déjà vus, sans emboîtement strict : inutile d'avoir fait le 2023 pour comprendre le 2025, mais sans le 2016 et le 2017 il manque des informations.",
      "[17:00] Adrien dit que la Candle Range Theory est une revisite de l'AMD, qu'ICT n'a jamais appelée ainsi ; il tient à donner les termes comme ICT les a utilisés, avec Brice et Mélanie, pour ne pas semer la confusion chez un nouvel élève (c'est, dit-il, son éthique).",
      "[21:06] Question sur le vrai sweep : Adrien commence par se demander quel jour on est et où on est, puis étudie la structure en daily et weekly, repère le niveau clé où le marché accumule, ce qu'il y a au-dessus et en dessous (previous day high et low, déséquilibres), et les confluences, comme les 50 % d'un déséquilibre.",
      "[28:10] Il dit qu'un sweep and close sur une bougie d'une minute est du bruit s'il ne touche rien du time frame supérieur ; le premier réflexe est de demander ce que le sweep a touché en time frame supérieur, pour ne pas paniquer sur une mèche.",
      "[29:41] Sans déséquilibre ni liquidité visible en time frame supérieur, il regarde les anciens new day opening gap (chez lui : gris pour les cinq derniers, jaune pour celui du jour), le new week opening gap (orange), puis le first FVG, puis le RTH gap. Il explique le RTH gap : en regular trading hours il n'y a que la clôture de 16h et l'ouverture de 9h30 du lendemain, ce qui est entre les deux n'existe pas ; lui regarde toujours le marché en electronic hours. Pour lui, la réponse est dans la structure HTF, les first FVG et RTH gap, ou les anciens new day et new week opening gap, car le marché ne réagit qu'à ça.",
      "[32:33] Il renvoie aux éléments du marché (expansion, consolidation, retournement, continuation) que Mélanie travaille avec Brice dans la formation du Live Club, pour comprendre pourquoi le marché fait ce qu'il fait.",
      "[35:03] Sur le partiel : Adrien dit que prendre un partiel est toujours frustrant, mais qu'il se rappelle « un tiens vaut mieux que deux tu l'auras ». Plus loin il dit que ce qui compte est la décision prise, pas la taille du mouvement pris, et que gagner de l'argent, c'est aussi savoir ne pas en perdre, donc protéger son capital.",
      "[46:06] Il dit que la revue de marché est hyper importante : revenir sur sa journée et décortiquer le marché (qu'est-ce qui s'est passé, où on était, quand, comment). Il évoque aussi l'exercice d'écrire ses idées en direct pour vérifier en fin de session si on a respecté ce qu'on a écrit (selon lui, Mélanie le fait ainsi, lui préfère le dire à voix haute) ; l'important est d'être vrai avec soi-même.",
      "[50:20] Avant une grosse annonce, Adrien décrit les mèches des deux côtés comme de la liquidité installée pour créer de la manipulation, qui déclenche des stops et des breakout traders ; il parle d'une tempête puis du vrai mouvement.",
      "[55:19] Plan de trading : Adrien rapporte la consigne de Brice, un plan hyper simple qui tient sur une carte de visite (deux ou trois points). Brice ajoute ensuite, avec l'image de la checklist du pilote, que cela ne marche qu'avec de l'expérience et des connaissances, et qu'il faut apprendre à soustraire des informations pour avoir de la clarté.",
      "[59:47] Adrien dit que AMD, modèle 2022, breaker, OPR ou Macro Breaker sont des manières d'expliquer une même séquence ; pour lui il n'y a pas de meilleure stratégie, on choisit ce qui convient, après avoir compris ce qu'est une bougie, un ensemble de bougies et une jambe de prix (le plus grand définit le plus petit).",
      "[63:33] Stratégie des trois écrans : l'écran d'exécution, un écran pour le temps et la structure de marché, plus haut, et un pour la direction long terme, encore plus haut ; Adrien situe la structure de marché de 1h à weekly, et le temps (sessions, macros) à partir du 15 minutes et en dessous."
    ]
  },
  {
    "id": "27415",
    "auteur": "adrien",
    "titre": "Templates TradingView et divergences : ce qu'elles sont, ce qu'elles ne remplacent pas",
    "type": "video",
    "sujet": "Replay",
    "date": "2026-09-30",
    "duree": "56 min",
    "lien": "https://t.me/c/1930901866/12/27415",
    "mots": [
      "divergence (SMT)",
      "sœur malade (six sisters",
      "retard)",
      "forces relatives",
      "corrélation (DXY",
      "EURUSD)",
      "draw on liquidity",
      "narrative",
      "biais",
      "niveau clé",
      "pre-market",
      "modèle 2022",
      "templates TradingView",
      "projection",
      "AMD"
    ],
    "resume": "Adrien commence par les templates TradingView : copier un template pour garder plusieurs jeux d'annotations indépendants sur le même graphique. Il traite ensuite le sujet des divergences, demandé par un membre. Il distingue la divergence qui sert à entrer de celle qu'on rencontre devant soi quand on est déjà en position, explique qu'elle se lit dans le contexte de la structure, du biais et de la narrative, et la différencie du retard de la sœur malade. Il illustre avec le DXY et l'EURUSD, avec le réglage du curseur synchronisé entre graphiques, et insiste sur trois idées : la divergence n'est qu'une confirmation, pas un signal d'entrée ; elle compte sur un niveau clé et un horaire clé ; elle ne remplace ni la structure ni le modèle. Il finit sur la projection avant la confirmation.",
    "points": [
      "[00:27] Adrien présente l'organisation des templates dans TradingView : on peut copier un template pour conserver ses annotations d'origine et en faire de nouvelles dans la copie ; les deux graphiques restent indépendants (une annotation ajoutée sur l'un n'apparaît pas sur l'autre). Il précise que copier prend du temps s'il y a beaucoup d'annotations.",
      "[05:12] Il suggère plusieurs templates selon l'usage : projections et higher time frame, structure en middle time frame (1 heure, 4 heures), un template avec seulement les first FVG, new week opening gap et RTH gap, un pour le backtest ; un template avant et après (par exemple en début puis en fin de semaine) permet de voir l'évolution du marché. Il dit qu'il faut un abonnement pour en avoir plusieurs.",
      "[12:44] Il distingue deux emplois de la divergence : celle qui permet d'entrer en position et celle qu'il appelle la divergence devant, rencontrée sur son chemin quand il est déjà en position, qui l'oblige à prendre une décision.",
      "[14:36] Il demande de ne pas confondre une divergence dans le sens du biais ou du draw on liquidity avec une divergence qui annonce un retracement, à laquelle on fait le moins confiance ; dans une tendance haussière, l'actif corrélé qui n'a pas besoin de prendre la liquidité est le plus fort, et il rattache cela aux forces relatives.",
      "[20:01] Il différencie la divergence de la sœur malade : un actif qui va dans le même sens mais en retard (il cite le Dow Jones face aux deux autres indices) ; la divergence parle de temps, la sœur malade de structure de fond. Il dit que ce qu'on entend parfois sous le nom de six sisters renvoie à cela.",
      "[23:16] La divergence sert plutôt à déterminer un retournement et on la veut à un moment ou un niveau précis ; il conseille de commencer par les repérer en higher time frame dans le biais, puis d'appliquer au draw on liquidity intraday par rapport aux sessions.",
      "[23:57] Il prend le DXY et l'EURUSD (corrélation négative) : un modèle 2022 sur le DXY se retrouve à l'inverse sur l'EURUSD ; il dit utiliser pour ces deux actifs les mêmes sources que celles qu'ICT utilise.",
      "[26:22] Une divergence a de l'intérêt quand elle se passe sur un niveau clé et dans un timing clé (il décrit un exemple en weekly dans un volume imbalance), pas au milieu de nulle part ; il applique le même contrôle en 15 minutes sur un déséquilibre daily et un new week opening gap.",
      "[27:05] Réglage TradingView : en configurant les templates en double écran, il synchronise le curseur entre les deux graphiques (case intervalle et heure cochées, symbole décoché) pour voir le même moment sur l'autre actif et repérer plus vite la divergence.",
      "[31:50] Pour le couple EURUSD et DXY, il veut la prise de liquidité sur le DXY : si le modèle se crée sur l'EURUSD sans exister sur le DXY, il se méfie ; l'inverse est moins vrai. Il explique l'avoir compris en étudiant les divergences, le DXY drive l'EURUSD et pas l'inverse.",
      "[36:00] La divergence ne remplace pas la structure de marché ni le modèle ; c'est une confirmation d'un signal déjà présent, pas un signal d'entrée. Il compare à vérifier avant de tourner le volant plutôt que regarder le rétroviseur après.",
      "[39:40] Au pre-market, on peut avoir des divergences partout puis un mouvement unique à l'ouverture ; il explique que le pre-market sert à mettre la liquidité en place et que privilégier la divergence sur la structure, le temps et la narrative conduit à se tromper.",
      "[41:05] Une divergence devant dans le sens du biais l'incite à maintenir un trade, mais jusqu'à un certain degré : quand une structure est cassée on en crée une nouvelle, et un marché doit respirer ; il met en garde contre le fait de tenir par envie d'avoir raison et dit que ce n'est pas binaire.",
      "[45:40] Il veut les divergences sur des niveaux clés et des horaires clés (il cite le pre-market comme phase de manipulation) ; au milieu de la session de Londres, en no man's land, il dit de se poser des questions et de se demander si on rattrape un couteau qui tombe.",
      "[48:36] À un membre qui voit des divergences un peu partout, il répond de se demander dans quelle phase de marché on est, quelle heure il est et pourquoi le marché consolide ; il dit qu'il faut projeter à l'avance (3 bougies M5 pour une M15, 4 M15 pour une 1 heure), puis attendre des confirmations dans le sens de la projection, la divergence n'étant qu'un petit plus."
    ]
  },
  {
    "id": "30311",
    "auteur": "adrien",
    "titre": "Aborder une grosse annonce (CPI, NFP, FOMC) et savoir quand invalider son biais",
    "type": "video",
    "sujet": "Replay",
    "date": "2026-10-15",
    "duree": "63 min",
    "lien": "https://t.me/c/1930901866/12/30311",
    "mots": [
      "CPI",
      "NFP",
      "FOMC",
      "annonce économique",
      "biais (bias)",
      "invalidation du biais",
      "data high",
      "data low",
      "BPR",
      "turtle soup",
      "new week opening gap (NWOG)",
      "new day opening gap (NDOG)",
      "RTH gap",
      "liquidité externe et interne",
      "statuts du marché"
    ],
    "resume": "Adrien répond à deux questions de membres : comment aborder une grosse annonce économique (CPI, NFP, FOMC) et participer, puis quand invalider son biais. Il prend le CPI du jour (8h30, comme tous les CPI, dit-il) et relit le graphique : le contexte d'avant l'annonce (déséquilibre 1h, BPR, liquidités de Londres et du pré-market), le schéma habituel autour de l'annonce (data high, data low, tempête puis vrai mouvement), et pourquoi il ne s'est pas produit ce jour-là. Il explique ensuite l'invalidation du biais en descendant les time frames : daily, 4h, 1h, puis M15 et M5, en regardant ce qui est respecté ou violé, la clôture des corps et les corrélations (ES, DXY, taux). Il insiste sur le fait que la structure reste la base et que le reste s'y ajoute.",
    "points": [
      "[01:48] Avant une annonce, Adrien dit de préparer son biais et repérer une liquidité proche, et de préférer un marché où la manipulation (de session, de journée) a déjà eu lieu ; sans manipulation préalable, c'est probablement l'annonce qui la fera. Il se demande toujours ce qui s'est passé avant et quelle serait la bonne manipulation pour le CPI ; il prévient des slippages et dit d'entrer large.",
      "[02:55] Il part d'un déséquilibre 1h formé en session asiatique juste sous un ancien new week opening gap (donc, pour lui, high probability) ; un BPR se repère facilement quand un déséquilibre est inversé par un autre ; il regarde en lower time frame (M15, M5) si des liquidités short term ont été prises, et note qu'un gap se crée aussi entre la clôture de 8h29 et l'ouverture de 8h30, comme pour un new day ou new week opening gap.",
      "[07:44] Dans ce cas, une entrée sûre aurait demandé une cassure puis un retest avec inversion et respect du BPR ; sinon seule une entrée en turtle soup était possible, qu'Adrien juge très dangereuse et réservée à l'expérience. Il rappelle que le marché évolue : ce qui était un bon TP il y a des années peut être un stop aujourd'hui.",
      "[11:15] Le schéma habituel autour d'une annonce : le bas créé en une minute au moment du CPI est le data low, le haut est le data high ; on va chercher un côté de liquidité puis l'autre, avec une phase de manipulation où l'on ne veut pas être dans l'annonce, puis la distribution. Ce jour-là, ce schéma classique ne s'est pas produit parce qu'il allait contre ce qu'on attendait en higher time frame (le déséquilibre weekly).",
      "[15:30] Lecture intraday : depuis Londres et le pré-market de New York, le prix n'a travaillé que sur des quadrants et d'anciens BPR dans un dealing range ; Adrien dit qu'un new week opening gap est plus fort qu'un déséquilibre 1h (il y a tout dans le nom), et que le prix revient travailler dessus.",
      "[17:17] Il replace la journée dans les phases et statuts du marché (éléments d'un trade vus avec Mélanie) : une journée de pause en consolidation peut servir à créer un previous day low ; après une prise de liquidité externe, le marché va chercher les liquidités internes (un déséquilibre à l'intérieur peut être vu comme liquidité interne) ; le low hanging fruit du daily est le previous day low, celui de l'intraday le low de Londres. Il dit qu'ils tradent des structures de marché conjuguées au temps, que le temps n'était pas avec eux dans ce setup, alors qu'il l'est souvent à l'open, sur la bougie de 10 heures et sur le silver bullet.",
      "[22:55] La bougie d'annonce ne se fait pas forcément dans le sens du biais : souvent elle trompe, déclenche des stops dans le mauvais sens, puis les liquide dans l'autre ; une bougie à gros corps peut devenir une mèche une heure après. Si l'on ne sait pas comment aborder un NFP, il propose de le laisser passer à 8h30, de traiter au plus la première macro juste après (8h50 par exemple), sinon d'attendre la session suivante : pendant un NFP on n'est pas en consolidation mais en manipulation ou en distribution.",
      "[26:04] Exemple d'invalidation tiré d'une vidéo de biais qu'il avait envoyée : avec le new week opening gap de la semaine, on n'est pas obligé de le combler, seulement d'en repricer les 50 % ; condition qu'il se fixait : si le prix n'arrive pas à clôturer en dehors du déséquilibre daily, il n'ira pas chercher le previous week high, donc le biais est invalidé. Il précise qu'on ne le sait qu'en fin de journée.",
      "[28:46] Il dit que le 4h est un daily zoomé : on voit la même chose avec plus d'éléments, et on regarde ce qui est respecté ou non. Parmi les signes de rejet qu'il montre : une prise de liquidité qui ne suffit pas à conclure, une clôture au corps, une mèche qui revient aux 50 %, des equal highs du weekly, et le quadrant supérieur d'un déséquilibre (les 50 % des 50 %) en confluence.",
      "[36:45] Il trace un fibo sur le dealing range 4h : retour dans le premium (les 75 %), au-dessus du new week opening gap et dans la zone OTE, avec une prise de liquidité ; il montre un déséquilibre 4h créé en cassant la structure après une prise de liquidité, resté ouvert puis respecté ensuite sans clôture à l'extérieur. Il dit qu'il montre exprès plusieurs lectures car il n'y a pas qu'une seule manière de lire le marché.",
      "[43:40] Il regarde d'abord la structure, puis où le prix est inefficace ; il trace le dernier RTH gap, absent en electronic hours au moment du pré-market. Il explique que les meilleurs order blocks prennent la liquidité et se forment sur des niveaux clés, et qu'un breaker validé peut se raffiner en prenant l'ensemble de longues mèches.",
      "[48:50] À l'ouverture de 9h30, sous un gros gap ancien, il dit qu'on s'attend plutôt à son respect qu'à sa cassure ; d'où l'intérêt de garder les anciens new week opening gap (les cinq derniers ou plus), à condition qu'ils restent cohérents, à proximité de zones qui intéressent. Il dit aussi que le prix est attiré par les zones où l'on a quatre ou cinq new week opening gap plutôt que par un seul.",
      "[50:55] Pour invalider son biais : écouter le marché plutôt que ce qu'on veut. Il commence par le 4h (liquidités, equal highs weekly, 50 %, anciens déséquilibres), puis le 1h (structure : qu'est-ce qui est respecté ou violé, et le violé l'est-il par une consolidation ou par un mouvement franc ?) ; il dit que les mèches font les dégâts et que les corps font l'histoire.",
      "[53:43] Quand on ne sait pas, attendre d'avoir un time frame supérieur avec soi : pour qui trade en une minute, au moins du M5 et du M15 ; une bougie 1h reste quatre bougies M15, on attend leurs clôtures puis on vérifie la 1h (mèche, niveau touché), même chemin pour valider ou invalider. Il ajoute que si l'on reste longtemps en position sans toucher le pd array attendu, l'heure qui tourne peut justifier de se payer ; le prix d'ouverture du jour aide aussi à deviner l'invalidation.",
      "[59:46] Une fois la lecture en structure efficace, on peut regarder les corrélations (ES à côté du Nasdaq : divergence ou retard, DXY, rendements, taux) pour alimenter sa narrative ; Adrien dit que cela s'ajoute à la structure de marché et ne la remplace pas."
    ]
  },
  {
    "id": "33736",
    "auteur": "adrien",
    "titre": "L'AMD bougie par bougie et la classification des swings (swing protégé)",
    "type": "video",
    "sujet": "Replay",
    "date": "2026-11-02",
    "duree": "69 min",
    "lien": "https://t.me/c/1930901866/12/33736",
    "mots": [
      "AMD (accumulation",
      "manipulation",
      "distribution)",
      "phase X (retracement)",
      "prix d'ouverture",
      "timeframes parents et enfants",
      "premium et discount",
      "swing protégé (protected swing)",
      "short term",
      "intermédiaire",
      "long terme",
      "classification des swings",
      "fair value gap (FVG) high probability",
      "liquidité interne et externe",
      "dealing range",
      "statuts du marché",
      "modèle 2022"
    ],
    "resume": "Adrien répond à deux demandes de membres : l'AMD, qu'il appelle la base, et comment savoir qu'un swing est protégé. Il montre l'AMD sur une bougie (ouverture, manipulation, distribution, phase X), puis sur les time frames qui s'emboîtent (année, trimestre, mois, heure), en insistant qu'une bougie en cours ne s'interprète qu'à sa clôture et qu'on la projette à l'avance en s'aidant du prix d'ouverture, du premium et du discount. Il enchaîne sur la classification des swings : swing high et low, short term, intermédiaire, long terme, et le swing protégé. Il précise que cela ne remplace ni la structure de marché ni le Fibonacci, que les swings à l'intérieur d'une jambe comptent peu, et conclut sur les bases à poser avant d'ajouter des outils, dont l'étude d'une année complète.",
    "points": [
      "[00:56] Adrien prévient qu'on ne doit pas se dire « j'ai un swing protégé, je mets mon SL et je ne bouge plus » : tous les concepts se travaillent d'abord en grande unité de temps, jamais isolés, car c'est le contexte de la structure de marché qui dit si un swing est protégé ; on le regarde en grand time frame puis on le suit en lower time frame.",
      "[02:56] Conseil pour apprendre un concept : aller sur un graphique vide et même sur un marché qui n'est pas le sien (or, EURUSD), car apprendre un concept et connaître son marché sont deux choses différentes, et à force de regarder son marché on enregistre des captures dans sa tête.",
      "[03:44] Il décrit l'AMD sur une bougie annuelle à quatre points (ouverture, point bas, point haut, clôture) : l'ouverture est un repère neutre, la manipulation est la mèche à contre-sens, puis la distribution commence quand le prix repasse le prix d'ouverture ; la phase X est le petit retracement final, présente seulement si la bougie clôture en mèche.",
      "[07:42] Il dit ne pas vouloir trop travailler la phase X ; pour la manipulation, on peut attendre un PD array de time frame supérieur, un reversal (souvent un modèle 2022 avec breaker ou inversion) sur un niveau clé, puis surfer la distribution, soit depuis le point d'entrée de l'AMD, soit en prenant la vraie distribution.",
      "[09:21] Une bougie d'un an contient douze bougies mensuelles, chacune avec son ouverture, son point bas, son point haut et sa clôture, donc son propre AMD ; il le montre aussi sur un trimestre baissier, à la hausse comme à la baisse, et dit qu'un AMD a toujours une bougie ou une jambe précédente qui donne une référence.",
      "[13:37] Le but : savoir où le prix a ouvert, où il peut aller et dans quelle phase on est (ouverture et accumulation, manipulation après une prise de liquidité, distribution une fois le prix d'ouverture repassé) ; sur un mois il regarde ce qu'il y a au-dessus et en dessous du prix (previous month high et low, déséquilibre, ATH) et se représente deux grands scénarios à l'ouverture.",
      "[17:30] Une bougie en cours ne s'interprète pas, seulement quand elle est clôturée : on l'imagine à l'avance, par exemple sur une bougie d'une heure dont il reste une trentaine de minutes, en se demandant si elle clôturera en bougie haussière, baissière ou d'indécision.",
      "[20:31] Les timeframes parents et enfants : les enfants s'impriment pour former la bougie du parent et leurs AMD forment l'AMD du time frame supérieur ; une bougie daily demande environ 23 ou 24 bougies d'une heure, donc autant d'AMD qui se succèdent.",
      "[22:50] Par rapport à la bougie d'une heure (et non à la structure), ce qui est au-dessus du prix d'ouverture est le premium et en dessous le discount ; il dit que vendre le plus haut possible dans le premium et près du prix d'ouverture donne plus de chances de vendre dans la manipulation et de surfer la distribution, et que l'inverse vaut pour acheter ; il note qu'une bougie qui clôture à son ouverture est rare.",
      "[24:45] L'AMD sert à valider la structure de marché ; en une heure l'AMD se fait dans les 30 premières minutes, et on le contrôle en petites unités en regardant si ce sont les PD arrays baissiers ou haussiers qui sont respectés, avec du mouvement franc plutôt qu'un high resistance liquidity run.",
      "[34:00] Les meilleures bougies pour un AMD sont celles qui distribuent, où l'on s'attend à créer un fair value gap ou à le repricer puis à s'en éloigner ; il distingue quatre statuts de marché : consolidation, retracement, retournement, distribution.",
      "[40:31] Classification des swings : un swing high est une bougie centrale plus haute que celle de gauche et celle de droite ; un short term est un swing high ou low qui est vite récupéré, un intermédiaire est un swing avec un short term de chaque côté, un long terme est un swing avec un intermédiaire de chaque côté ; le long terme est ce qu'il appelle le swing protégé.",
      "[47:00] Il dit que cette classification sert surtout en une heure, dans une structure brouillonne ou en consolidation, pour être plus patient et savoir à quel swing faire confiance ; elle ne remplace ni le Fibonacci ni la structure de marché, et les swings à l'intérieur d'une jambe ou d'un dealing range ne l'intéressent pas pour la structure, qui est la casse d'un haut ou d'un bas (il dit que Brice l'explique dans l'académie).",
      "[53:00] Un fair value gap high probability est selon lui un fair value gap qui casse franchement la structure ; quand on revient dedans, le swing d'origine devient un intermédiaire. Il rappelle que le marché va de liquidité en fair value gap, alternant liquidité externe et liquidité interne, et que, dans une direction donnée, on ne veut pas qu'on revienne chercher son long terme.",
      "[65:00] L'essentiel est de savoir où la structure est valide ou invalide, ce que dit le parent, si l'enfant le suit, quel est le timing et le statut du marché ; il demande au moins un marquage en time frame supérieur et un repère daily (new week opening gap, midnight open, previous day high et low), et recommande d'étudier une année complète de 12 mois avant d'ajouter des outils comme le first FVG ; il dit que la valeur d'un trade tient à ce que la visualisation se réalise, pas à l'argent."
    ]
  },
  {
    "id": "36816",
    "auteur": "adrien",
    "titre": "Après une mauvaise journée, routine d'analyse du haut vers le bas, macro breaker et modèle 2022",
    "type": "video",
    "sujet": "Replay",
    "date": "2026-11-11",
    "duree": "110 min",
    "lien": "https://t.me/c/1930901866/12/36816",
    "mots": [
      "mauvaise journée (psychologie)",
      "journal émotionnel",
      "niveaux clés",
      "HTF",
      "dealing range",
      "premium et discount",
      "AMD",
      "displacement",
      "market structure shift (MSS)",
      "macro breaker",
      "breaker",
      "IFVG",
      "turtle soup",
      "modèle 2022",
      "RR de 2"
    ],
    "resume": "Live animé par Mélanie et Adrien. Mélanie ouvre sur les mauvaises journées de trading : une journée rouge n'est pas qu'une perte financière, et elle donne cinq habitudes (prendre du recul, vider son esprit par écrit, parler à quelqu'un qui comprend, marcher, couper les écrans). Adrien ajoute qu'une passion à côté du trading, où l'on peut s'exprimer et se challenger, aide aussi les résultats. Adrien partage ensuite son écran et montre sa routine d'analyse : niveaux clés en higher time frame, dealing range du mouvement actuel, premium et discount, quadrants, code couleur par unité de temps, imaginer la prochaine bougie H1 ou H4 avec son AMD, puis chercher en M5 et M1 un displacement et un market structure shift avant de décider. Mélanie présente la macro breaker : prise de liquidité, breaker en macro, RR de 2, appuyés sur un contexte HTF. Le live se termine sur le modèle 2022.",
    "points": [
      "[01:18] Mélanie explique qu'une journée rouge, ce n'est pas seulement une perte financière : c'est aussi de la frustration, de la colère, de la culpabilité, une confiance perdue. On continue à trader mentalement quand le marché est fermé, et le problème est aussi l'état émotionnel dans lequel on risque de revenir le lendemain. Elle résume cinq habitudes [14:40] : prendre du recul, vider son esprit, parler à quelqu'un, marcher, couper les écrans.",
      "[03:44] Mélanie : prendre du recul, c'est distinguer un mauvais résultat d'une mauvaise décision et se demander si la perte comptera encore dans une semaine ou dans un an. Vider son esprit [03:54] : écrire dix minutes dans un carnet, sans filtre et sans jugement. Elle oppose le journal de trading, qui sert à analyser les performances, au journal émotionnel, qui sert à mieux se comprendre [06:23], et dit que cet exercice d'écriture vient de Brice.",
      "[08:04] Mélanie : parler à quelqu'un qui comprend l'impact émotionnel du trading, pas à quelqu'un qui donne des conseils rationnels ; une conversation de 15 minutes peut suffire. Marcher 20 à 30 minutes sans regarder le marché ni le PNL [10:28]. Couper les écrans, s'accorder quelques heures sans graphique ni contenu de trading [12:06]. Elle dit que la vraie discipline, c'est aussi savoir quand s'arrêter [14:22], et qu'une émotion qui dure plus de 10-15 minutes est une émotion qu'on alimente [13:34].",
      "[18:26] Adrien dit que, comme on prend des risques et qu'on veut toujours plus, faire plus dans sa vie perso permet de préserver son risque ; si l'on a une passion où l'on peut s'exprimer et se challenger, il faut la pratiquer, car elle fait aussi décoller les résultats [19:43]. Mélanie décrit la difficulté de quitter les graphiques sans que la tête les quitte : on a bien fait de partir, mais on alimente ses émotions en ressassant [22:13]. Adrien dit que le groupe Telegram sert de safe place, ou qu'il faut au moins un ou deux contacts à qui parler [24:31].",
      "[25:41] Adrien explique sa routine : un weekly tous les jours, un code couleur par unité de temps (un niveau tracé est visible dans les unités inférieures), et savoir en permanence où est le prix, ce qu'il y a au-dessus et en dessous [27:00]. Sans ce contexte, on ne peut pas savoir si la séquence ou la prise de liquidité a démarré [27:20]. Dans ce live, on dit qu'ICT écrit des niveaux de prix sur un calepin [27:47].",
      "[29:00] Adrien regarde en weekly où la semaine a ouvert, ce qu'il y a au-dessus et en dessous, comment les bougies se comportent l'une par rapport à l'autre et qui est le plus fort dans la semaine actuelle. Il dit que ce qui intéresse, c'est le graphique et la structure [29:38] ; dans ce live, les actualités sont décrites comme du carburant ou de l'accélération [30:00]. Plus tard, Adrien dit que les annonces alimentent par la suite son analyse [58:16].",
      "[33:00] Adrien cherche pourquoi le prix pourrait aller d'un niveau à l'autre, même avec une direction en tête, et s'imagine en médecin qui écoute le coeur du marché avant de descendre en unité de temps pour « faire de la chirurgie ». Il visualise ou dessine la bougie en cours : où elle a ouvert, où elle essaie d'aller [33:40].",
      "[35:20] Dealing range : Adrien prend le dernier swing high et le dernier swing low en daily du mouvement actuel, cohérent avec ce qu'il trade (intra week, intra day, scalping). Si la semaine est à l'intérieur de la semaine précédente, il prend previous week high et previous week low [36:41]. Il situe l'équilibre, le premium, le discount, puis les quadrants et les PD arrays à l'intérieur, qui tombent entre les niveaux clés HTF [37:21].",
      "[40:01] Adrien : tout ce qui est tracé en higher time frame sert à décider plus tard : entrer, valider ou invalider une structure, sortir, se payer. Il imagine la bougie en cours et la suivante avec leur AMD [41:20]. Quand un niveau clé HTF tombe sur la zone visée, il parle de confluence et de setup à haute probabilité, même sans le bon timing [42:20]. Il rapporte qu'ICT dit de prendre le premier fair value gap [45:00].",
      "[48:01] Adrien : une bougie H1 se compose de quatre bougies M15, une H4 de quatre H1 ; il imagine ces bougies, puis cherche à l'intérieur en M5 ou M15, un déséquilibre H4 ne retraçant qu'après la clôture. Il montre comment sauvegarder ses tracés par couleur, avec la visibilité « intervalle actuel et inférieur » [49:40], et une couleur par unité de temps [51:22].",
      "[53:40] Adrien cherche du prix qui displace et fait un market structure shift, en regardant aussi la macro, la session ou le silver bullet [54:00]. Tant que le marché n'a pas donné l'information (clôture à l'extérieur, displacement, PD arrays respectés ou violés), il ne fait rien [56:40] ; il rappelle que l'important est d'avoir respecté son processus : une entrée sans confirmation peut donner un meilleur RR, mais attendre la confirmation est présenté comme préférable [55:44]. Il regarde aussi le statut du marché : distribution, retracement, accumulation, retournement [58:20]. Adrien (vers 60:00) : une fois la décision prise, on ne maîtrise pas son déroulement, seulement le moment de se payer, sur un objectif higher time frame ; il dit que si le prix ne traverse pas fort et n'ouvre pas de fair value gap, on devrait commencer à prendre des partiels et protéger le trade [59:55]. Dans ce live, on précise qu'une information est valable dans l'unité de temps où on l'observe, pas pour toute la journée [100:41].",
      "[65:20] Mélanie présente la macro breaker : un fair value gap en H1 (ou M15, H4 ; au-dessus de H4 peu utilisé), des equal highs, de la trendline liquidity. En règle générale, la prise de liquidité se fait un peu avant ou au début de la macro, puis activation du breaker, entrée et TP en macro [67:00], la macro durant 20 minutes. La structure H1 donne l'idée de trade, le M15 la liquidité, puis elle descend en M1 [70:00]. Elle précise qu'Adrien utilise des mouvements plus longs, elle une réaction rapide avec un RR fixe de 2 ou 3 [65:00].",
      "[71:00] Mélanie : entrée agressive en turtle soup sur equal highs, à condition de couvrir le PD array HTF, mais en prop firm, on préfère attendre une confirmation, comme une nouvelle séquence ou un IFVG [71:21]. Si on rate l'IFVG et le turtle soup, le breaker permet la continuation, avec un stop qui couvre le swing du breaker et un R2 [73:00]. Elle insiste sur la liquidité opposée comme target [76:02], sur l'erreur de timing d'une entrée précipitée dans une phase de time distortion, où le marché attend peut-être l'open pour absorber les news [77:34], et sur le RR de 2 qui évite de finir à BE faute de sortir au bon moment [98:40].",
      "[82:41] Adrien dit que le plus important est de savoir pourquoi on a pris sa décision et d'y être aligné, plus que l'entrée elle-même. Il rapporte le conseil de Mélanie sur les partiels : prendre le même trade en deux lots, se payer l'un, payer son stop loss, laisser courir l'autre [83:30]. Il juge un R2 plus efficace que chercher un gros mouvement, parce qu'on peut le répéter plus souvent [85:50].",
      "[101:21] Dans ce live, breaker et modèle 2022 sont décrits comme des cousins : qui sait lire l'un peut souvent lire l'autre [101:34]. Le modèle 2022 est décrit ainsi [105:00] : une jambe de prix prend la liquidité, la casser marque un market structure shift, un displacement ouvre un fair value gap, on reprend dedans, et le stop doit couvrir cette jambe de prix [108:17]. On préfère les modèles dans le discount ; un modèle dans le premium n'est pas le meilleur [108:00]."
    ]
  },
  {
    "id": "37397",
    "auteur": "adrien",
    "titre": "Quand ne pas trader, lire un stop loss comme une information, et choisir son entrée",
    "type": "video",
    "sujet": "Replay",
    "date": "2026-11-12",
    "duree": "84 min",
    "lien": "https://t.me/c/1930901866/12/37397",
    "mots": [
      "ne pas trader (marché au ralenti)",
      "session précédente",
      "horaires clés",
      "niveaux clés",
      "dealing range",
      "inside candle",
      "décorrélation DXY et indices",
      "stop loss (SL)",
      "macro",
      "AMD",
      "order block (OB)",
      "breaker",
      "PD array",
      "prise de liquidité",
      "displacement"
    ],
    "resume": "Adrien commente en direct le marché et répond à des questions de membres. Il explique comment il décide de ne pas trader : session précédente déjà distribuée, marché au ralenti avant une annonce, position au milieu de nulle part. Il décrit ce qu'il fait les jours sans annonce : attendre ses horaires clés et ses niveaux clés, une structure en M5 ou M15, puis appliquer l'AMD à la bougie suivante. Il revient sur le biais (inside candle, déséquilibre daily inversé, décorrélation entre le DXY et les indices, dealing range de la bougie H4). Il prend ensuite un stop loss en direct et s'en sert pour montrer qu'un stop loss donne d'abord une information, avant de donner une leçon. La fin traite de l'entrée, moins importante que la raison d'entrer, des PD arrays qu'on laisse se faire violer, et de la patience quand la séquence ne démarre pas.",
    "points": [
      "[01:18] Adrien explique qu'il entre en petites quantités pour pouvoir faire des clôtures partielles, parce qu'un trade ne délivre pas toujours dans la séquence prévue (il peut délivrer à la macro suivante ou trois macros plus tard).",
      "[02:30] Une journée où il n'a pas envie de trader : en arrivant sur le graphique, il voit que la session précédente a déjà distribué. Il regarde d'abord ce que fait la session précédente [06:57] : si elle ne casse ni un côté ni l'autre de son dealing range, il attend les annonces.",
      "[04:32] Tant que le marché ne lui montre pas sa main, il ne trade pas ; une fois la liquidité laissée après l'annonce, il entre à l'intérieur du mouvement. Avant une grosse annonce avec un marché au ralenti, il attend simplement qu'elle passe.",
      "[05:50] Il lit l'état du marché : en retracement, il réduit son risque ; en phase d'accumulation en vue de la manipulation, il ne bouge pas. Il juge les configurations les plus dures [06:42] celles où la liquidité est créée puis prise sans que le mouvement aille au bout de l'objectif.",
      "[07:27] Les jours sans annonce : à force de backtester ses journées, il a vu de grosses journées sans annonce économique. Il attend ses horaires clés et niveaux clés (il cite un haut ou un bas de session, un first FVG M15, un new day ou new week opening gap, un déséquilibre daily), puis une structure M5 ou M15 avec un draw on liquidity opposé, puis la macro, et applique l'AMD pour savoir ce que fera la bougie 1h suivante.",
      "[19:21] Inside candle : on n'a pris ni le haut ni le bas de la bougie précédente (par exemple le previous day high et le previous day low en daily), donc on peut être attiré aussi bien d'un côté que de l'autre.",
      "[20:12] Un déséquilibre daily inversé dans le discount ne rend pas forcément haussier : son rôle est d'être inversé. Il met en garde contre le tunnel vision : une liquidité interne peut suffire avant d'aller chercher la liquidité externe.",
      "[22:21] Si le DXY est haussier, les indices sont censés être baissiers ; quand les deux montent, c'est une décorrélation et le mouvement n'est pas fluide. Il suit aussi la clôture de la bougie mensuelle pour nourrir son biais.",
      "[29:21] Tant que le haut ni le bas de la bougie H4 précédente n'est pris, on est dans le dealing range de cette bougie ; viser l'objectif intermédiaire évite d'être gourmand. Il rappelle qu'on trade soit une bougie H1 soit une bougie H4, donc leurs clôtures comptent beaucoup [58:53].",
      "[37:15] Ne pas mettre tout son risque initial dès le premier trade laisse la possibilité de reprendre un second trade ou d'attendre la bougie suivante ; il précise que cela dépend des traders, certains supportant mal de prendre un stop loss.",
      "[43:40] Un stop loss doit donner une information avant de donner une leçon : pourquoi cette entrée, pourquoi cette séquence n'était pas la bonne (dans son exemple : entrée en plein milieu d'une heure plutôt qu'à la macro qui ouvre le cycle, et dans le premium). Il note aussi que les meilleurs setups en macro commencent par une prise de liquidité dans la macro [46:06].",
      "[48:48] Après un stop loss, il attend une confirmation (cassure du déséquilibre créé pour prendre la liquidité, puis clôture de corps et market structure shift) ; entrer sans confirmation se tolère en premier trade, pas en second. Il peut accepter un displacement qui recrée un déséquilibre à réinverser, mais pas un enchaînement de deux ou trois displacements [49:56].",
      "[66:31] L'entrée n'est pas le plus important : ce qui compte, c'est pourquoi on entre (par exemple, le retour en discount dans le dernier dealing range). Il laisse un ou deux PD arrays pouvant être violés (breaker, order block, inversion) : l'invalidation se place sous leur clôture, pas sous les lots [69:30]. Sur le sujet [74:30] : il dit avoir arrêté d'entrer sur les rejection blocks, parce qu'il y a souvent juste une réaction sans respect derrière, et être maintenant plus sur le breaker.",
      "[62:33] Il faut programmer son cerveau pour qu'il soit sincère avec soi : parler à voix haute, y compris en live, aide à entendre ses émotions. Il se donne un réflexe : ce qu'il voit en M1, il le vérifie en M5 et en M15 avant d'agir, sur deux ou trois unités de temps.",
      "[77:44] La phase d'attente est la plus longue : on voit ce qui se passe mais cela ne se passe pas tout de suite. Il dit que le live a montré un marché slow qu'il ne faut pas trader [79:41], et envisage de regarder une vraie séquence ou la corrélation entre le DXY, le Nasdaq et le SP500 la prochaine fois [83:15]."
    ]
  },
  {
    "id": "38773",
    "auteur": "melanie",
    "titre": "Live Londres : lecture du biais de daily à M15, phases du marché et placement du stop",
    "type": "video",
    "sujet": "Replay",
    "date": "2026-11-19",
    "duree": "72 min",
    "lien": "https://t.me/c/1930901866/12/38773",
    "mots": [
      "biais (bias)",
      "BPR",
      "FVG",
      "IFVG",
      "market shift",
      "new day opening gap (NDOG)",
      "new week opening gap (NWOG)",
      "midnight opening range (OPR)",
      "breaker",
      "HTF breaker",
      "high resistance liquidity run",
      "expansion",
      "consolidation",
      "retracement",
      "placement du stop (SL)"
    ],
    "resume": "Live de trading en session de Londres, animé par Mélanie (on l'appelle Mel), avec d'autres voix qui échangent pendant le live. Mélanie lit le biais de haut en bas : daily (ouverture en premium, BPR et FVG, pas de market shift tant qu'un ancien niveau n'est pas récupéré), puis H4 et H1 (points de cassage, IFVG, anciens new day et new week opening gap), avec le H1 comme boussole et le M15 pour affiner. Dans ce live il est question du modèle HTF breaker puis exécution en low time frame, des phases expansion, consolidation et retracement, de ce qui rend une FVG significative et du contexte de high resistance liquidity run. En fin de live, Mélanie explique comment évaluer un trade : placer le stop sur un vrai niveau d'invalidation et viser des objectifs de progression plutôt que de performance.",
    "points": [
      "[00:18] Lecture du daily : Mélanie dit que le prix reste sous le weekly open, à l'intérieur d'un BPR daily qui servira de support ou de résistance pour avoir de la direction sur le biais les jours suivants ; la journée ouvre en premium par rapport aux jours précédents, le previous daily high est pris, une FVG daily s'ajoute, mais il n'y a pas de market shift : le prix a clôturé sous un ancien bas, sans le récupérer.",
      "[02:28] Elle dit que tant que le prix reste sous ces FVG daily, le changement de tendance à plus long terme n'est pas là ; un retour au-dessus pourrait donner un vrai market shift. Elle attend donc plus de confluences avant de conclure.",
      "[03:01] En H4, elle note une superposition de gaps et un retour dans un ancien new week opening gap, avec beaucoup de new day et new week opening gap au-dessus ; elle rapporte que, dans le mentorat 2024 d'ICT, le prix est souvent attiré par une agglomération de ces gaps, et qu'on attend la clôture au-dessus de la zone avant d'aller les chercher.",
      "[04:18] Pour un changement de tendance en H4, elle attend une clôture au-dessus du dernier haut : une prise de liquidité avec une mèche sans clôture ne suffit pas ; un bullish order block H4 déjà validé par la bougie du gap lui paraît étrange, elle attend la clôture de la H4 en cours.",
      "[05:28] En H1 : premier signe avec un ancien haut récupéré et des bas qui ne sont plus pris, et une IFVG sur le point de cassage ; mais le vrai market structure shift demande une clôture au-dessus des hauts, donc la récupération de l'ensemble du mouvement, avec activation du bullish breaker. Tant que ce n'est pas le cas, elle parle d'une phase de retracement et non d'une tendance haussière de long terme.",
      "[11:34] Mélanie dit que le H1 est souvent sa boussole, alors qu'on présente souvent le M15 comme la boussole intraday ; elle utilise le M15 pour affiner le H1.",
      "[15:03] Il est dit que la superposition de deux zones daily, visible comme une zone plus foncée, est ce qu'ICT appelle un Shadow, et que le prix réagit bien quand il repasse en dessous ; le midnight opening range high et low sont utilisés comme repères.",
      "[22:50] Modèle HTF breaker puis exécution en low time frame (renvoi à la vidéo sur le macro breaker) : un bas, un haut, un plus bas, un plus haut, retour dans la zone, puis entrée depuis un breaker ou une IFVG.",
      "[23:33] Lecture des phases pour comprendre la suite : expansion, consolidation, retracement, expansion ; l'expansion qui suit une consolidation est-elle une manipulation de reversal ou une expansion pour une IFVG de continuation ? Après une impulsion suivie d'un retracement profond, il est dit qu'il est normal d'avoir de l'accumulation ou de la manipulation avant de repartir, par exemple à la baisse.",
      "[40:03] Une FVG trop petite n'a pas d'importance : il faut un mouvement impulsif, qui a plus d'impact s'il suit une prise de liquidité ou sort d'une consolidation avec une petite manipulation ; en tendance, de petits retracements qui prennent un peu de liquidité suffisent parfois à continuer.",
      "[47:35] Dans ce live, il est question d'un contexte de high resistance liquidity run depuis le début de la semaine : beaucoup d'allers-retours, puis un mouvement soudain, ce qui crée de l'incertitude et des doutes.",
      "[50:09] Il est dit qu'à contre-tendance saisonnière les mouvements sont beaucoup plus agressifs que lorsqu'on est vraiment en tendance, et que cela arrive souvent.",
      "[68:22] Il est dit que la vitesse est l'ennemie du trader et qu'il ne faut pas se laisser influencer par l'idée d'aller vite.",
      "[69:27] Pour évaluer un trade, Mélanie regarde s'il est soutenu par une zone HTF et par le M15 ; elle dit qu'un stop placé sur un bas juste au-dessus d'une FVG n'est pas un bon placement, surtout en high resistance liquidity run, où il vaut mieux être plus généreux ; on améliore son RR par l'entrée ou le TP, pas par le stop, qui doit être sur un vrai niveau d'invalidation (par exemple l'inversion de la FVG).",
      "[70:53] Mélanie dit qu'ils vivent des objectifs de progression plutôt que de performance : respecter son plan, ses setups, son money management et sa stratégie, puis découper et évaluer chaque trade (est-il dans le plan, la stratégie, le stop bien placé) pour générer de la data, que le trade finisse en TP ou non."
    ]
  },
  {
    "id": "39167",
    "auteur": "adrien",
    "titre": "Revue de la semaine : choisir ses breakers grâce aux niveaux clés higher time frame",
    "type": "video",
    "sujet": "Replay",
    "date": "2026-11-21",
    "duree": "72 min",
    "lien": "https://t.me/c/1930901866/12/39167",
    "mots": [
      "revue de la semaine",
      "niveaux clés higher time frame (HTF)",
      "biais",
      "inside candle",
      "weekly profile",
      "new week opening gap (NWOG)",
      "déséquilibre (FVG)",
      "liquidité interne et externe",
      "breaker (macro breaker)",
      "BPR",
      "premium et discount",
      "OTE",
      "corrélations",
      "fractalité"
    ],
    "resume": "Live de revue de la semaine animé par Adrien, sans sujet imposé, où les membres sont invités à proposer un thème et à participer. Il est d'abord expliqué pourquoi garder un oeil sur plusieurs classes d'actifs (indices, VIX, dollar, matières premières, Bitcoin) pour les corrélations. Une question d'un membre sur le choix du biais et du bon breaker sert de fil conducteur : la réponse passe par les niveaux clés weekly, daily et mensuels (inside candle, new week opening gap, déséquilibres, mèche daily et ses 50%), puis par la descente en H4, H1 et M5 à M2 pour voir comment un nouveau range d'observation se forme et ce qui y valide un modèle. Les weekly profiles sont présentés, et il est rappelé que le même raisonnement se refait à toutes les unités de temps. Le live se termine sur une méthode de travail (marquer, comparer, avant et après) et sur l'intérêt de participer aux lives.",
    "points": [
      "[03:01] Quand un marché ne suit plus ses corrélations, qu'il va trop lentement (accumulation) ou trop vite (retournement ou manipulation), cela donne des indices pour l'actif qu'on trade. Une watchlist un peu diversifiée aide à le voir [02:34].",
      "[04:26] Rappel d'un enseignement récent du Live Club : les tendances saisonnières donnent un indice mais ne remplacent pas la structure de marché, la dynamique du prix, le statut du marché et les corrélations respectées ou pas.",
      "[09:32] Un setup attendu qui ne se produit pas, comme une perte, doit devenir tout de suite une information.",
      "[13:30] Rapporté d'ICT, mentorat 2022 : si le modèle se forme dans un temps clé et délivre dans un autre temps pas forcément clé, il est valide. Avec l'expérience et les données, chacun construit un plan qui lui ressemble [13:56].",
      "[17:55] Pour le biais, la formule d'ICT dans ses mentorats est qu'il faut choisir un côté. Quand la bougie précédente est une inside candle (ni son haut ni son bas pris), c'est rare : en général on vient chercher le haut ou le bas de la précédente [18:14].",
      "[18:33] Le weekly est subordonné au mensuel (image : les enfants écoutent les parents). Ce que le prix touche dans la semaine n'est qu'un obstacle au prix du mensuel ou du weekly.",
      "[19:21] Si des obstacles au prix dans le premium sont respectés avant d'aller chercher la liquidité externe, on peut se dire que le prix ne veut pas y aller. Le lundi est difficile : c'est plus une journée d'observation, ou de petit scalping, que le moment de surfer la bougie weekly [20:31].",
      "[26:14] Weekly profiles : des semaines où l'on s'attend à un lundi qui fait le plus haut ou le plus bas de la semaine, un Tuesday high of the week, un Wednesday high of the week, etc. Avec cinq jours, le nombre de combinaisons reste limité [28:03].",
      "[32:41] Les déséquilibres qui cassent la structure sont appréciés dans ce live : les corps restent à l'intérieur, les mèches font les dommages pour repricer [33:20]. [36:33] Le prix alterne liquidité interne et liquidité externe, et oscille entre déséquilibre et liquidité [36:52].",
      "[37:03] Pour chercher un breaker ou un macro breaker, il faut des conditions de marché déjà valides et des niveaux clés higher time frame où l'on attend des réactions. Les modèles se forment toujours sur des niveaux clés, et ce qui est montré en H4 vaut en H1, M15, M5 et M1 [37:42].",
      "[41:11] Quand le marché laisse une liquidité non prise, il crée pour plus tard : il faut la noter dans sa tête, car plus tard on viendra la chercher.",
      "[44:58] Quand les buy side et sell side du range sont prises, un nouveau range d'observation se crée. On y descend de M5 à M4, M3 et M2 pour regarder comment la structure se fait, en cherchant un déséquilibre ou une structure dans le premium qui tienne [46:16], puis un BPR dans le premium après une prise de liquidité [47:49].",
      "[54:26] Réponse à la question du début : tant qu'on n'a pas de niveau clé higher time frame où regarder les réactions, repérer des breakers partout reste difficile. Affichage décrit : en H4, ouverture de la semaine et niveaux daily, weekly, mensuels ; à partir de H1, new day opening gap, session asiatique, séparation des jours [54:45].",
      "[60:34] Méthode proposée : des markups en higher time frame, puis en middle time frame, puis le temps en lower time frame, avec un avant et un après (galerie photo, Notion). Comparer à un indice corrélé (force relative, divergences) est un complément du signal de structure, pas un signal [61:41].",
      "[64:07] Ce qui marche pour l'un ne marche pas forcément pour l'autre : chacun teste ce qui marche pour lui, par exemple l'unité de temps (certains qui n'y arrivent pas en M1 passent en M5 ou M15)."
    ]
  }
]

export const SUJETS_CONTENUS: readonly SujetContenus[] = [
  {
    "nom": "Order block",
    "mots": [
      "order block",
      "OB",
      "bloc de contrat",
      "bloc d'ordre",
      "orderblock",
      "bullish order block",
      "bearish order block"
    ],
    "sources": [
      "45",
      "52-4",
      "42375",
      "22811",
      "30387",
      "33432"
    ],
    "academie": [
      {
        "titre": "14 - OrderBloc Original",
        "module": "Macros : Les Archives Privées",
        "lien": "https://aoknowledge.com/academie/macros-les-archives-privees/14-orderbloc-original"
      },
      {
        "titre": "15 - Orderbloc Theory",
        "module": "Macros : Les Archives Privées",
        "lien": "https://aoknowledge.com/academie/macros-les-archives-privees/15-orderbloc-theory"
      }
    ]
  },
  {
    "nom": "Mitigation block et autres blocs",
    "mots": [
      "mitigation block",
      "propulsion block",
      "bloc de propulsion",
      "reclaimed order block",
      "vacuum block",
      "mean threshold",
      "bloc de suspension"
    ],
    "sources": [
      "45",
      "47-3",
      "40162",
      "24928"
    ],
    "academie": [
      {
        "titre": "Episode 20.3 - ICT Mitigation Block",
        "module": "Smart Money Technique",
        "lien": "https://aoknowledge.com/academie/la-formation-complete/episode-20-3-ict-mitigation-block"
      }
    ]
  },
  {
    "nom": "Bloc de rejet",
    "mots": [
      "bloc de rejet",
      "rejection block",
      "block de rejet"
    ],
    "sources": [
      "45",
      "25273",
      "33432",
      "47-3",
      "22652",
      "30611"
    ]
  },
  {
    "nom": "Fair value gap",
    "mots": [
      "fair value gap",
      "FVG",
      "déséquilibre",
      "imbalance",
      "liquidity void",
      "volume imbalance",
      "écart de valeur"
    ],
    "sources": [
      "52-3",
      "47-5",
      "42375",
      "22811",
      "41069",
      "39804"
    ],
    "academie": [
      {
        "titre": "Episode 27.2 - Fair Value Gap",
        "module": "Smart Money Technique",
        "lien": "https://aoknowledge.com/academie/la-formation-complete/episode-27-2-fair-value-gap"
      }
    ]
  },
  {
    "nom": "IFVG",
    "mots": [
      "IFVG",
      "inverse fair value gap",
      "FVG inversée",
      "inversion de FVG",
      "reclaimed FVG"
    ],
    "sources": [
      "24928",
      "24689",
      "31204",
      "47-1",
      "47-2",
      "46",
      "21953",
      "19254"
    ],
    "academie": [
      {
        "titre": "Episode 27.2 - Fair Value Gap",
        "module": "Smart Money Technique",
        "lien": "https://aoknowledge.com/academie/la-formation-complete/episode-27-2-fair-value-gap"
      }
    ]
  },
  {
    "nom": "Breaker",
    "mots": [
      "breaker",
      "breaker block",
      "bullish breaker",
      "bearish breaker",
      "BRK",
      "reclaimed breaker",
      "breaker inversé",
      "unicorn"
    ],
    "sources": [
      "49",
      "24689",
      "24691",
      "45",
      "29620",
      "26345",
      "39167",
      "30611"
    ],
    "academie": [
      {
        "titre": "Episode 20.2 - ICT Breaker Block",
        "module": "Smart Money Technique",
        "lien": "https://aoknowledge.com/academie/la-formation-complete/episode-20-2-ict-breaker-block"
      },
      {
        "titre": "18 - Macro + breaker tout savoir",
        "module": "Macros : Les Archives Privées",
        "lien": "https://aoknowledge.com/academie/macros-les-archives-privees/18-macro-breaker-tout-savoir"
      }
    ]
  },
  {
    "nom": "Macro",
    "mots": [
      "macro",
      "macros horaires",
      "macros haute probabilité",
      "macro de manipulation",
      "macro d'expansion",
      "settlement macro"
    ],
    "sources": [
      "24689",
      "49",
      "24691",
      "29620",
      "31204",
      "47-4",
      "22269"
    ],
    "academie": [
      {
        "titre": "1 - Qu'est-ce qu'une macro ?",
        "module": "Macros : Les Archives Privées",
        "lien": "https://aoknowledge.com/academie/macros-les-archives-privees/1-qu-est-ce-qu-une-macro"
      },
      {
        "titre": "Macro Breaker - Niveau 1 : la macro",
        "module": "Plan de Trading en 21 jours",
        "lien": "https://aoknowledge.com/academie/plan-de-trading-21-jours/macro-breaker-niveau-1-la-macro"
      }
    ]
  },
  {
    "nom": "Macro breaker",
    "mots": [
      "macro breaker",
      "stratégie macro breaker",
      "breaker HTF pour exécution LTF",
      "macro et breaker",
      "MELMOM macro breaker"
    ],
    "sources": [
      "24689",
      "24928",
      "25273",
      "25817",
      "31816",
      "29620",
      "36816",
      "19254",
      "28844",
      "30572",
      "30611"
    ],
    "academie": [
      {
        "titre": "Macro Breaker : introduction",
        "module": "Plan de Trading en 21 jours",
        "lien": "https://aoknowledge.com/academie/plan-de-trading-21-jours/macro-breaker-introduction"
      },
      {
        "titre": "Macro Breaker - Niveau 0 : la règle mère",
        "module": "Plan de Trading en 21 jours",
        "lien": "https://aoknowledge.com/academie/plan-de-trading-21-jours/macro-breaker-niveau-0-la-regle-mere"
      },
      {
        "titre": "18 - Macro + breaker tout savoir",
        "module": "Macros : Les Archives Privées",
        "lien": "https://aoknowledge.com/academie/macros-les-archives-privees/18-macro-breaker-tout-savoir"
      }
    ]
  },
  {
    "nom": "Silver bullet",
    "mots": [
      "silver bullet",
      "SB",
      "macro silver bullet",
      "fenêtre silver bullet",
      "premier FVG après l'open"
    ],
    "sources": [
      "49",
      "24689",
      "47-5",
      "24928"
    ],
    "academie": [
      {
        "titre": "10 - Silver Bullet",
        "module": "Macros : Les Archives Privées",
        "lien": "https://aoknowledge.com/academie/macros-les-archives-privees/10-silver-bullet"
      },
      {
        "titre": "Support 3 - Silver Bullets",
        "module": "Plan de Trading en 21 jours",
        "lien": "https://aoknowledge.com/academie/plan-de-trading-21-jours/support-3-silver-bullets"
      }
    ]
  },
  {
    "nom": "Turtle soup",
    "mots": [
      "turtle soup",
      "turtle soup long",
      "turtle soup short",
      "TS",
      "stop run",
      "prise de liquidité puis réintégration"
    ],
    "sources": [
      "25273",
      "25274",
      "24929",
      "33432",
      "45",
      "26716",
      "22652"
    ],
    "note": "Les fiches 25273 (vidéo) et 25274 (PDF) ne décrivent pas le turtle soup de la même façon : la vidéo place les meilleurs turtle soup haussiers entre les niveaux 1, 0,75 et 0,5 et les baissiers entre 0, 0,25 et 0,5, et met le SL au-dessus de la zone si elle est très grande, sinon 20 à 25 points au-dessus de la zone HTF (sans ajouter ces points si la zone est déjà grande) ; le PDF (page 7) dit d'attendre pour une grande PD Array un rejet aux niveaux 0,5 et 0,75 en baissier ou 0,25 en haussier, avec le SL au-dessus du plus haut (baissier) ou sous le plus bas (haussier). Le bot donne les deux sources sans trancher."
  },
  {
    "nom": "Liquidité",
    "mots": [
      "liquidité",
      "liquidity",
      "buy side liquidity",
      "sell side liquidity",
      "BSL",
      "SSL",
      "pool de liquidité",
      "liquidité interne et externe"
    ],
    "sources": [
      "28938",
      "25572",
      "24245",
      "41069",
      "52-3",
      "30365",
      "19785"
    ],
    "academie": [
      {
        "titre": "Episode 8 - Liquidité et Market Shift, Horaire clés",
        "module": "Smart Money Technique",
        "lien": "https://aoknowledge.com/academie/la-formation-complete/episode-8-liquidite-et-market-shift-horaire-cles"
      },
      {
        "titre": "6.0 - Side of liquidity",
        "module": "Plan de Trading en 21 jours",
        "lien": "https://aoknowledge.com/academie/plan-de-trading-21-jours/6-0-side-of-liquidity"
      }
    ]
  },
  {
    "nom": "Equal highs, equal lows et trendline liquidity",
    "mots": [
      "equal highs",
      "equal lows",
      "EQH",
      "EQL",
      "trendline liquidity",
      "hauts et bas équivalents",
      "clean highs"
    ],
    "sources": [
      "25273",
      "24928",
      "25817",
      "41069",
      "30365",
      "47-1",
      "30572"
    ]
  },
  {
    "nom": "HRLR et LRLR",
    "mots": [
      "HRLR",
      "LRLR",
      "high resistance liquidity run",
      "low resistance liquidity run",
      "high resistance",
      "low resistance",
      "chemin de moindre résistance"
    ],
    "sources": [
      "28938",
      "46",
      "47-3",
      "47-5",
      "44",
      "30387"
    ]
  },
  {
    "nom": "Chasse aux stops et faux breakout",
    "mots": [
      "chasse aux stops",
      "stop hunt",
      "faux breakout",
      "fausse cassure",
      "faux mouvement",
      "buy stops",
      "sell stops"
    ],
    "sources": [
      "41069",
      "52-6",
      "52-2",
      "39804",
      "24245",
      "31809"
    ],
    "academie": [
      {
        "titre": "La chasse aux stops",
        "module": "L'Appât du Grand Public",
        "lien": "https://aoknowledge.com/academie/l-appat-du-grand-public/la-chasse-aux-stops"
      },
      {
        "titre": "WN - Episode 12 - MS vs Chasse aux stops",
        "module": "Smart Money Technique",
        "lien": "https://aoknowledge.com/academie/la-formation-complete/wn-episode-12-ms-vs-chasse-aux-stops"
      }
    ]
  },
  {
    "nom": "Premium et discount",
    "mots": [
      "premium et discount",
      "premium",
      "discount",
      "PD array",
      "zone premium",
      "zone discount",
      "equilibrium",
      "niveau d'équilibre"
    ],
    "sources": [
      "26716",
      "52-3",
      "42375",
      "39804",
      "47-6",
      "30365",
      "33736"
    ],
    "academie": [
      {
        "titre": "Episode 14 - Grille de Premium & Discount",
        "module": "Smart Money Technique",
        "lien": "https://aoknowledge.com/academie/la-formation-complete/episode-14-grille-de-premium-discount"
      }
    ]
  },
  {
    "nom": "OTE",
    "mots": [
      "OTE",
      "optimal trade entry",
      "zone OTE",
      "0",
      "705",
      "70",
      "5",
      "Fibonacci",
      "fibo"
    ],
    "sources": [
      "26716",
      "52-3",
      "52-4",
      "30365",
      "40"
    ],
    "academie": [
      {
        "titre": "Episode 22.1 - Optimal Trade Entry",
        "module": "Smart Money Technique",
        "lien": "https://aoknowledge.com/academie/la-formation-complete/episode-22-1-optimal-trade-entry"
      }
    ],
    "note": "Les fiches 26716 et 52-3 ne délimitent pas l'OTE de la même façon : la vidéo 26716 (et la fiche 52-4) parle d'une zone entre 0,62 et 0,79 avec un intérêt particulier pour 0,705, alors que le PDF de la formation de Brice (fiche 52-3, page 281) dit qu'entre 62 et 70 % se trouve la zone optimale d'attaque ; le bot donne les sources sans trancher."
  },
  {
    "nom": "Quadrants et niveaux de cadran",
    "mots": [
      "quadrants",
      "niveaux de quadrant",
      "niveaux de cadran",
      "cadran supérieur",
      "0",
      "25 0",
      "5 0",
      "75",
      "quadrant levels",
      "dealing range"
    ],
    "sources": [
      "25273",
      "42375",
      "46",
      "41",
      "47-6",
      "40",
      "30828",
      "31809"
    ],
    "academie": [
      {
        "titre": "Quadrant de la mèche supérieure - 23/09/2025",
        "module": "Chroniques de l'Accélérateur",
        "lien": "https://aoknowledge.com/academie/chroniques-de-l-accelerateur/quadrant-de-la-meche-superieure-23-09-2025"
      }
    ]
  },
  {
    "nom": "Market structure shift",
    "mots": [
      "market structure shift",
      "MSS",
      "market shift",
      "break of structure",
      "BOS",
      "changement de structure",
      "CISD"
    ],
    "sources": [
      "52-4",
      "52-3",
      "39804",
      "31816",
      "36802",
      "19785",
      "21953"
    ],
    "academie": [
      {
        "titre": "Episode 28 - Le market shift",
        "module": "Smart Money Technique",
        "lien": "https://aoknowledge.com/academie/la-formation-complete/episode-28-le-market-shift"
      }
    ]
  },
  {
    "nom": "Timeframes et top down",
    "mots": [
      "top down",
      "top-down",
      "analyse top-down",
      "timeframes",
      "unités de temps",
      "alignement des timeframes",
      "HTF",
      "LTF",
      "multi-écrans"
    ],
    "sources": [
      "36802",
      "42375",
      "33432",
      "52-3",
      "42",
      "25572",
      "19785",
      "18457",
      "19254",
      "22269"
    ]
  },
  {
    "nom": "Biais directionnel",
    "mots": [
      "biais",
      "bias",
      "daily bias",
      "biais daily",
      "biais directionnel"
    ],
    "sources": [
      "42375",
      "36802",
      "52-4",
      "42",
      "52-3",
      "38773",
      "30311",
      "30828",
      "31809"
    ],
    "academie": [
      {
        "titre": "Episode 22.2 - OTE + Biais + Spread",
        "module": "Smart Money Technique",
        "lien": "https://aoknowledge.com/academie/la-formation-complete/episode-22-2-ote-biais-spread"
      },
      {
        "titre": "Biais : l'art de ne pas se perdre",
        "module": "Sérénité Financière",
        "lien": "https://aoknowledge.com/academie/serenite-financiere/biais-l-art-de-ne-pas-se-perdre"
      }
    ]
  },
  {
    "nom": "Les quatre conditions de marché",
    "mots": [
      "expansion",
      "retracement",
      "reversal",
      "consolidation",
      "quatre conditions de marché",
      "contexte de marché",
      "holding pattern"
    ],
    "sources": [
      "22811",
      "30387",
      "25572",
      "52-3",
      "24245"
    ],
    "academie": [
      {
        "titre": "2.0 Statuts du marché",
        "module": "Plan de Trading en 21 jours",
        "lien": "https://aoknowledge.com/academie/plan-de-trading-21-jours/2-0-statuts-du-marche"
      }
    ]
  },
  {
    "nom": "Sessions et killzones",
    "mots": [
      "killzone",
      "kill zone",
      "sessions",
      "horaires clés",
      "session de Londres",
      "session de New York",
      "session asiatique",
      "heures clés"
    ],
    "sources": [
      "52-2",
      "43",
      "52-4",
      "52-6",
      "42",
      "30365"
    ],
    "note": "Les fiches ne donnent pas toutes les mêmes heures (fuseau de New York) : la fiche 52-2 (page 193) donne pour les indices Londres 2h à 5h, New York matin 9h30 à 11h, New York soir 13h30 à 15h30, Asiatique 20h à 0h, et pour le forex New York 7h à 10h ; la fiche 52-4 donne New York matin 8h30 à 12h et soir 13h à 16h30 ; la fiche 43 donne la killzone de Londres de 1h à 5h et celle de New York de 7h à 10h ; la fiche 42 situe l'essentiel du volume quotidien entre 3h et 10h. Le bot donne les sources sans trancher."
  },
  {
    "nom": "Judas swing",
    "mots": [
      "judas swing",
      "judas",
      "market protraction",
      "faux mouvement d'ouverture",
      "manipulation de session"
    ],
    "sources": [
      "24245",
      "30365",
      "52-2",
      "43",
      "47-1"
    ]
  },
  {
    "nom": "Power of three",
    "mots": [
      "power of three",
      "PO3",
      "AMD",
      "accumulation manipulation distribution"
    ],
    "sources": [
      "24928",
      "41069",
      "24245",
      "43",
      "33736",
      "19785"
    ]
  },
  {
    "nom": "Weekly profiles et jours de la semaine",
    "mots": [
      "weekly profile",
      "jours de la semaine",
      "classic Tuesday low",
      "TGIF",
      "reversal du jeudi",
      "seek and destroy",
      "jours clés"
    ],
    "sources": [
      "44",
      "43",
      "52-6",
      "42",
      "47-2",
      "39167",
      "30828",
      "31809"
    ],
    "academie": [
      {
        "titre": "Introduction aux Weekly Profiles",
        "module": "Sérénité Financière",
        "lien": "https://aoknowledge.com/academie/serenite-financiere/introduction-aux-weekly-profiles"
      }
    ]
  },
  {
    "nom": "SMT",
    "mots": [
      "SMT",
      "divergence SMT",
      "smart money tool",
      "corrélation entre actifs"
    ],
    "sources": [
      "36802",
      "40",
      "40162",
      "52-4",
      "39",
      "24928",
      "27415",
      "31809"
    ],
    "academie": [
      {
        "titre": "Episode 33 - la SMT Divergence",
        "module": "Smart Money Technique",
        "lien": "https://aoknowledge.com/academie/la-formation-complete/episode-33-la-smt-divergence"
      }
    ]
  },
  {
    "nom": "IPDA",
    "mots": [
      "IPDA",
      "interbank price delivery algorithm",
      "algorithme",
      "IPDA 20 40 60 jours",
      "true day"
    ],
    "sources": [
      "22811",
      "36802",
      "52-1",
      "44",
      "47-3",
      "42"
    ],
    "academie": [
      {
        "titre": "Episode 4 - L'IPDA et Théorie du Temps et du Prix",
        "module": "Smart Money Technique",
        "lien": "https://aoknowledge.com/academie/la-formation-complete/episode-4-l-ipda-et-theorie-du-temps-et-du-prix"
      },
      {
        "titre": "Cours.12 - Algorithme IPDA",
        "module": "Les bases Smart Money",
        "lien": "https://aoknowledge.com/academie/les-bases-smart-money/cours-12-algorithme-ipda"
      }
    ]
  },
  {
    "nom": "NWOG et NDOG",
    "mots": [
      "NWOG",
      "NDOG",
      "new week opening gap",
      "new day opening gap",
      "event horizon",
      "opening gap"
    ],
    "sources": [
      "47-1",
      "46",
      "47-5",
      "47-3",
      "31816",
      "24276",
      "30311"
    ],
    "academie": [
      {
        "titre": "WN - Leçon 8 V2 - New X Opening Gap",
        "module": "Smart Money Technique",
        "lien": "https://aoknowledge.com/academie/la-formation-complete/wn-lecon-8-v2-new-x-opening-gap"
      }
    ]
  },
  {
    "nom": "Opening range et RTH gap",
    "mots": [
      "opening range",
      "OPR",
      "RTH gap",
      "opening range gap",
      "ouverture de New York",
      "9h30",
      "première FVG après l'open"
    ],
    "sources": [
      "47-2",
      "46",
      "41",
      "47-3",
      "47-5",
      "50",
      "24276",
      "22269"
    ],
    "academie": [
      {
        "titre": "RTH Gap - 20/01/2026",
        "module": "Chroniques de l'Accélérateur",
        "lien": "https://aoknowledge.com/academie/chroniques-de-l-accelerateur/rth-gap-20-01-2026"
      }
    ]
  },
  {
    "nom": "Midnight opening range",
    "mots": [
      "midnight opening range",
      "MOR",
      "ouverture de minuit",
      "midnight open",
      "London OPR",
      "FPFVG"
    ],
    "sources": [
      "50",
      "30365",
      "43",
      "40",
      "38773"
    ]
  },
  {
    "nom": "Analyse fondamentale et macroéconomie",
    "mots": [
      "analyse fondamentale",
      "macroéconomie",
      "annonces économiques",
      "calendrier économique",
      "taux d'intérêt",
      "inflation",
      "corrélations intermarchés",
      "NFP",
      "CPI"
    ],
    "sources": [
      "52-6",
      "36802",
      "41740",
      "42",
      "30311"
    ],
    "academie": [
      {
        "titre": "17.1 Support 1 - Géopolitique & Fondamentaux",
        "module": "Plan de Trading en 21 jours",
        "lien": "https://aoknowledge.com/academie/plan-de-trading-21-jours/17-1-support-1-geopolitique-fondamentaux"
      }
    ]
  },
  {
    "nom": "COT et saisonnalité",
    "mots": [
      "COT",
      "commitment of traders",
      "saisonnalité",
      "tendances saisonnières",
      "seasonality",
      "open interest"
    ],
    "sources": [
      "39",
      "42",
      "36802"
    ]
  },
  {
    "nom": "Gestion du risque",
    "mots": [
      "gestion du risque",
      "gérer son risque",
      "gérer le risque",
      "gérer risque",
      "money management",
      "gestion des risques",
      "risque par trade",
      "taille de position",
      "levier"
    ],
    "sources": [
      "52-5",
      "52-1",
      "52-7",
      "52-4",
      "43"
    ],
    "note": "Les fiches 52-5 et 52-7 ne fixent pas la même limite de risque par trade : la fiche 52-5 dit que le stop loss ne doit jamais dépasser 2 % du capital pour un trade unique (et que le cumul des pertes potentielles reste sous 3 %, réparti par exemple en parts égales), alors que la fiche 52-7 (le parieur) dit de ne jamais miser plus de 3 % sur un trade ; le bot donne les deux sources sans trancher."
  },
  {
    "nom": "Ratio risque gain et win rate",
    "mots": [
      "ratio risque gain",
      "RR",
      "risk reward",
      "win rate",
      "taux de réussite",
      "profit factor",
      "2R"
    ],
    "sources": [
      "33432",
      "52-5",
      "25817",
      "31816",
      "52-1",
      "36816"
    ]
  },
  {
    "nom": "Stop loss, breakeven et partiels",
    "mots": [
      "stop loss",
      "SL",
      "breakeven",
      "BE",
      "partiels",
      "clôture partielle",
      "stop suiveur",
      "trail stop",
      "placement du stop"
    ],
    "sources": [
      "52-5",
      "47-3",
      "47-2",
      "25273",
      "24689",
      "37397",
      "38773",
      "22652"
    ]
  },
  {
    "nom": "Psychologie et discipline",
    "mots": [
      "psychologie",
      "discipline",
      "émotions",
      "mindset",
      "FOMO",
      "tilt",
      "sur-trading",
      "patience"
    ],
    "sources": [
      "36",
      "37",
      "52-7",
      "47-3",
      "47-5",
      "52-1",
      "36816",
      "22652"
    ],
    "academie": [
      {
        "titre": "Episode 1.5 - la psychologie du tradeur",
        "module": "Smart Money Technique",
        "lien": "https://aoknowledge.com/academie/la-formation-complete/episode-1-5-la-psychologie-du-tradeur"
      }
    ]
  },
  {
    "nom": "Journal de trading",
    "mots": [
      "journal",
      "journal de trading",
      "carnet de trading",
      "journal de price action",
      "journaling",
      "journal de discipline"
    ],
    "sources": [
      "25572",
      "30387",
      "52-7",
      "52-2",
      "47-6",
      "47-3",
      "36816"
    ],
    "academie": [
      {
        "titre": "Introduction : Le Pouvoir du Journaling",
        "module": "Journaling : la clé de ta progression",
        "lien": "https://aoknowledge.com/academie/journaling/introduction-le-pouvoir-du-journaling"
      }
    ]
  },
  {
    "nom": "Backtest",
    "mots": [
      "backtest",
      "backtesting",
      "forward test",
      "tester sa stratégie",
      "échantillon de trades"
    ],
    "sources": [
      "42375",
      "52-2",
      "52-7",
      "33432"
    ],
    "academie": [
      {
        "titre": "Episode 5 - Comment travailler en backtest",
        "module": "Smart Money Technique",
        "lien": "https://aoknowledge.com/academie/la-formation-complete/episode-5-comment-travailler-en-backtest"
      }
    ]
  },
  {
    "nom": "Figures chartistes",
    "mots": [
      "figures chartistes",
      "chart patterns",
      "bull flag",
      "bear flag",
      "double top",
      "double bottom",
      "triangle",
      "canal",
      "doji",
      "trendline"
    ],
    "sources": [
      "52-8",
      "39804",
      "40"
    ],
    "academie": [
      {
        "titre": "Les figures chartistes (Retail )",
        "module": "L'Appât du Grand Public",
        "lien": "https://aoknowledge.com/academie/l-appat-du-grand-public/les-figures-chartistes-retail"
      }
    ]
  }
]
