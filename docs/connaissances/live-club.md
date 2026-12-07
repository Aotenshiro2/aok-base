---
sujet: live-club
titre: Le Live Club
resume: L'abonnement de lives éducatifs animés par Mélanie et Brice, avec le groupe Telegram, les replays, les modules de formation et le Carnet Premium tant que l'abonnement est actif. 99 € par mois, sans engagement. Pas encore membre : le même accès peut être offert pour une durée par un dépôt chez notre broker partenaire.
mots: live club, lives, abonnement, telegram, groupe, replays, académie, pause, arrêt, bot, prix, meltrade, melaniechart, horaires, heures, annonce, broker, dépôt, raisefx, lots, accès offert, live ouvert, présentation du live club, adrien, masterclass
verifie: 2026-12-07
sources: sites/Aoknowledgecom/v3/src/pages/LiveClubPage.tsx ; sites/Aoknowledgecom/v3/src/pages/LiveClubCGVPage.tsx ; apps/journal-d-etude/src/lib/liveclub/config.ts (URLS_ABONNEMENT, URL_PORTAIL_CARTE, URL_FORMATION_LIVECLUB) ; src/lib/politique-information.ts (LIENS_UTILES, RaiseFx) ; src/lib/liveclub/accueil-groupe.ts ; src/lib/liveclub/emails.ts (modeleAccesBroker, modeleRappelFinBroker, modeleFinBroker, modeleRelanceLots, modeleSuspensionLots) ; src/lib/liveclub/lots-pur.ts (DELAI_LOTS_JOURS, EXEMPLE_LOTS, TENUE_LOTS, departLots) ; src/lib/liveclub/prompt-membre.ts (consigneLots, outil pause_par_depot) ; src/lib/liveclub/pause-depot-pur.ts (texteOffrePauseDepot : la pause par dépôt des abonnés, une autre offre) ; réponse de l'équipe au fil support bdb0cde7 du 10/11/2026 (accès par dépôt RaiseFx) ; forfaits 3 et 6 mois : D:/6_Societe/Pilotage/Data-Performance/marketing/black-friday-2026/00-FAITS-20-11.md (faits validés du 20/11) ; forfait de 3 mois à 267 €, achats à 239 ou 249 € gardés, prix vu sur le site de Mélanie : décision de Brice du 07/12/2026, src/lib/cockpit-gestes-membre-pur.ts (PRIX_REFERENCE_PAR_DEFAUT) et src/lib/liveclub/forfaits-pur.ts ; changement de formule : src/lib/liveclub/changement-formule-pur.ts et D:/6_Societe/Pilotage/Data-Performance/prix/scripts/mel_forfait_arrete_mensuel.py (mensuel arrêté, jours reportés, même email) ; replay du live ouvert du 26/11 : sites/Masterclass/src/data/masterclasses.ts (liveOuvert) et src/data/tunnel-live.ts (TUNNEL_CHEMIN /live-ouvert), signalement de Brice du 27/11 (le bot renvoyait au sujet Replay)
---

## Ce que c'est

Le Live Club, c'est l'entraînement sur le marché réel, animé par Mélanie et Brice.
- Deux à trois lives éducatifs chaque semaine, sur le marché en temps réel ou autour d'un thème, avec un temps de questions à la fin.
- Les replays : chaque live est rangé dans le Telegram du Live Club, dans le sujet Replay, à revoir quand tu veux.
- Une exception : le live ouvert du jeudi 26/11, où Brice, Mélanie et Adrien ont présenté le Live Club (ce qu'il y a dedans, les offres, avec une analyse du marché en exemple). Il n'est pas dans le sujet Replay : il se revoit en entier (1 h 46) sur le site des masterclass, https://masterclass.aoknowledge.com/live-ouvert, sous le titre « Le marché en direct, comme dans le Live Club », avec un compte AOKnowledge gratuit (le même email que sur aoknowledge.com).
- Les modules de l'Académie inclus : https://aoknowledge.com/academie (connecte-toi avec l'email de ton abonnement).
- Le groupe Telegram du Live Club : l'entraide entre membres, les explications de charts, les projections hebdomadaires Nasdaq et S&P 500. Les messages épinglés du groupe expliquent comment il marche.
- Le Carnet du Trader et Pilotage en Premium, tant que l'abonnement est actif, et le Journal d'Études.

## Pour qui

Pour les traders qui ont déjà les bases et veulent les mettre à l'épreuve du marché du jour. Les lives supposent que les bases soient là.

## Prix et accès

- 99 € par mois, sans engagement, reconduit chaque mois jusqu'à l'arrêt.
- L'arrêt prend effet à la fin de la période payée : le groupe reste ouvert jusque-là, puis plus rien n'est prélevé.
- Une pause de 1 à 6 mois est possible : elle démarre à la fin de la période déjà payée et l'abonnement reprend tout seul ensuite.
- Une pause peut être interrompue, pour deux raisons : revenir plus tôt (le membre le fait lui-même avec le bot, bouton « Reprendre » : le bot annonce la date et le montant du prochain prélèvement, un clic confirme, et il retrouve le groupe) ou arrêter définitivement (le membre le fait lui-même avec le bot, bouton « Arrêter »).
- L'abonnement se gère avec le bot Telegram du Live Club : pause, arrêt, accès au groupe, situation de l'abonnement.
- Pas encore membre : un dépôt chez notre broker partenaire (RaiseFx aujourd'hui), fait par notre lien, ouvre le même Live Club que l'abonnement : groupe Telegram, lives, replays. C'est un accès offert pour une durée, jusqu'à une date, non renouvelable : pour rester ensuite, on s'abonne avec la même adresse email. Une condition : trader ses premiers lots chez le broker dans les 3 semaines qui suivent l'entrée au Live Club. Le montant du dépôt et la durée de l'accès : tu n'en parles pas de toi-même. Si on te les demande, c'est un dépôt de 1 000 € pour 6 mois d'accès, sauf promotion en cours, et l'équipe confirme le tout à l'ouverture de l'accès. Déjà abonné : la pause de l'abonnement par un dépôt est une autre offre, avec ses propres conditions, que donne le bot du Live Club.
- Edgyx, le journal de trading recommandé, est un abonnement à part, pas compris dans le Live Club.
- Les conditions : https://aoknowledge.com/live-club/conditions
- Le forfait de 3 mois : le Live Club se prend aussi en forfait de 3 mois payé d'un coup, à 267 € les 3 mois. C'est le seul forfait mis en avant. C'est une formule, pas une réduction ni un code promo, et il n'y a ni réduction en plus ni code promo. Tu n'en parles pas de toi-même : quand on te demande les forfaits, tu confirmes qu'il existe, à 267 € les 3 mois.
- Où il s'achète : sur le site de Mélanie, https://melaniechart.com. Tu ne donnes toi-même aucun lien de paiement pour le forfait : tu indiques le site de Mélanie.
- Un membre au mois qui veut passer au forfait de 3 mois n'a rien à acheter : l'agent du Live Club le fait lui-même (proposer_changement_formule). Le forfait à 267 € démarre à la fin du mois déjà payé, sans double paiement, et le membre confirme d'un bouton.
- Le renouvellement garde le prix de l'achat : un forfait de 3 mois acheté à 239 € pendant le Black Friday (du vendredi 27/11 au lundi 30/11) se renouvelle à 239 € ; un forfait acheté à 267 € se renouvelle à 267 €. Le membre reçoit un rappel 5 semaines avant l'échéance, avec le prix du renouvellement et le lien pour ne pas renouveler, puis un autre rappel 1 semaine avant.
- Un membre qui a payé son forfait de 3 mois à un autre prix, 239 € ou 249 € par exemple, même en dehors des dates d'une promotion : il n'y a rien à corriger. Il garde ce qu'il a acheté, renouvelé à son prix. Tu ne le lui reproches pas et tu ne le lui présentes pas comme une anomalie.
- Un membre qui dit avoir vu le forfait à un autre prix sur le site de Mélanie (249 € par exemple) : tu restes diplomate et tu ne contestes pas. Tu ne lui envoies aucun lien : tu lui dis de se reconnecter sur le site de Mélanie, https://melaniechart.com, pour retrouver ce lien. Ce n'est ni une promotion officielle ni un code promo, donc tu ne l'appliques pas toi-même.
- Le forfait de 6 mois n'est pas mis en avant : tu n'en parles pas de toi-même. Si on te le demande, tu ne donnes aucun prix ni aucun lien pour lui : tu proposes de transmettre la question à l'équipe (demander_un_humain).
- Un membre au mois qui achète quand même le forfait de 3 mois sur le site ne paie pas deux fois : son mensuel s'arrête tout seul à la fin du mois déjà payé, et les jours restants s'ajoutent à son forfait, à condition d'avoir pris le forfait avec le même email que son abonnement au mois, ou avec une autre adresse déjà reliée à son compte. S'il a payé avec une adresse que nous ne connaissons pas, il le dit à l'agent du Live Club, qui passe la main à l'équipe.
- Un membre au forfait de 3 mois peut demander à l'agent du Live Club de repasser au mois : le changement se fait à la fin de sa période déjà payée, sans remboursement ni double paiement, et il peut l'annuler avant cette date.

## Comment y aller

- S'abonner : https://aoknowledge.com/live-club ou https://melaniechart.com, le site de Mélanie (« meltrade » en haut de page) : deux portes pour la même offre
- Le bot qui gère l'abonnement : https://t.me/aok_liveclub_bot
- Changer sa carte bancaire : https://billing.stripe.com/p/login/bJecN48kK4Vc4vr70Sbsc00 (connexion avec l'email du paiement)

## Questions fréquentes

### melaniechart.com, MelTrade et le Live Club : c'est la même chose ?
Oui, c'est le même Live Club. melaniechart.com est le site de Mélanie, et « meltrade » est le nom affiché en haut de ce site. Que tu t'abonnes sur melaniechart.com ou sur aoknowledge.com/live-club, tu rejoins le même Live Club : les mêmes lives, le même groupe Telegram, le même abonnement.

### Les lives sont toujours aux mêmes heures ?
Non, les horaires ne sont pas fixes : le jour et l'heure changent d'une semaine à l'autre. Chaque live est annoncé à l'avance dans le Telegram du Live Club, dans le sujet Annonce, et son replay est rangé ensuite dans le sujet Replay.

### Les replays, je les trouve où ?
Dans le Telegram du Live Club, dans le sujet Replay. Seule exception : le live ouvert du jeudi 26/11 avec Brice, Mélanie et Adrien, qui est sur https://masterclass.aoknowledge.com/live-ouvert.

### Le replay du live du jeudi 26/11 avec Brice, Mélanie et Adrien est disponible ?
Oui, en entier (1 h 46) : https://masterclass.aoknowledge.com/live-ouvert. Tu te connectes avec ton compte AOKnowledge, le même email que sur aoknowledge.com. Il n'est pas dans le sujet Replay du groupe : c'était un live ouvert à tous, où Brice, Mélanie et Adrien présentaient le Live Club.

### Edgyx est compris dans l'abonnement ?
Non, c'est un abonnement à part. Le lien partenaire et le code LIVECLUB20 donnent 20 % de réduction sur Edgyx.

### Un dépôt chez votre broker partenaire donne-t-il accès au Live Club ?
Oui. Un dépôt chez notre broker partenaire (RaiseFx aujourd'hui), fait par notre lien, te donne exactement le même Live Club que l'abonnement : le groupe Telegram, les lives et les replays, rien de moins. Une seule condition, pour que le dépôt soit validé : trader tes premiers lots chez le broker dans les 3 semaines qui suivent ton entrée. Pas besoin de risquer ton compte : 2 lots sur le NAS, avec une position tenue 30 secondes, suffisent. Sans ces lots, ton accès au groupe se met en pause jusqu'à ce qu'ils soient faits. Après ton dépôt, l'équipe le vérifie chez le broker et ouvre ton accès : tu reçois l'email « Votre accès au Live Club est ouvert », puis le bot du Live Club te donne le lien du groupe. C'est un accès offert pour une durée, non renouvelable : on te prévient une semaine avant la fin, et pour rester, tu t'abonnes avec la même adresse email. Le montant du dépôt et la durée de l'accès, c'est l'équipe qui te les confirme. Déjà abonné ? Mettre ton abonnement en pause grâce à un dépôt est une autre offre, avec ses propres conditions : le bot du Live Club te les donne.

### Je peux faire relire mes backtests dans le Live Club ?
Oui, c'est l'endroit prévu pour ça : tu poses tes questions à Mélanie et Brice pendant le temps de questions des lives, et tu partages tes charts dans le groupe Telegram, où les membres échangent sur leur travail.
