// FICHIER GENERE par apps/journal-d-etude/scripts/generer-connaissances.mjs
// depuis apps/journal-d-etude/docs/connaissances/*.md. Ne pas modifier a la
// main : corriger le doc, puis relancer le script.
//
// Module PUR (aucun import) : la base de connaissances produits d'AOKnowledge,
// lue par les bots et par le site.

export type SujetConnaissance = "academie" | "carnet-du-trader" | "connexion" | "dix-pour-cent-club" | "espace-membre" | "journal-d-etudes" | "liens-utiles" | "live-club" | "masterclass" | "pilotage" | "ressources-gratuites"

export type DocConnaissance = {
  sujet: SujetConnaissance
  titre: string
  /** Une phrase : ce que c'est. */
  resume: string
  motsCles: readonly string[]
  /** Date de verification dans le code et les pages (AAAA-MM-JJ). */
  verifieLe: string
  /** Ce que c'est, Pour qui, Prix et acces, Comment y aller. */
  sections: readonly { titre: string; texte: string }[]
  questions: readonly { q: string; r: string }[]
  /** Le doc entier a plat, tel qu'il part aux bots. */
  texte: string
}

export const SUJETS_CONNAISSANCES: readonly SujetConnaissance[] = ["academie", "carnet-du-trader", "connexion", "dix-pour-cent-club", "espace-membre", "journal-d-etudes", "liens-utiles", "live-club", "masterclass", "pilotage", "ressources-gratuites"]

export const CONNAISSANCES: readonly DocConnaissance[] = [
  {
    "sujet": "academie",
    "titre": "L'académie",
    "resume": "Les cours vidéo et écrits d'AOKnowledge sur aoknowledge.com/academie, avec ta progression. Des cours gratuits avec un compte, une partie ouverte par le Live Club, d'autres à l'unité ou dans le pack d'apprentissage avancé du 10% Club.",
    "motsCles": [
      "académie",
      "cours",
      "modules",
      "formation",
      "leçons",
      "vidéos",
      "progression",
      "parcours",
      "prix",
      "unité",
      "gratuit"
    ],
    "verifieLe": "2026-11-20",
    "sections": [
      {
        "titre": "Ce que c'est",
        "texte": "L'académie, sur le site, rassemble les cours d'AOKnowledge, en vidéo ou en lecture. Ton accueil montre tes cours avec leur progression et un bouton Continuer pour reprendre où tu t'es arrêté.\n\nLe parcours : Bienvenue, Novice en trading, Les bases Smart Money, Smart Money Technique, Plan de Trading en 21 jours, Macros : Les Archives Privées.\nLes cours écrits : Psychologie et émotions, Chroniques de l'Accélérateur, Journaling : la clé de ta progression, Sérénité Financière.\nÀ part : L'Appât du Grand Public."
      },
      {
        "titre": "Pour qui",
        "texte": "Pour tous les élèves : du débutant complet (Novice en trading commence de zéro) au trader qui veut reprendre une partie précise."
      },
      {
        "titre": "Prix et accès",
        "texte": "- Connexion obligatoire avec ton compte AOKnowledge.\n- Gratuit avec un compte : Bienvenue, Novice en trading et Les bases Smart Money.\n- Inclus dans le Live Club, tant que l'abonnement est actif : Bienvenue, Novice en trading, Les bases Smart Money, la partie 1 de Smart Money Technique (épisodes 0 à 19), Plan de Trading en 21 jours, Psychologie et émotions. L'académie les retrouve par l'email de ton abonnement.\n- Le pack d'apprentissage avancé du 10% Club (1 999 €) réunit plusieurs modules en un seul achat : la fiche du 10% Club dit lesquels. Les masterclass et les replays du Live Club n'en font pas partie.\n- Vente à l'unité ouverte : ces modules s'achètent seuls, chacun sur sa page de l'académie : Smart Money Technique (parties 1 et 2), Macros : Les Archives Privées, Sérénité Financière, Chroniques de l'Accélérateur, Psychologie et émotions, Journaling, Plan de Trading en 21 jours, Rediffusion des Lives. Smart Money Technique peut aussi se prendre par partie, la partie 1 ou la partie 2 seule, sur sa page. Le prix et les moyens de paiement sont affichés à côté du bouton d'achat, sur la page du module.\n- L'Appât du Grand Public se débloquera avec ta participation, quand les points de l'académie seront en place. Si tu l'avais déjà, tu le gardes."
      },
      {
        "titre": "Comment y aller",
        "texte": "- https://aoknowledge.com/academie (une fois connecté, le bouton du compte en haut du site y mène)"
      }
    ],
    "questions": [
      {
        "q": "Un cours que j'ai payé n'apparaît pas.",
        "r": "Tes accès se retrouvent par l'email vérifié de ton compte. Si tu as payé avec une autre adresse, écris au support en précisant cette adresse : l'équipe fait le lien."
      },
      {
        "q": "Je suis au Live Club, où est la formation ?",
        "r": "Sur l'académie du site, https://aoknowledge.com/academie : connecte-toi avec l'email de ton abonnement, et les cours inclus dans le Live Club s'ouvrent."
      },
      {
        "q": "Je peux acheter un seul module ?",
        "r": "Oui. Les modules qui ont un prix s'achètent seuls, sur leur page de l'académie, avec le prix et les moyens de paiement à côté du bouton d'achat. Le pack d'apprentissage avancé du 10% Club, lui, en réunit plusieurs en un seul achat : la fiche du 10% Club dit lesquels."
      }
    ],
    "texte": "L'académie. Les cours vidéo et écrits d'AOKnowledge sur aoknowledge.com/academie, avec ta progression. Des cours gratuits avec un compte, une partie ouverte par le Live Club, d'autres à l'unité ou dans le pack d'apprentissage avancé du 10% Club.\n\nCe que c'est :\nL'académie, sur le site, rassemble les cours d'AOKnowledge, en vidéo ou en lecture. Ton accueil montre tes cours avec leur progression et un bouton Continuer pour reprendre où tu t'es arrêté.\n\nLe parcours : Bienvenue, Novice en trading, Les bases Smart Money, Smart Money Technique, Plan de Trading en 21 jours, Macros : Les Archives Privées.\nLes cours écrits : Psychologie et émotions, Chroniques de l'Accélérateur, Journaling : la clé de ta progression, Sérénité Financière.\nÀ part : L'Appât du Grand Public.\n\nPour qui :\nPour tous les élèves : du débutant complet (Novice en trading commence de zéro) au trader qui veut reprendre une partie précise.\n\nPrix et accès :\n- Connexion obligatoire avec ton compte AOKnowledge.\n- Gratuit avec un compte : Bienvenue, Novice en trading et Les bases Smart Money.\n- Inclus dans le Live Club, tant que l'abonnement est actif : Bienvenue, Novice en trading, Les bases Smart Money, la partie 1 de Smart Money Technique (épisodes 0 à 19), Plan de Trading en 21 jours, Psychologie et émotions. L'académie les retrouve par l'email de ton abonnement.\n- Le pack d'apprentissage avancé du 10% Club (1 999 €) réunit plusieurs modules en un seul achat : la fiche du 10% Club dit lesquels. Les masterclass et les replays du Live Club n'en font pas partie.\n- Vente à l'unité ouverte : ces modules s'achètent seuls, chacun sur sa page de l'académie : Smart Money Technique (parties 1 et 2), Macros : Les Archives Privées, Sérénité Financière, Chroniques de l'Accélérateur, Psychologie et émotions, Journaling, Plan de Trading en 21 jours, Rediffusion des Lives. Smart Money Technique peut aussi se prendre par partie, la partie 1 ou la partie 2 seule, sur sa page. Le prix et les moyens de paiement sont affichés à côté du bouton d'achat, sur la page du module.\n- L'Appât du Grand Public se débloquera avec ta participation, quand les points de l'académie seront en place. Si tu l'avais déjà, tu le gardes.\n\nComment y aller :\n- https://aoknowledge.com/academie (une fois connecté, le bouton du compte en haut du site y mène)\n\nQuestions fréquentes :\nQ : Un cours que j'ai payé n'apparaît pas.\nR : Tes accès se retrouvent par l'email vérifié de ton compte. Si tu as payé avec une autre adresse, écris au support en précisant cette adresse : l'équipe fait le lien.\nQ : Je suis au Live Club, où est la formation ?\nR : Sur l'académie du site, https://aoknowledge.com/academie : connecte-toi avec l'email de ton abonnement, et les cours inclus dans le Live Club s'ouvrent.\nQ : Je peux acheter un seul module ?\nR : Oui. Les modules qui ont un prix s'achètent seuls, sur leur page de l'académie, avec le prix et les moyens de paiement à côté du bouton d'achat. Le pack d'apprentissage avancé du 10% Club, lui, en réunit plusieurs en un seul achat : la fiche du 10% Club dit lesquels."
  },
  {
    "sujet": "carnet-du-trader",
    "titre": "Le Carnet du Trader",
    "resume": "L'extension de navigateur pour noter ses trades pendant la séance, gratuite, avec un Premium à 5,99 € par mois, inclus pour les membres du Live Club (tant que l'abonnement est actif) et du 10% Club (pendant 1 an).",
    "motsCles": [
      "extension",
      "carnet",
      "chrome",
      "navigateur",
      "premium",
      "capture",
      "dictée",
      "notes",
      "panneau",
      "forfait"
    ],
    "verifieLe": "2026-10-18",
    "sections": [
      {
        "titre": "Ce que c'est",
        "texte": "Le Carnet du Trader est l'extension de navigateur d'AOKnowledge. Elle s'ouvre dans un panneau latéral, à côté de ton graphique : tu notes ta séance sans changer d'onglet.\n- Notes, captures d'écran, trades avec un jugement A, B ou C sur la qualité de la décision (pas sur le résultat), warmups, DOL, dossiers.\n- Capture de la page : sur TradingView, le graphique, le ticker et l'unité de temps ; sur YouTube, le titre et la transcription ; sur Forex Factory, les événements du calendrier ; ailleurs, ce que tu sélectionnes.\n- Dictée vocale transcrite sur ta machine : la voix ne part sur aucun serveur.\n- Exports en PDF, en DOCX ou vers Google Drive, et synchronisation vers le Journal d'Études.\n- Raccourcis : Ctrl + Maj + A ouvre le panneau, Alt + Maj + C capture la page."
      },
      {
        "titre": "Pour qui",
        "texte": "Pour tout trader qui veut garder une trace fiable de ses séances. Le carnet gratuit est complet. Le Premium ajoute l'IA dans le Carnet."
      },
      {
        "titre": "Prix et accès",
        "texte": "- Le Carnet gratuit : sans moyen de paiement, sans limite de durée. Un bouton « Analyser avec une IA » envoie ta note dans ton propre assistant IA, celui où tu as déjà un compte, avec la consigne déjà écrite.\n- Le Carnet Premium : 5,99 € par mois, ou 57,50 € par an (4,79 € par mois), sans engagement. Il ajoute la capture lue par l'IA, tes graphiques lus à l'image, tes notes approfondies et le mentorat qui te répond, selon la méthode de l'académie.\n- Le Premium est inclus, sans rien payer en plus, pour les membres du Live Club (tant que l'abonnement est actif) et du 10% Club (pendant 1 an) : il suffit de se connecter dans l'extension avec son compte AOKnowledge.\n- L'abonnement Premium se prend depuis l'extension, onglet « Mon forfait », pour qu'il soit rattaché à la bonne adresse."
      },
      {
        "titre": "Comment y aller",
        "texte": "- L'installer : https://chromewebstore.google.com/detail/trading-notes-by-aoknowle/phajegonlmgnjkkfdooedoddnmgpheic?hl=fr&utm_source=ext_sidebar\n- La présentation : https://aoknowledge.com/library/extension\n- Navigateurs : Chrome, Brave, Opera et Edge."
      }
    ],
    "questions": [
      {
        "q": "Je suis membre du Live Club, je dois payer le Premium ?",
        "r": "Non. Le Premium est inclus tant que ton abonnement au Live Club est actif. Connecte-toi dans l'extension avec le même email que ton compte AOKnowledge : l'écran « Mon forfait » doit afficher que tout est déjà ouvert. Si ce n'est pas le cas, l'équipe regarde."
      },
      {
        "q": "La dictée vocale ne marche pas.",
        "r": "Au premier usage, le navigateur demande l'autorisation du micro, puis le modèle de dictée, environ 170 Mo, se télécharge une fois. Le choix du micro se fait dans les Paramètres de l'extension, section Dictée vocale."
      },
      {
        "q": "Mes notes n'arrivent pas dans le Journal.",
        "r": "L'état de la synchronisation est affiché en bas du panneau. Si tu es déconnecté, reconnecte-toi depuis l'icône du compte, puis utilise « Tout renvoyer » dans Compte si besoin."
      },
      {
        "q": "Comment créer un sous-dossier ?",
        "r": "Survole un dossier dans l'historique et clique sur l'icône dossier avec un plus. Les sous-dossiers ont un niveau de profondeur."
      },
      {
        "q": "Le jugement A, B, C, c'est quoi ?",
        "r": "Il note la qualité de ta décision, pas le résultat du trade. Un trade perdant peut mériter un A."
      },
      {
        "q": "Le Carnet peut-il relire mes backtests ?",
        "r": "Avec le Carnet Premium, oui : tu notes tes backtests dans le Carnet, la fonction Approfondir les reprend avec toi et le mentorat te répond, selon la méthode de l'académie. Le Carnet gratuit, lui, envoie ta note dans ton propre assistant IA avec le bouton « Analyser avec une IA »."
      }
    ],
    "texte": "Le Carnet du Trader. L'extension de navigateur pour noter ses trades pendant la séance, gratuite, avec un Premium à 5,99 € par mois, inclus pour les membres du Live Club (tant que l'abonnement est actif) et du 10% Club (pendant 1 an).\n\nCe que c'est :\nLe Carnet du Trader est l'extension de navigateur d'AOKnowledge. Elle s'ouvre dans un panneau latéral, à côté de ton graphique : tu notes ta séance sans changer d'onglet.\n- Notes, captures d'écran, trades avec un jugement A, B ou C sur la qualité de la décision (pas sur le résultat), warmups, DOL, dossiers.\n- Capture de la page : sur TradingView, le graphique, le ticker et l'unité de temps ; sur YouTube, le titre et la transcription ; sur Forex Factory, les événements du calendrier ; ailleurs, ce que tu sélectionnes.\n- Dictée vocale transcrite sur ta machine : la voix ne part sur aucun serveur.\n- Exports en PDF, en DOCX ou vers Google Drive, et synchronisation vers le Journal d'Études.\n- Raccourcis : Ctrl + Maj + A ouvre le panneau, Alt + Maj + C capture la page.\n\nPour qui :\nPour tout trader qui veut garder une trace fiable de ses séances. Le carnet gratuit est complet. Le Premium ajoute l'IA dans le Carnet.\n\nPrix et accès :\n- Le Carnet gratuit : sans moyen de paiement, sans limite de durée. Un bouton « Analyser avec une IA » envoie ta note dans ton propre assistant IA, celui où tu as déjà un compte, avec la consigne déjà écrite.\n- Le Carnet Premium : 5,99 € par mois, ou 57,50 € par an (4,79 € par mois), sans engagement. Il ajoute la capture lue par l'IA, tes graphiques lus à l'image, tes notes approfondies et le mentorat qui te répond, selon la méthode de l'académie.\n- Le Premium est inclus, sans rien payer en plus, pour les membres du Live Club (tant que l'abonnement est actif) et du 10% Club (pendant 1 an) : il suffit de se connecter dans l'extension avec son compte AOKnowledge.\n- L'abonnement Premium se prend depuis l'extension, onglet « Mon forfait », pour qu'il soit rattaché à la bonne adresse.\n\nComment y aller :\n- L'installer : https://chromewebstore.google.com/detail/trading-notes-by-aoknowle/phajegonlmgnjkkfdooedoddnmgpheic?hl=fr&utm_source=ext_sidebar\n- La présentation : https://aoknowledge.com/library/extension\n- Navigateurs : Chrome, Brave, Opera et Edge.\n\nQuestions fréquentes :\nQ : Je suis membre du Live Club, je dois payer le Premium ?\nR : Non. Le Premium est inclus tant que ton abonnement au Live Club est actif. Connecte-toi dans l'extension avec le même email que ton compte AOKnowledge : l'écran « Mon forfait » doit afficher que tout est déjà ouvert. Si ce n'est pas le cas, l'équipe regarde.\nQ : La dictée vocale ne marche pas.\nR : Au premier usage, le navigateur demande l'autorisation du micro, puis le modèle de dictée, environ 170 Mo, se télécharge une fois. Le choix du micro se fait dans les Paramètres de l'extension, section Dictée vocale.\nQ : Mes notes n'arrivent pas dans le Journal.\nR : L'état de la synchronisation est affiché en bas du panneau. Si tu es déconnecté, reconnecte-toi depuis l'icône du compte, puis utilise « Tout renvoyer » dans Compte si besoin.\nQ : Comment créer un sous-dossier ?\nR : Survole un dossier dans l'historique et clique sur l'icône dossier avec un plus. Les sous-dossiers ont un niveau de profondeur.\nQ : Le jugement A, B, C, c'est quoi ?\nR : Il note la qualité de ta décision, pas le résultat du trade. Un trade perdant peut mériter un A.\nQ : Le Carnet peut-il relire mes backtests ?\nR : Avec le Carnet Premium, oui : tu notes tes backtests dans le Carnet, la fonction Approfondir les reprend avec toi et le mentorat te répond, selon la méthode de l'académie. Le Carnet gratuit, lui, envoie ta note dans ton propre assistant IA avec le bouton « Analyser avec une IA »."
  },
  {
    "sujet": "connexion",
    "titre": "La connexion et le compte AOKnowledge",
    "resume": "Un seul compte AOKnowledge pour le site, l'académie, le Carnet, le Journal, Pilotage et les masterclass : Google, lien par email ou mot de passe.",
    "motsCles": [
      "connexion",
      "compte",
      "mot de passe",
      "google",
      "lien magique",
      "email",
      "se connecter",
      "oublié",
      "sessions",
      "déconnexion"
    ],
    "verifieLe": "2026-10-18",
    "sections": [
      {
        "titre": "Ce que c'est",
        "texte": "Ton compte AOKnowledge est le même partout : le site et Mon espace, l'académie, l'extension Le Carnet du Trader, le Journal d'Études, Pilotage et les masterclass. Utilise le même email partout, c'est lui qui relie tes accès."
      },
      {
        "titre": "Pour qui",
        "texte": "Pour toute personne qui utilise un service AOKnowledge."
      },
      {
        "titre": "Prix et accès",
        "texte": "Trois façons de se connecter :\n- avec Google ;\n- avec un lien de connexion reçu par email ;\n- avec ton email et un mot de passe.\n\nCréer un compte est gratuit."
      },
      {
        "titre": "Comment y aller",
        "texte": "- Se connecter sur le site : https://aoknowledge.com/connexion\n- Connexion et sécurité : https://aoknowledge.com/mon-espace/parametres/securite"
      }
    ],
    "questions": [
      {
        "q": "J'ai oublié mon mot de passe.",
        "r": "Sur la page de connexion, clique sur Mot de passe oublié et suis le lien reçu par email. Il t'amène dans Connexion et sécurité, où tu choisis le nouveau mot de passe, 8 caractères au moins. Compte créé avec Google : tu peux aussi y définir un mot de passe."
      },
      {
        "q": "Comment voir les appareils connectés ?",
        "r": "Connexion et sécurité liste tes sessions ouvertes. Tu peux en fermer une, ou tout déconnecter : le site, le Journal, l'extension et Pilotage te redemandent alors de te connecter."
      },
      {
        "q": "Je ne retrouve pas mes accès après connexion.",
        "r": "Vérifie que tu t'es connecté avec le même email que celui de ton achat ou de ton abonnement. Sinon, l'équipe fait le lien."
      }
    ],
    "texte": "La connexion et le compte AOKnowledge. Un seul compte AOKnowledge pour le site, l'académie, le Carnet, le Journal, Pilotage et les masterclass : Google, lien par email ou mot de passe.\n\nCe que c'est :\nTon compte AOKnowledge est le même partout : le site et Mon espace, l'académie, l'extension Le Carnet du Trader, le Journal d'Études, Pilotage et les masterclass. Utilise le même email partout, c'est lui qui relie tes accès.\n\nPour qui :\nPour toute personne qui utilise un service AOKnowledge.\n\nPrix et accès :\nTrois façons de se connecter :\n- avec Google ;\n- avec un lien de connexion reçu par email ;\n- avec ton email et un mot de passe.\n\nCréer un compte est gratuit.\n\nComment y aller :\n- Se connecter sur le site : https://aoknowledge.com/connexion\n- Connexion et sécurité : https://aoknowledge.com/mon-espace/parametres/securite\n\nQuestions fréquentes :\nQ : J'ai oublié mon mot de passe.\nR : Sur la page de connexion, clique sur Mot de passe oublié et suis le lien reçu par email. Il t'amène dans Connexion et sécurité, où tu choisis le nouveau mot de passe, 8 caractères au moins. Compte créé avec Google : tu peux aussi y définir un mot de passe.\nQ : Comment voir les appareils connectés ?\nR : Connexion et sécurité liste tes sessions ouvertes. Tu peux en fermer une, ou tout déconnecter : le site, le Journal, l'extension et Pilotage te redemandent alors de te connecter.\nQ : Je ne retrouve pas mes accès après connexion.\nR : Vérifie que tu t'es connecté avec le même email que celui de ton achat ou de ton abonnement. Sinon, l'équipe fait le lien."
  },
  {
    "sujet": "dix-pour-cent-club",
    "titre": "Le 10% Club",
    "resume": "Le pack d'apprentissage avancé d'AOKnowledge, en vidéo sur l'Académie du site : 1 999 € en une fois, accès à vie aux vidéos du pack, avec le Carnet du Trader et Pilotage en Premium pendant 1 an, et le Journal d'Études.",
    "motsCles": [
      "10% club",
      "dix pour cent",
      "pack d'apprentissage avancé",
      "pack",
      "formation complète",
      "académie",
      "smart money",
      "paypal",
      "accès à vie",
      "club"
    ],
    "verifieLe": "2026-11-26",
    "sections": [
      {
        "titre": "Ce que c'est",
        "texte": "Le 10% Club est le pack d'apprentissage avancé d'AOKnowledge : la lecture Smart Money du marché, le process et la psychologie du trader, en vidéo sur l'Académie du site (https://aoknowledge.com/academie). Tu avances à ton rythme.\n\nIl contient ces modules : Bienvenue, Novice en trading, Les bases Smart Money, Smart Money Technique (la logique du prix et du temps, puis les stratégies Breakers, Gaps, IOF), Plan de Trading en 21 jours, Macros : Les Archives Privées, Psychologie et émotions, Chroniques de l'Accélérateur, Journaling, Sérénité Financière, L'Appât du Grand Public et Commentaries ICT. S'y ajoutent les lives de l'académie et les Archives AOKnowledge.\n\nLes masterclass, les replays du Live Club, les replays Premium et Deep Knowledge n'en font pas partie."
      },
      {
        "titre": "Pour qui",
        "texte": "Pour ceux qui veulent comprendre pourquoi le prix bouge plutôt que suivre la lecture de quelqu'un d'autre. Tu pars de zéro ? Le pack commence par le module Novice en trading."
      },
      {
        "titre": "Prix et accès",
        "texte": "- 1 999 € en un seul paiement, accès à vie.\n- Ou en 4 fois sans frais avec PayPal, sous réserve d'éligibilité selon les critères de PayPal.\n- L'accès s'ouvre dès que PayPal confirme le paiement, et un email te le confirme.\n- Inclus en plus du programme : le Carnet du Trader et Pilotage en Premium pendant 1 an, et le Journal d'Études.\n- Le Live Club est un abonnement séparé, sans engagement, à 99 € par mois.\n- Droit de rétractation de 14 jours, qui cesse dès que la fourniture des contenus numériques a commencé avec ton accord."
      },
      {
        "titre": "Comment y aller",
        "texte": "- https://aoknowledge.com/formation"
      }
    ],
    "questions": [
      {
        "q": "Le Live Club est compris dans le 10% Club ?",
        "r": "Non. Le 10% Club est le pack d'apprentissage avancé, le Live Club est l'entraînement en live : deux offres séparées, qui se cumulent."
      },
      {
        "q": "Qu'est-ce qui n'est pas dans le 10% Club ?",
        "r": "Les masterclass, les replays du Live Club, les replays Premium et Deep Knowledge. Le pack contient les modules cités plus haut, avec les lives de l'académie et les Archives AOKnowledge."
      },
      {
        "q": "Je suis dans la formation, sans le Live Club : qui peut relire mes backtests ?",
        "r": "Envoie un message à Brice avec tes backtests, ou parles-en ici avec l'agent. Ce que l'agent peut relire pour toi dépendra de la formule de ton compte, une fois qu'elle sera mise en place."
      },
      {
        "q": "J'ai payé, je n'ai pas encore mes accès.",
        "r": "L'accès s'ouvre dès que PayPal confirme le paiement, avec un email. S'il n'est pas ouvert, écris au support : l'équipe regarde."
      }
    ],
    "texte": "Le 10% Club. Le pack d'apprentissage avancé d'AOKnowledge, en vidéo sur l'Académie du site : 1 999 € en une fois, accès à vie aux vidéos du pack, avec le Carnet du Trader et Pilotage en Premium pendant 1 an, et le Journal d'Études.\n\nCe que c'est :\nLe 10% Club est le pack d'apprentissage avancé d'AOKnowledge : la lecture Smart Money du marché, le process et la psychologie du trader, en vidéo sur l'Académie du site (https://aoknowledge.com/academie). Tu avances à ton rythme.\n\nIl contient ces modules : Bienvenue, Novice en trading, Les bases Smart Money, Smart Money Technique (la logique du prix et du temps, puis les stratégies Breakers, Gaps, IOF), Plan de Trading en 21 jours, Macros : Les Archives Privées, Psychologie et émotions, Chroniques de l'Accélérateur, Journaling, Sérénité Financière, L'Appât du Grand Public et Commentaries ICT. S'y ajoutent les lives de l'académie et les Archives AOKnowledge.\n\nLes masterclass, les replays du Live Club, les replays Premium et Deep Knowledge n'en font pas partie.\n\nPour qui :\nPour ceux qui veulent comprendre pourquoi le prix bouge plutôt que suivre la lecture de quelqu'un d'autre. Tu pars de zéro ? Le pack commence par le module Novice en trading.\n\nPrix et accès :\n- 1 999 € en un seul paiement, accès à vie.\n- Ou en 4 fois sans frais avec PayPal, sous réserve d'éligibilité selon les critères de PayPal.\n- L'accès s'ouvre dès que PayPal confirme le paiement, et un email te le confirme.\n- Inclus en plus du programme : le Carnet du Trader et Pilotage en Premium pendant 1 an, et le Journal d'Études.\n- Le Live Club est un abonnement séparé, sans engagement, à 99 € par mois.\n- Droit de rétractation de 14 jours, qui cesse dès que la fourniture des contenus numériques a commencé avec ton accord.\n\nComment y aller :\n- https://aoknowledge.com/formation\n\nQuestions fréquentes :\nQ : Le Live Club est compris dans le 10% Club ?\nR : Non. Le 10% Club est le pack d'apprentissage avancé, le Live Club est l'entraînement en live : deux offres séparées, qui se cumulent.\nQ : Qu'est-ce qui n'est pas dans le 10% Club ?\nR : Les masterclass, les replays du Live Club, les replays Premium et Deep Knowledge. Le pack contient les modules cités plus haut, avec les lives de l'académie et les Archives AOKnowledge.\nQ : Je suis dans la formation, sans le Live Club : qui peut relire mes backtests ?\nR : Envoie un message à Brice avec tes backtests, ou parles-en ici avec l'agent. Ce que l'agent peut relire pour toi dépendra de la formule de ton compte, une fois qu'elle sera mise en place.\nQ : J'ai payé, je n'ai pas encore mes accès.\nR : L'accès s'ouvre dès que PayPal confirme le paiement, avec un email. S'il n'est pas ouvert, écris au support : l'équipe regarde."
  },
  {
    "sujet": "espace-membre",
    "titre": "Mon espace",
    "resume": "La page de membre sur aoknowledge.com/mon-espace : cours, Live Club, achats, apps, Paramètres, Support et centre d'aide.",
    "motsCles": [
      "mon espace",
      "compte",
      "paramètres",
      "profil",
      "achats",
      "reçu",
      "données",
      "export",
      "suppression",
      "support",
      "aide",
      "apps"
    ],
    "verifieLe": "2026-11-16",
    "sections": [
      {
        "titre": "Ce que c'est",
        "texte": "Mon espace est ta page de membre sur le site. Tu y retrouves tes cours avec leur progression, ton Live Club (statut et dernier paiement), tes achats et tes apps.\n- Mes apps : une carte par app (le Carnet du Trader, le Journal d'Études, Pilotage, les masterclass, le bot Live Club), avec ce qui est inclus pour toi.\n- Paramètres, par ton avatar en haut à droite : Profil, Connexion et sécurité, Langue et fuseau, Comptes liés, Achats, Données.\n- Support : écrire à l'équipe, avec des captures d'écran.\n- Le centre d'aide : les réponses aux questions courantes."
      },
      {
        "titre": "Pour qui",
        "texte": "Pour toute personne qui a un compte AOKnowledge."
      },
      {
        "titre": "Prix et accès",
        "texte": "- Gratuit, avec ton compte AOKnowledge.\n- Ton profil devient visible des membres à ta première connexion, et tu peux le repasser en privé quand tu veux dans Mon espace, Paramètres. En privé, personne d'autre ne le voit. Visible des membres, ta page (aoknowledge.com/membres/ton numéro) se montre aux seuls membres connectés : ton nom, ta photo, ta présentation, ton niveau, ton activité et les espaces que tu as choisi de montrer. Ouverte au web (réglage à part, dans Paramètres, rubrique Profil), elle se voit aussi sans compte et sur les moteurs de recherche.\n- Achats : l'historique de tes paiements, achats et Live Club, avec un bouton Reçu. Un paiement PayPal n'a pas de reçu en ligne : écris au support.\n- Données : le bouton Exporter télécharge un fichier avec ton compte, ton profil, tes achats, ton Live Club, ta progression, tes demandes au support et tes notes du Journal.\n- Supprimer son compte : rubrique Données, Demander la suppression. La demande part à l'équipe, qui revient vers toi pour voir ce que tu souhaites. Rien n'est supprimé sans ton accord, et les factures restent archivées, c'est une obligation comptable."
      },
      {
        "titre": "Comment y aller",
        "texte": "- Mon espace : https://aoknowledge.com/mon-espace\n- Mes apps : https://aoknowledge.com/mon-espace/apps\n- Paramètres : https://aoknowledge.com/mon-espace/parametres\n- Support : https://aoknowledge.com/mon-espace/support\n- Centre d'aide : https://aoknowledge.com/aide"
      }
    ],
    "questions": [
      {
        "q": "Mon cours ou mon Live Club ne s'affiche pas.",
        "r": "Ton espace retrouve tes accès par l'email vérifié de ton compte. Si tu as payé avec une autre adresse, écris au support en précisant cette adresse : l'équipe fait le lien."
      },
      {
        "q": "Comment ajouter une autre adresse email ?",
        "r": "Paramètres, rubrique Comptes liés : ajoute l'adresse. Ton adresse de connexion reste la principale. Pour qu'un achat fait avec cette autre adresse soit rattaché, écris au support."
      },
      {
        "q": "Comment parler à quelqu'un de l'équipe depuis le site ?",
        "r": "Connecté, tu as le chat Support en bas à droite du site : l'IA répond d'abord, le bouton Parler à un humain prévient l'équipe. Tu peux aussi passer par la page Support."
      }
    ],
    "texte": "Mon espace. La page de membre sur aoknowledge.com/mon-espace : cours, Live Club, achats, apps, Paramètres, Support et centre d'aide.\n\nCe que c'est :\nMon espace est ta page de membre sur le site. Tu y retrouves tes cours avec leur progression, ton Live Club (statut et dernier paiement), tes achats et tes apps.\n- Mes apps : une carte par app (le Carnet du Trader, le Journal d'Études, Pilotage, les masterclass, le bot Live Club), avec ce qui est inclus pour toi.\n- Paramètres, par ton avatar en haut à droite : Profil, Connexion et sécurité, Langue et fuseau, Comptes liés, Achats, Données.\n- Support : écrire à l'équipe, avec des captures d'écran.\n- Le centre d'aide : les réponses aux questions courantes.\n\nPour qui :\nPour toute personne qui a un compte AOKnowledge.\n\nPrix et accès :\n- Gratuit, avec ton compte AOKnowledge.\n- Ton profil devient visible des membres à ta première connexion, et tu peux le repasser en privé quand tu veux dans Mon espace, Paramètres. En privé, personne d'autre ne le voit. Visible des membres, ta page (aoknowledge.com/membres/ton numéro) se montre aux seuls membres connectés : ton nom, ta photo, ta présentation, ton niveau, ton activité et les espaces que tu as choisi de montrer. Ouverte au web (réglage à part, dans Paramètres, rubrique Profil), elle se voit aussi sans compte et sur les moteurs de recherche.\n- Achats : l'historique de tes paiements, achats et Live Club, avec un bouton Reçu. Un paiement PayPal n'a pas de reçu en ligne : écris au support.\n- Données : le bouton Exporter télécharge un fichier avec ton compte, ton profil, tes achats, ton Live Club, ta progression, tes demandes au support et tes notes du Journal.\n- Supprimer son compte : rubrique Données, Demander la suppression. La demande part à l'équipe, qui revient vers toi pour voir ce que tu souhaites. Rien n'est supprimé sans ton accord, et les factures restent archivées, c'est une obligation comptable.\n\nComment y aller :\n- Mon espace : https://aoknowledge.com/mon-espace\n- Mes apps : https://aoknowledge.com/mon-espace/apps\n- Paramètres : https://aoknowledge.com/mon-espace/parametres\n- Support : https://aoknowledge.com/mon-espace/support\n- Centre d'aide : https://aoknowledge.com/aide\n\nQuestions fréquentes :\nQ : Mon cours ou mon Live Club ne s'affiche pas.\nR : Ton espace retrouve tes accès par l'email vérifié de ton compte. Si tu as payé avec une autre adresse, écris au support en précisant cette adresse : l'équipe fait le lien.\nQ : Comment ajouter une autre adresse email ?\nR : Paramètres, rubrique Comptes liés : ajoute l'adresse. Ton adresse de connexion reste la principale. Pour qu'un achat fait avec cette autre adresse soit rattaché, écris au support.\nQ : Comment parler à quelqu'un de l'équipe depuis le site ?\nR : Connecté, tu as le chat Support en bas à droite du site : l'IA répond d'abord, le bouton Parler à un humain prévient l'équipe. Tu peux aussi passer par la page Support."
  },
  {
    "sujet": "journal-d-etudes",
    "titre": "Le Journal d'Études",
    "resume": "L'app web qui relie les notes du Carnet en une carte, fait ressortir les concepts qui reviennent et analyse les jugements A, B, C. En pré-alpha, gratuite pour les membres.",
    "motsCles": [
      "journal",
      "études",
      "notes",
      "carte",
      "canvas",
      "concepts",
      "analyse",
      "relecture",
      "pré-alpha"
    ],
    "verifieLe": "2026-10-18",
    "sections": [
      {
        "titre": "Ce que c'est",
        "texte": "Le Journal d'Études est l'endroit où tu reviens sur tes notes. Ce que tu captures avec le Carnet du Trader y arrive par la synchronisation.\n- Une note s'étudie en carte : tu déplaces ses blocs, tu les regroupes par thème et tu traces les liens entre tes observations. La note écrite en séance, elle, reste telle quelle.\n- Les concepts qui reviennent le plus dans tes notes, et ce avec quoi ils vont.\n- Le parcours : capturer, réorganiser, relire, observer les concepts, noter tes trades A, B ou C, analyser. Le guide te dit où tu en es."
      },
      {
        "titre": "Pour qui",
        "texte": "Pour les traders qui utilisent le Carnet et veulent étudier ce qu'ils ont capturé, pas seulement le stocker."
      },
      {
        "titre": "Prix et accès",
        "texte": "- Gratuit pour les membres du Live Club et du 10% Club.\n- Il est en pré-alpha : il évolue chaque semaine, et certains écrans existent en première version. Les retours des membres décident de la suite.\n- Il s'ouvre avec ton compte AOKnowledge, depuis le Carnet ou depuis Mon espace."
      },
      {
        "titre": "Comment y aller",
        "texte": "- L'app : https://journal.aoknowledge.com\n- La présentation : https://aoknowledge.com/library/journal"
      }
    ],
    "questions": [
      {
        "q": "Mes notes du Carnet n'apparaissent pas dans le Journal.",
        "r": "Vérifie en bas du panneau du Carnet que la synchronisation est faite, et que tu es connecté avec le même compte des deux côtés. Si tu es déconnecté, reconnecte-toi depuis l'icône du compte du Carnet, puis « Tout renvoyer » dans Compte si besoin."
      },
      {
        "q": "Qu'est-ce qui est déjà disponible ?",
        "r": "La version 0.1 « Étudier mes notes » est faite, la 0.2 « Observer les concepts » est en cours. La relecture, l'analyse des données, les pattern maps, les cartes A, B, C, le rituel de séance et la documentation des trades sont prévus ensuite, sans date annoncée."
      }
    ],
    "texte": "Le Journal d'Études. L'app web qui relie les notes du Carnet en une carte, fait ressortir les concepts qui reviennent et analyse les jugements A, B, C. En pré-alpha, gratuite pour les membres.\n\nCe que c'est :\nLe Journal d'Études est l'endroit où tu reviens sur tes notes. Ce que tu captures avec le Carnet du Trader y arrive par la synchronisation.\n- Une note s'étudie en carte : tu déplaces ses blocs, tu les regroupes par thème et tu traces les liens entre tes observations. La note écrite en séance, elle, reste telle quelle.\n- Les concepts qui reviennent le plus dans tes notes, et ce avec quoi ils vont.\n- Le parcours : capturer, réorganiser, relire, observer les concepts, noter tes trades A, B ou C, analyser. Le guide te dit où tu en es.\n\nPour qui :\nPour les traders qui utilisent le Carnet et veulent étudier ce qu'ils ont capturé, pas seulement le stocker.\n\nPrix et accès :\n- Gratuit pour les membres du Live Club et du 10% Club.\n- Il est en pré-alpha : il évolue chaque semaine, et certains écrans existent en première version. Les retours des membres décident de la suite.\n- Il s'ouvre avec ton compte AOKnowledge, depuis le Carnet ou depuis Mon espace.\n\nComment y aller :\n- L'app : https://journal.aoknowledge.com\n- La présentation : https://aoknowledge.com/library/journal\n\nQuestions fréquentes :\nQ : Mes notes du Carnet n'apparaissent pas dans le Journal.\nR : Vérifie en bas du panneau du Carnet que la synchronisation est faite, et que tu es connecté avec le même compte des deux côtés. Si tu es déconnecté, reconnecte-toi depuis l'icône du compte du Carnet, puis « Tout renvoyer » dans Compte si besoin.\nQ : Qu'est-ce qui est déjà disponible ?\nR : La version 0.1 « Étudier mes notes » est faite, la 0.2 « Observer les concepts » est en cours. La relecture, l'analyse des données, les pattern maps, les cartes A, B, C, le rituel de séance et la documentation des trades sont prévus ensuite, sans date annoncée."
  },
  {
    "sujet": "liens-utiles",
    "titre": "Les liens utiles et partenaires",
    "resume": "Les liens publiés par Brice et Mélanie (prop firms, brokers, plateformes, outils), le partenaire Edgyx et la règle des codes promo.",
    "motsCles": [
      "liens",
      "partenaires",
      "affiliation",
      "prop firm",
      "broker",
      "tradingview",
      "edgyx",
      "code",
      "promo",
      "réduction",
      "raisefx",
      "dépôt"
    ],
    "verifieLe": "2026-11-10",
    "sections": [
      {
        "titre": "Ce que c'est",
        "texte": "Brice et Mélanie publient pour les membres une liste de liens utiles, rangés par catégorie : prop firms, brokers pour fonds propres, analyse et graphiques, réception des paiements, comptabilité, calendrier économique, journal et suivi de performance, suivi de portefeuille. Les adresses se donnent telles qu'elles sont publiées, en entier. Plusieurs sont des liens d'affiliation de Brice ou de Mélanie : c'est voulu, et tu es libre de passer directement par le site.\n\nSeuls les liens de cette liste se donnent. Un outil qui n'y est pas : il n'y a pas d'info dessus. Donner ces liens n'est pas un conseil de trading."
      },
      {
        "titre": "Pour qui",
        "texte": "Pour les membres qui cherchent un outil, une plateforme, une prop firm ou un broker."
      },
      {
        "titre": "Prix et accès",
        "texte": "- Edgyx, le journal de trading recommandé par AOKnowledge, est un abonnement à part, pas compris dans le Live Club. Avec le lien partenaire et le code LIVECLUB20, 20 % de réduction sur l'abonnement Edgyx.\n- RaiseFx, dans les brokers de la liste, est aussi le broker partenaire du Live Club : un dépôt fait par ce lien ouvre le même Live Club que l'abonnement, offert pour une durée, à condition de trader ses premiers lots chez lui dans les 3 semaines. Le détail est dans la fiche du Live Club.\n- Codes promo et réductions sur les offres AOKnowledge : aucun code n'est donné ici. Les promos du moment, que Mélanie lance de temps en temps, sont annoncées sur son canal Telegram « MELMOM | ICT Trading » : https://t.me/melmom1993"
      },
      {
        "titre": "Comment y aller",
        "texte": "- Edgyx : https://www.edgyx.ai/fr/partnercampaign/liveclub (code LIVECLUB20)\n- Le reste de la liste : demande la catégorie qui t'intéresse."
      }
    ],
    "questions": [
      {
        "q": "Il y a un code promo pour le Live Club ?",
        "r": "Aucun code n'est donné ici. Les promos du moment sont annoncées sur le canal Telegram de Mélanie : https://t.me/melmom1993"
      }
    ],
    "texte": "Les liens utiles et partenaires. Les liens publiés par Brice et Mélanie (prop firms, brokers, plateformes, outils), le partenaire Edgyx et la règle des codes promo.\n\nCe que c'est :\nBrice et Mélanie publient pour les membres une liste de liens utiles, rangés par catégorie : prop firms, brokers pour fonds propres, analyse et graphiques, réception des paiements, comptabilité, calendrier économique, journal et suivi de performance, suivi de portefeuille. Les adresses se donnent telles qu'elles sont publiées, en entier. Plusieurs sont des liens d'affiliation de Brice ou de Mélanie : c'est voulu, et tu es libre de passer directement par le site.\n\nSeuls les liens de cette liste se donnent. Un outil qui n'y est pas : il n'y a pas d'info dessus. Donner ces liens n'est pas un conseil de trading.\n\nPour qui :\nPour les membres qui cherchent un outil, une plateforme, une prop firm ou un broker.\n\nPrix et accès :\n- Edgyx, le journal de trading recommandé par AOKnowledge, est un abonnement à part, pas compris dans le Live Club. Avec le lien partenaire et le code LIVECLUB20, 20 % de réduction sur l'abonnement Edgyx.\n- RaiseFx, dans les brokers de la liste, est aussi le broker partenaire du Live Club : un dépôt fait par ce lien ouvre le même Live Club que l'abonnement, offert pour une durée, à condition de trader ses premiers lots chez lui dans les 3 semaines. Le détail est dans la fiche du Live Club.\n- Codes promo et réductions sur les offres AOKnowledge : aucun code n'est donné ici. Les promos du moment, que Mélanie lance de temps en temps, sont annoncées sur son canal Telegram « MELMOM | ICT Trading » : https://t.me/melmom1993\n\nComment y aller :\n- Edgyx : https://www.edgyx.ai/fr/partnercampaign/liveclub (code LIVECLUB20)\n- Le reste de la liste : demande la catégorie qui t'intéresse.\n\nQuestions fréquentes :\nQ : Il y a un code promo pour le Live Club ?\nR : Aucun code n'est donné ici. Les promos du moment sont annoncées sur le canal Telegram de Mélanie : https://t.me/melmom1993"
  },
  {
    "sujet": "live-club",
    "titre": "Le Live Club",
    "resume": "L'abonnement de lives éducatifs animés par Mélanie et Brice, avec le groupe Telegram, les replays, les modules de formation et le Carnet Premium tant que l'abonnement est actif. 99 € par mois, sans engagement. Pas encore membre : le même accès peut être offert pour une durée par un dépôt chez notre broker partenaire.",
    "motsCles": [
      "live club",
      "lives",
      "abonnement",
      "telegram",
      "groupe",
      "replays",
      "académie",
      "pause",
      "arrêt",
      "bot",
      "prix",
      "meltrade",
      "melaniechart",
      "horaires",
      "heures",
      "annonce",
      "broker",
      "dépôt",
      "raisefx",
      "lots",
      "accès offert",
      "live ouvert",
      "présentation du live club",
      "adrien",
      "masterclass"
    ],
    "verifieLe": "2026-12-07",
    "sections": [
      {
        "titre": "Ce que c'est",
        "texte": "Le Live Club, c'est l'entraînement sur le marché réel, animé par Mélanie et Brice.\n- Deux à trois lives éducatifs chaque semaine, sur le marché en temps réel ou autour d'un thème, avec un temps de questions à la fin.\n- Les replays : chaque live est rangé dans le Telegram du Live Club, dans le sujet Replay, à revoir quand tu veux.\n- Une exception : le live ouvert du jeudi 26/11, où Brice, Mélanie et Adrien ont présenté le Live Club (ce qu'il y a dedans, les offres, avec une analyse du marché en exemple). Il n'est pas dans le sujet Replay : il se revoit en entier (1 h 46) sur le site des masterclass, https://masterclass.aoknowledge.com/live-ouvert, sous le titre « Le marché en direct, comme dans le Live Club », avec un compte AOKnowledge gratuit (le même email que sur aoknowledge.com).\n- Les modules de l'Académie inclus : https://aoknowledge.com/academie (connecte-toi avec l'email de ton abonnement).\n- Le groupe Telegram du Live Club : l'entraide entre membres, les explications de charts, les projections hebdomadaires Nasdaq et S&P 500. Les messages épinglés du groupe expliquent comment il marche.\n- Le Carnet du Trader et Pilotage en Premium, tant que l'abonnement est actif, et le Journal d'Études."
      },
      {
        "titre": "Pour qui",
        "texte": "Pour les traders qui ont déjà les bases et veulent les mettre à l'épreuve du marché du jour. Les lives supposent que les bases soient là."
      },
      {
        "titre": "Prix et accès",
        "texte": "- 99 € par mois, sans engagement, reconduit chaque mois jusqu'à l'arrêt.\n- L'arrêt prend effet à la fin de la période payée : le groupe reste ouvert jusque-là, puis plus rien n'est prélevé.\n- Une pause de 1 à 6 mois est possible : elle démarre à la fin de la période déjà payée et l'abonnement reprend tout seul ensuite.\n- Une pause peut être interrompue, pour deux raisons : revenir plus tôt (le membre le fait lui-même avec le bot, bouton « Reprendre » : le bot annonce la date et le montant du prochain prélèvement, un clic confirme, et il retrouve le groupe) ou arrêter définitivement (le membre le fait lui-même avec le bot, bouton « Arrêter »).\n- L'abonnement se gère avec le bot Telegram du Live Club : pause, arrêt, accès au groupe, situation de l'abonnement.\n- Pas encore membre : un dépôt chez notre broker partenaire (RaiseFx aujourd'hui), fait par notre lien, ouvre le même Live Club que l'abonnement : groupe Telegram, lives, replays. C'est un accès offert pour une durée, jusqu'à une date, non renouvelable : pour rester ensuite, on s'abonne avec la même adresse email. Une condition : trader ses premiers lots chez le broker dans les 3 semaines qui suivent l'entrée au Live Club. Le montant du dépôt et la durée de l'accès : tu n'en parles pas de toi-même. Si on te les demande, c'est un dépôt de 1 000 € pour 6 mois d'accès, sauf promotion en cours, et l'équipe confirme le tout à l'ouverture de l'accès. Déjà abonné : la pause de l'abonnement par un dépôt est une autre offre, avec ses propres conditions, que donne le bot du Live Club.\n- Edgyx, le journal de trading recommandé, est un abonnement à part, pas compris dans le Live Club.\n- Les conditions : https://aoknowledge.com/live-club/conditions\n- Le forfait de 3 mois : le Live Club se prend aussi en forfait de 3 mois payé d'un coup, à 267 € les 3 mois. C'est le seul forfait mis en avant. C'est une formule, pas une réduction ni un code promo, et il n'y a ni réduction en plus ni code promo. Tu n'en parles pas de toi-même : quand on te demande les forfaits, tu confirmes qu'il existe, à 267 € les 3 mois.\n- Où il s'achète : sur le site de Mélanie, https://melaniechart.com. Tu ne donnes toi-même aucun lien de paiement pour le forfait : tu indiques le site de Mélanie.\n- Un membre au mois qui veut passer au forfait de 3 mois n'a rien à acheter : l'agent du Live Club le fait lui-même (proposer_changement_formule). Le forfait à 267 € démarre à la fin du mois déjà payé, sans double paiement, et le membre confirme d'un bouton.\n- Le renouvellement garde le prix de l'achat : un forfait de 3 mois acheté à 239 € pendant le Black Friday (du vendredi 27/11 au lundi 30/11) se renouvelle à 239 € ; un forfait acheté à 267 € se renouvelle à 267 €. Le membre reçoit un rappel 5 semaines avant l'échéance, avec le prix du renouvellement et le lien pour ne pas renouveler, puis un autre rappel 1 semaine avant.\n- Un membre qui a payé son forfait de 3 mois à un autre prix, 239 € ou 249 € par exemple, même en dehors des dates d'une promotion : il n'y a rien à corriger. Il garde ce qu'il a acheté, renouvelé à son prix. Tu ne le lui reproches pas et tu ne le lui présentes pas comme une anomalie.\n- Un membre qui dit avoir vu le forfait à un autre prix sur le site de Mélanie (249 € par exemple) : tu restes diplomate et tu ne contestes pas. Tu ne lui envoies aucun lien : tu lui dis de se reconnecter sur le site de Mélanie, https://melaniechart.com, pour retrouver ce lien. Ce n'est ni une promotion officielle ni un code promo, donc tu ne l'appliques pas toi-même.\n- Le forfait de 6 mois n'est pas mis en avant : tu n'en parles pas de toi-même. Si on te le demande, tu ne donnes aucun prix ni aucun lien pour lui : tu proposes de transmettre la question à l'équipe (demander_un_humain).\n- Un membre au mois qui achète quand même le forfait de 3 mois sur le site ne paie pas deux fois : son mensuel s'arrête tout seul à la fin du mois déjà payé, et les jours restants s'ajoutent à son forfait, à condition d'avoir pris le forfait avec le même email que son abonnement au mois, ou avec une autre adresse déjà reliée à son compte. S'il a payé avec une adresse que nous ne connaissons pas, il le dit à l'agent du Live Club, qui passe la main à l'équipe.\n- Un membre au forfait de 3 mois peut demander à l'agent du Live Club de repasser au mois : le changement se fait à la fin de sa période déjà payée, sans remboursement ni double paiement, et il peut l'annuler avant cette date."
      },
      {
        "titre": "Comment y aller",
        "texte": "- S'abonner : https://aoknowledge.com/live-club ou https://melaniechart.com, le site de Mélanie (« meltrade » en haut de page) : deux portes pour la même offre\n- Le bot qui gère l'abonnement : https://t.me/aok_liveclub_bot\n- Changer sa carte bancaire : https://billing.stripe.com/p/login/bJecN48kK4Vc4vr70Sbsc00 (connexion avec l'email du paiement)"
      }
    ],
    "questions": [
      {
        "q": "melaniechart.com, MelTrade et le Live Club : c'est la même chose ?",
        "r": "Oui, c'est le même Live Club. melaniechart.com est le site de Mélanie, et « meltrade » est le nom affiché en haut de ce site. Que tu t'abonnes sur melaniechart.com ou sur aoknowledge.com/live-club, tu rejoins le même Live Club : les mêmes lives, le même groupe Telegram, le même abonnement."
      },
      {
        "q": "Les lives sont toujours aux mêmes heures ?",
        "r": "Non, les horaires ne sont pas fixes : le jour et l'heure changent d'une semaine à l'autre. Chaque live est annoncé à l'avance dans le Telegram du Live Club, dans le sujet Annonce, et son replay est rangé ensuite dans le sujet Replay."
      },
      {
        "q": "Les replays, je les trouve où ?",
        "r": "Dans le Telegram du Live Club, dans le sujet Replay. Seule exception : le live ouvert du jeudi 26/11 avec Brice, Mélanie et Adrien, qui est sur https://masterclass.aoknowledge.com/live-ouvert."
      },
      {
        "q": "Le replay du live du jeudi 26/11 avec Brice, Mélanie et Adrien est disponible ?",
        "r": "Oui, en entier (1 h 46) : https://masterclass.aoknowledge.com/live-ouvert. Tu te connectes avec ton compte AOKnowledge, le même email que sur aoknowledge.com. Il n'est pas dans le sujet Replay du groupe : c'était un live ouvert à tous, où Brice, Mélanie et Adrien présentaient le Live Club."
      },
      {
        "q": "Edgyx est compris dans l'abonnement ?",
        "r": "Non, c'est un abonnement à part. Le lien partenaire et le code LIVECLUB20 donnent 20 % de réduction sur Edgyx."
      },
      {
        "q": "Un dépôt chez votre broker partenaire donne-t-il accès au Live Club ?",
        "r": "Oui. Un dépôt chez notre broker partenaire (RaiseFx aujourd'hui), fait par notre lien, te donne exactement le même Live Club que l'abonnement : le groupe Telegram, les lives et les replays, rien de moins. Une seule condition, pour que le dépôt soit validé : trader tes premiers lots chez le broker dans les 3 semaines qui suivent ton entrée. Pas besoin de risquer ton compte : 2 lots sur le NAS, avec une position tenue 30 secondes, suffisent. Sans ces lots, ton accès au groupe se met en pause jusqu'à ce qu'ils soient faits. Après ton dépôt, l'équipe le vérifie chez le broker et ouvre ton accès : tu reçois l'email « Votre accès au Live Club est ouvert », puis le bot du Live Club te donne le lien du groupe. C'est un accès offert pour une durée, non renouvelable : on te prévient une semaine avant la fin, et pour rester, tu t'abonnes avec la même adresse email. Le montant du dépôt et la durée de l'accès, c'est l'équipe qui te les confirme. Déjà abonné ? Mettre ton abonnement en pause grâce à un dépôt est une autre offre, avec ses propres conditions : le bot du Live Club te les donne."
      },
      {
        "q": "Je peux faire relire mes backtests dans le Live Club ?",
        "r": "Oui, c'est l'endroit prévu pour ça : tu poses tes questions à Mélanie et Brice pendant le temps de questions des lives, et tu partages tes charts dans le groupe Telegram, où les membres échangent sur leur travail."
      }
    ],
    "texte": "Le Live Club. L'abonnement de lives éducatifs animés par Mélanie et Brice, avec le groupe Telegram, les replays, les modules de formation et le Carnet Premium tant que l'abonnement est actif. 99 € par mois, sans engagement. Pas encore membre : le même accès peut être offert pour une durée par un dépôt chez notre broker partenaire.\n\nCe que c'est :\nLe Live Club, c'est l'entraînement sur le marché réel, animé par Mélanie et Brice.\n- Deux à trois lives éducatifs chaque semaine, sur le marché en temps réel ou autour d'un thème, avec un temps de questions à la fin.\n- Les replays : chaque live est rangé dans le Telegram du Live Club, dans le sujet Replay, à revoir quand tu veux.\n- Une exception : le live ouvert du jeudi 26/11, où Brice, Mélanie et Adrien ont présenté le Live Club (ce qu'il y a dedans, les offres, avec une analyse du marché en exemple). Il n'est pas dans le sujet Replay : il se revoit en entier (1 h 46) sur le site des masterclass, https://masterclass.aoknowledge.com/live-ouvert, sous le titre « Le marché en direct, comme dans le Live Club », avec un compte AOKnowledge gratuit (le même email que sur aoknowledge.com).\n- Les modules de l'Académie inclus : https://aoknowledge.com/academie (connecte-toi avec l'email de ton abonnement).\n- Le groupe Telegram du Live Club : l'entraide entre membres, les explications de charts, les projections hebdomadaires Nasdaq et S&P 500. Les messages épinglés du groupe expliquent comment il marche.\n- Le Carnet du Trader et Pilotage en Premium, tant que l'abonnement est actif, et le Journal d'Études.\n\nPour qui :\nPour les traders qui ont déjà les bases et veulent les mettre à l'épreuve du marché du jour. Les lives supposent que les bases soient là.\n\nPrix et accès :\n- 99 € par mois, sans engagement, reconduit chaque mois jusqu'à l'arrêt.\n- L'arrêt prend effet à la fin de la période payée : le groupe reste ouvert jusque-là, puis plus rien n'est prélevé.\n- Une pause de 1 à 6 mois est possible : elle démarre à la fin de la période déjà payée et l'abonnement reprend tout seul ensuite.\n- Une pause peut être interrompue, pour deux raisons : revenir plus tôt (le membre le fait lui-même avec le bot, bouton « Reprendre » : le bot annonce la date et le montant du prochain prélèvement, un clic confirme, et il retrouve le groupe) ou arrêter définitivement (le membre le fait lui-même avec le bot, bouton « Arrêter »).\n- L'abonnement se gère avec le bot Telegram du Live Club : pause, arrêt, accès au groupe, situation de l'abonnement.\n- Pas encore membre : un dépôt chez notre broker partenaire (RaiseFx aujourd'hui), fait par notre lien, ouvre le même Live Club que l'abonnement : groupe Telegram, lives, replays. C'est un accès offert pour une durée, jusqu'à une date, non renouvelable : pour rester ensuite, on s'abonne avec la même adresse email. Une condition : trader ses premiers lots chez le broker dans les 3 semaines qui suivent l'entrée au Live Club. Le montant du dépôt et la durée de l'accès : tu n'en parles pas de toi-même. Si on te les demande, c'est un dépôt de 1 000 € pour 6 mois d'accès, sauf promotion en cours, et l'équipe confirme le tout à l'ouverture de l'accès. Déjà abonné : la pause de l'abonnement par un dépôt est une autre offre, avec ses propres conditions, que donne le bot du Live Club.\n- Edgyx, le journal de trading recommandé, est un abonnement à part, pas compris dans le Live Club.\n- Les conditions : https://aoknowledge.com/live-club/conditions\n- Le forfait de 3 mois : le Live Club se prend aussi en forfait de 3 mois payé d'un coup, à 267 € les 3 mois. C'est le seul forfait mis en avant. C'est une formule, pas une réduction ni un code promo, et il n'y a ni réduction en plus ni code promo. Tu n'en parles pas de toi-même : quand on te demande les forfaits, tu confirmes qu'il existe, à 267 € les 3 mois.\n- Où il s'achète : sur le site de Mélanie, https://melaniechart.com. Tu ne donnes toi-même aucun lien de paiement pour le forfait : tu indiques le site de Mélanie.\n- Un membre au mois qui veut passer au forfait de 3 mois n'a rien à acheter : l'agent du Live Club le fait lui-même (proposer_changement_formule). Le forfait à 267 € démarre à la fin du mois déjà payé, sans double paiement, et le membre confirme d'un bouton.\n- Le renouvellement garde le prix de l'achat : un forfait de 3 mois acheté à 239 € pendant le Black Friday (du vendredi 27/11 au lundi 30/11) se renouvelle à 239 € ; un forfait acheté à 267 € se renouvelle à 267 €. Le membre reçoit un rappel 5 semaines avant l'échéance, avec le prix du renouvellement et le lien pour ne pas renouveler, puis un autre rappel 1 semaine avant.\n- Un membre qui a payé son forfait de 3 mois à un autre prix, 239 € ou 249 € par exemple, même en dehors des dates d'une promotion : il n'y a rien à corriger. Il garde ce qu'il a acheté, renouvelé à son prix. Tu ne le lui reproches pas et tu ne le lui présentes pas comme une anomalie.\n- Un membre qui dit avoir vu le forfait à un autre prix sur le site de Mélanie (249 € par exemple) : tu restes diplomate et tu ne contestes pas. Tu ne lui envoies aucun lien : tu lui dis de se reconnecter sur le site de Mélanie, https://melaniechart.com, pour retrouver ce lien. Ce n'est ni une promotion officielle ni un code promo, donc tu ne l'appliques pas toi-même.\n- Le forfait de 6 mois n'est pas mis en avant : tu n'en parles pas de toi-même. Si on te le demande, tu ne donnes aucun prix ni aucun lien pour lui : tu proposes de transmettre la question à l'équipe (demander_un_humain).\n- Un membre au mois qui achète quand même le forfait de 3 mois sur le site ne paie pas deux fois : son mensuel s'arrête tout seul à la fin du mois déjà payé, et les jours restants s'ajoutent à son forfait, à condition d'avoir pris le forfait avec le même email que son abonnement au mois, ou avec une autre adresse déjà reliée à son compte. S'il a payé avec une adresse que nous ne connaissons pas, il le dit à l'agent du Live Club, qui passe la main à l'équipe.\n- Un membre au forfait de 3 mois peut demander à l'agent du Live Club de repasser au mois : le changement se fait à la fin de sa période déjà payée, sans remboursement ni double paiement, et il peut l'annuler avant cette date.\n\nComment y aller :\n- S'abonner : https://aoknowledge.com/live-club ou https://melaniechart.com, le site de Mélanie (« meltrade » en haut de page) : deux portes pour la même offre\n- Le bot qui gère l'abonnement : https://t.me/aok_liveclub_bot\n- Changer sa carte bancaire : https://billing.stripe.com/p/login/bJecN48kK4Vc4vr70Sbsc00 (connexion avec l'email du paiement)\n\nQuestions fréquentes :\nQ : melaniechart.com, MelTrade et le Live Club : c'est la même chose ?\nR : Oui, c'est le même Live Club. melaniechart.com est le site de Mélanie, et « meltrade » est le nom affiché en haut de ce site. Que tu t'abonnes sur melaniechart.com ou sur aoknowledge.com/live-club, tu rejoins le même Live Club : les mêmes lives, le même groupe Telegram, le même abonnement.\nQ : Les lives sont toujours aux mêmes heures ?\nR : Non, les horaires ne sont pas fixes : le jour et l'heure changent d'une semaine à l'autre. Chaque live est annoncé à l'avance dans le Telegram du Live Club, dans le sujet Annonce, et son replay est rangé ensuite dans le sujet Replay.\nQ : Les replays, je les trouve où ?\nR : Dans le Telegram du Live Club, dans le sujet Replay. Seule exception : le live ouvert du jeudi 26/11 avec Brice, Mélanie et Adrien, qui est sur https://masterclass.aoknowledge.com/live-ouvert.\nQ : Le replay du live du jeudi 26/11 avec Brice, Mélanie et Adrien est disponible ?\nR : Oui, en entier (1 h 46) : https://masterclass.aoknowledge.com/live-ouvert. Tu te connectes avec ton compte AOKnowledge, le même email que sur aoknowledge.com. Il n'est pas dans le sujet Replay du groupe : c'était un live ouvert à tous, où Brice, Mélanie et Adrien présentaient le Live Club.\nQ : Edgyx est compris dans l'abonnement ?\nR : Non, c'est un abonnement à part. Le lien partenaire et le code LIVECLUB20 donnent 20 % de réduction sur Edgyx.\nQ : Un dépôt chez votre broker partenaire donne-t-il accès au Live Club ?\nR : Oui. Un dépôt chez notre broker partenaire (RaiseFx aujourd'hui), fait par notre lien, te donne exactement le même Live Club que l'abonnement : le groupe Telegram, les lives et les replays, rien de moins. Une seule condition, pour que le dépôt soit validé : trader tes premiers lots chez le broker dans les 3 semaines qui suivent ton entrée. Pas besoin de risquer ton compte : 2 lots sur le NAS, avec une position tenue 30 secondes, suffisent. Sans ces lots, ton accès au groupe se met en pause jusqu'à ce qu'ils soient faits. Après ton dépôt, l'équipe le vérifie chez le broker et ouvre ton accès : tu reçois l'email « Votre accès au Live Club est ouvert », puis le bot du Live Club te donne le lien du groupe. C'est un accès offert pour une durée, non renouvelable : on te prévient une semaine avant la fin, et pour rester, tu t'abonnes avec la même adresse email. Le montant du dépôt et la durée de l'accès, c'est l'équipe qui te les confirme. Déjà abonné ? Mettre ton abonnement en pause grâce à un dépôt est une autre offre, avec ses propres conditions : le bot du Live Club te les donne.\nQ : Je peux faire relire mes backtests dans le Live Club ?\nR : Oui, c'est l'endroit prévu pour ça : tu poses tes questions à Mélanie et Brice pendant le temps de questions des lives, et tu partages tes charts dans le groupe Telegram, où les membres échangent sur leur travail."
  },
  {
    "sujet": "masterclass",
    "titre": "Les masterclass",
    "resume": "Les replays gratuits des masterclass sur la psychologie, le risque, l'exécution et l'organisation du trader, sur masterclass.aoknowledge.com, avec un compte AOKnowledge.",
    "motsCles": [
      "masterclass",
      "replay",
      "vidéo",
      "psychologie",
      "perte",
      "stop-loss",
      "risque",
      "gestion des risques",
      "objectifs",
      "compétence",
      "émotion",
      "stress",
      "incertitude",
      "confiance",
      "backtesting",
      "journaling",
      "edge",
      "gratuit"
    ],
    "verifieLe": "2026-11-16",
    "sections": [
      {
        "titre": "Ce que c'est",
        "texte": "Les masterclass sont des sessions complètes, en replay, sur la psychologie, le risque, l'exécution et l'organisation du trader. Les cinq premières, avec leur contenu :\n- Ta Dernière Perte est une Mine d'Or : transformer chaque perte en outil de progression (lire une perte au-delà du chiffre, ton point de bascule entre discipline et impulsion, un journaling qui fait progresser).\n- Transforme tes SL en guide vers le succès : le stop-loss comme un signal, pas une défaite (stop technique ou émotionnel, analyser tes SL pour affiner ton placement).\n- Le Piège du Trader Compétent : pourquoi la compétence seule ne suffit pas (le trader qui sait mais ne performe pas, passer de la compétence à la cohérence).\n- Gestion des Risques : construire un cadre solide pour préserver ton capital (un risque adapté à la taille de ton compte, le sizing de chaque trade, une règle de risque tenable sur le long terme).\n- Comment préparer tes objectifs : Trading 2025 : fixer des objectifs réalistes et structurer ta progression sur l'année.\n\nLes autres replays, sur la même page. Leur résumé n'est pas encore écrit : seul leur titre est connu.\n- Backtesting et Journaling\n- Gérer l'Émotion et le Stress\n- Comment Gérer l'Incertitude\n- Accomplir 1mois de travail en 1 semaine\n- Faut-il maitriser chaque concept\n- Le cumul d'emploi est-il bon pour votre trading\n- Aligne tes objectifs de trading avec ta croissance\n- Le trading comme miroir de ton inconscient\n- Confiance en soi Succès\n- Comment le journaling peut te perdre\n- Avant d'investir dans un projet Financier\n- Jongler entre retrait et croissance de capital\n- C'est quoi un Edge et comment Trouver le tiens ?\n- Explose tous tes objectifs en 2026"
      },
      {
        "titre": "Pour qui",
        "texte": "Pour tout trader, membre ou non."
      },
      {
        "titre": "Prix et accès",
        "texte": "- Accès libre et gratuit.\n- Pour regarder un replay, tu te connectes ou tu crées ton compte AOKnowledge sur le site des masterclass. C'est le même compte que sur aoknowledge.com : utilise le même email."
      },
      {
        "titre": "Comment y aller",
        "texte": "- https://masterclass.aoknowledge.com\n- Toutes les masterclass sont sur cette même page : il n'y a pas d'adresse propre à chacune. Tu choisis la tienne avec le bouton Replays (ou « Voir toutes les masterclasses »).\n- Une exception, avec sa propre adresse : le replay du live ouvert du jeudi 26/11, où Brice, Mélanie et Adrien ont présenté le Live Club (1 h 46, titre « Le marché en direct, comme dans le Live Club ») : https://masterclass.aoknowledge.com/live-ouvert. Il n'est pas dans la liste du bouton Replays."
      }
    ],
    "questions": [
      {
        "q": "Je n'arrive pas à ouvrir un replay.",
        "r": "Le plus souvent, c'est un autre email que celui de ton compte AOKnowledge. Connecte-toi avec le même email que sur le site. Si ça coince encore, l'équipe regarde."
      },
      {
        "q": "Il y a une masterclass sur la gestion du risque ?",
        "r": "Oui : « Gestion des Risques », sur https://masterclass.aoknowledge.com (bouton Replays). Elle est gratuite avec un compte AOKnowledge."
      },
      {
        "q": "Où revoir le live du jeudi 26/11 avec Brice, Mélanie et Adrien ?",
        "r": "Sur https://masterclass.aoknowledge.com/live-ouvert, en entier (1 h 46), avec ton compte AOKnowledge (le même email que sur aoknowledge.com). Ce replay a sa propre adresse : il n'est pas dans la liste du bouton Replays."
      }
    ],
    "texte": "Les masterclass. Les replays gratuits des masterclass sur la psychologie, le risque, l'exécution et l'organisation du trader, sur masterclass.aoknowledge.com, avec un compte AOKnowledge.\n\nCe que c'est :\nLes masterclass sont des sessions complètes, en replay, sur la psychologie, le risque, l'exécution et l'organisation du trader. Les cinq premières, avec leur contenu :\n- Ta Dernière Perte est une Mine d'Or : transformer chaque perte en outil de progression (lire une perte au-delà du chiffre, ton point de bascule entre discipline et impulsion, un journaling qui fait progresser).\n- Transforme tes SL en guide vers le succès : le stop-loss comme un signal, pas une défaite (stop technique ou émotionnel, analyser tes SL pour affiner ton placement).\n- Le Piège du Trader Compétent : pourquoi la compétence seule ne suffit pas (le trader qui sait mais ne performe pas, passer de la compétence à la cohérence).\n- Gestion des Risques : construire un cadre solide pour préserver ton capital (un risque adapté à la taille de ton compte, le sizing de chaque trade, une règle de risque tenable sur le long terme).\n- Comment préparer tes objectifs : Trading 2025 : fixer des objectifs réalistes et structurer ta progression sur l'année.\n\nLes autres replays, sur la même page. Leur résumé n'est pas encore écrit : seul leur titre est connu.\n- Backtesting et Journaling\n- Gérer l'Émotion et le Stress\n- Comment Gérer l'Incertitude\n- Accomplir 1mois de travail en 1 semaine\n- Faut-il maitriser chaque concept\n- Le cumul d'emploi est-il bon pour votre trading\n- Aligne tes objectifs de trading avec ta croissance\n- Le trading comme miroir de ton inconscient\n- Confiance en soi Succès\n- Comment le journaling peut te perdre\n- Avant d'investir dans un projet Financier\n- Jongler entre retrait et croissance de capital\n- C'est quoi un Edge et comment Trouver le tiens ?\n- Explose tous tes objectifs en 2026\n\nPour qui :\nPour tout trader, membre ou non.\n\nPrix et accès :\n- Accès libre et gratuit.\n- Pour regarder un replay, tu te connectes ou tu crées ton compte AOKnowledge sur le site des masterclass. C'est le même compte que sur aoknowledge.com : utilise le même email.\n\nComment y aller :\n- https://masterclass.aoknowledge.com\n- Toutes les masterclass sont sur cette même page : il n'y a pas d'adresse propre à chacune. Tu choisis la tienne avec le bouton Replays (ou « Voir toutes les masterclasses »).\n- Une exception, avec sa propre adresse : le replay du live ouvert du jeudi 26/11, où Brice, Mélanie et Adrien ont présenté le Live Club (1 h 46, titre « Le marché en direct, comme dans le Live Club ») : https://masterclass.aoknowledge.com/live-ouvert. Il n'est pas dans la liste du bouton Replays.\n\nQuestions fréquentes :\nQ : Je n'arrive pas à ouvrir un replay.\nR : Le plus souvent, c'est un autre email que celui de ton compte AOKnowledge. Connecte-toi avec le même email que sur le site. Si ça coince encore, l'équipe regarde.\nQ : Il y a une masterclass sur la gestion du risque ?\nR : Oui : « Gestion des Risques », sur https://masterclass.aoknowledge.com (bouton Replays). Elle est gratuite avec un compte AOKnowledge.\nQ : Où revoir le live du jeudi 26/11 avec Brice, Mélanie et Adrien ?\nR : Sur https://masterclass.aoknowledge.com/live-ouvert, en entier (1 h 46), avec ton compte AOKnowledge (le même email que sur aoknowledge.com). Ce replay a sa propre adresse : il n'est pas dans la liste du bouton Replays."
  },
  {
    "sujet": "pilotage",
    "titre": "Pilotage",
    "resume": "L'app de pilotage financier du trader, qui suit ce que coûtent les comptes de trading et le relie aux finances du mois. Une version Libre à 0 euro, et Premium à 5,99 euros par mois, inclus pour le Live Club (tant que l'abonnement est actif) et le 10% Club (pendant 1 an).",
    "motsCles": [
      "pilotage",
      "finances",
      "budget",
      "prop firm",
      "comptes",
      "challenge",
      "renouvellement",
      "payout",
      "relevés",
      "baromètre",
      "premium",
      "duo",
      "abonnement",
      "lectures intelligentes",
      "coffre"
    ],
    "verifieLe": "2026-10-30",
    "sections": [
      {
        "titre": "Ce que c'est",
        "texte": "Pilotage regarde tes finances liées au trading comme une entreprise regarde les siennes : ce que tu dépenses, ce que tu engages et ce que tu peux te permettre. Il remplace la feuille de calcul AOKnowledge donnée aux élèves. Deux axes :\n- Tes comptes : prop firm ou compte propre, phase de challenge ou de performance, coût d'achat, coût mensuel, prochain renouvellement, activation à prévoir, payouts reçus et résultat net de chaque compte. Une alerte quand les challenges du mois dépassent ton enveloppe trading. En compte propre : capital, risque maximal par trade et par jour, journées notées, part à mettre de côté chaque semaine.\n- Ton baromètre financier : revenus et charges du mois, impôts estimés à mettre de côté, répartition entre vie quotidienne et investissement, et l'import de tes relevés de compte en CSV ou en PDF. Chaque opération lue t'est proposée : rien n'est écrit sans toi.\n\nLes montants par jour de trading que Pilotage affiche sont des repères de pilotage, pas une promesse de résultat."
      },
      {
        "titre": "Pour qui",
        "texte": "Pour le trader qui veut savoir ce que le trading lui coûte vraiment, prop firms, outils et formations compris, et ce qu'il peut engager chaque mois."
      },
      {
        "titre": "Prix et accès",
        "texte": "- Libre : 0 euro. 10 lectures intelligentes par mois, et 25 offertes la première semaine. Une lecture intelligente, c'est un document que Pilotage lit pour toi quand il ne le reconnaît pas tout seul (une facture, un relevé en PDF, une capture).\n- Premium : 5,99 euros par mois ou 57 euros à l'année. 200 lectures intelligentes par mois, les documents longs lus en entier, et un coffre de 2 Go pour garder tes originaux.\n- Premium Duo : 8,99 euros par mois ou 79 euros à l'année. Pilotage Premium et le Carnet du Trader Premium, sur un seul abonnement.\n- Premium est inclus pour les membres du Live Club (tant que l'abonnement est actif) et du 10% Club (pendant 1 an) : rien à payer en plus, connecte-toi avec l'email de ton abonnement ou de ton achat.\n- Arrêter ou modifier un abonnement : « Gérer mon abonnement », dans le menu du compte de Pilotage. Si tu arrêtes, Premium reste ouvert jusqu'à la fin de la période déjà payée.\n- Pilotage est encore jeune : il évolue souvent, et plusieurs modules sont annoncés à venir, sans date promise.\n- Connexion avec ton compte AOKnowledge.\n- Tes données restent pour l'instant dans le navigateur où tu les saisis : changer de navigateur ou vider le cache les fait disparaître. Ton profil qui te suit d'un appareil à l'autre fait partie de ce qui est à venir."
      },
      {
        "titre": "Comment y aller",
        "texte": "- L'app : https://pilotage.aoknowledge.com\n- La présentation : https://aoknowledge.com/library/pilotage"
      }
    ],
    "questions": [
      {
        "q": "Mes chiffres ont disparu.",
        "r": "Pilotage garde tes données dans ton navigateur. Si tu as changé de navigateur ou d'appareil, ou vidé le cache, elles ne sont plus là. Reviens sur le navigateur habituel ; sinon, l'équipe ne peut pas les retrouver sur ses serveurs, puisqu'elles n'y sont pas."
      },
      {
        "q": "Pilotage est gratuit ?",
        "r": "Oui, la version Libre est à 0 euro, avec 10 lectures intelligentes par mois (et 25 offertes la première semaine). Premium, à 5,99 euros par mois ou 57 euros à l'année, passe à 200 lectures, lit les documents longs en entier et garde 2 Go d'originaux. Premium est inclus si tu es au Live Club (tant que l'abonnement est actif) ou au 10% Club (pendant 1 an)."
      },
      {
        "q": "Comment j'arrête mon abonnement Premium ?",
        "r": "Dans Pilotage, ouvre le menu de ton compte, puis « Gérer mon abonnement ». Tu changes de carte, de rythme, ou tu arrêtes. Premium reste ouvert jusqu'à la fin de la période déjà payée."
      },
      {
        "q": "Qu'est-ce qui arrive ensuite ?",
        "r": "La circulation de ton argent sur un écran dédié, le tableau de projection de ton budget, ton profil sur plusieurs appareils, et les règles du compte propre (lots par jour, limite de perte par semaine, capital semaine après semaine). Sans date promise : chaque module entre quand il est prêt."
      }
    ],
    "texte": "Pilotage. L'app de pilotage financier du trader, qui suit ce que coûtent les comptes de trading et le relie aux finances du mois. Une version Libre à 0 euro, et Premium à 5,99 euros par mois, inclus pour le Live Club (tant que l'abonnement est actif) et le 10% Club (pendant 1 an).\n\nCe que c'est :\nPilotage regarde tes finances liées au trading comme une entreprise regarde les siennes : ce que tu dépenses, ce que tu engages et ce que tu peux te permettre. Il remplace la feuille de calcul AOKnowledge donnée aux élèves. Deux axes :\n- Tes comptes : prop firm ou compte propre, phase de challenge ou de performance, coût d'achat, coût mensuel, prochain renouvellement, activation à prévoir, payouts reçus et résultat net de chaque compte. Une alerte quand les challenges du mois dépassent ton enveloppe trading. En compte propre : capital, risque maximal par trade et par jour, journées notées, part à mettre de côté chaque semaine.\n- Ton baromètre financier : revenus et charges du mois, impôts estimés à mettre de côté, répartition entre vie quotidienne et investissement, et l'import de tes relevés de compte en CSV ou en PDF. Chaque opération lue t'est proposée : rien n'est écrit sans toi.\n\nLes montants par jour de trading que Pilotage affiche sont des repères de pilotage, pas une promesse de résultat.\n\nPour qui :\nPour le trader qui veut savoir ce que le trading lui coûte vraiment, prop firms, outils et formations compris, et ce qu'il peut engager chaque mois.\n\nPrix et accès :\n- Libre : 0 euro. 10 lectures intelligentes par mois, et 25 offertes la première semaine. Une lecture intelligente, c'est un document que Pilotage lit pour toi quand il ne le reconnaît pas tout seul (une facture, un relevé en PDF, une capture).\n- Premium : 5,99 euros par mois ou 57 euros à l'année. 200 lectures intelligentes par mois, les documents longs lus en entier, et un coffre de 2 Go pour garder tes originaux.\n- Premium Duo : 8,99 euros par mois ou 79 euros à l'année. Pilotage Premium et le Carnet du Trader Premium, sur un seul abonnement.\n- Premium est inclus pour les membres du Live Club (tant que l'abonnement est actif) et du 10% Club (pendant 1 an) : rien à payer en plus, connecte-toi avec l'email de ton abonnement ou de ton achat.\n- Arrêter ou modifier un abonnement : « Gérer mon abonnement », dans le menu du compte de Pilotage. Si tu arrêtes, Premium reste ouvert jusqu'à la fin de la période déjà payée.\n- Pilotage est encore jeune : il évolue souvent, et plusieurs modules sont annoncés à venir, sans date promise.\n- Connexion avec ton compte AOKnowledge.\n- Tes données restent pour l'instant dans le navigateur où tu les saisis : changer de navigateur ou vider le cache les fait disparaître. Ton profil qui te suit d'un appareil à l'autre fait partie de ce qui est à venir.\n\nComment y aller :\n- L'app : https://pilotage.aoknowledge.com\n- La présentation : https://aoknowledge.com/library/pilotage\n\nQuestions fréquentes :\nQ : Mes chiffres ont disparu.\nR : Pilotage garde tes données dans ton navigateur. Si tu as changé de navigateur ou d'appareil, ou vidé le cache, elles ne sont plus là. Reviens sur le navigateur habituel ; sinon, l'équipe ne peut pas les retrouver sur ses serveurs, puisqu'elles n'y sont pas.\nQ : Pilotage est gratuit ?\nR : Oui, la version Libre est à 0 euro, avec 10 lectures intelligentes par mois (et 25 offertes la première semaine). Premium, à 5,99 euros par mois ou 57 euros à l'année, passe à 200 lectures, lit les documents longs en entier et garde 2 Go d'originaux. Premium est inclus si tu es au Live Club (tant que l'abonnement est actif) ou au 10% Club (pendant 1 an).\nQ : Comment j'arrête mon abonnement Premium ?\nR : Dans Pilotage, ouvre le menu de ton compte, puis « Gérer mon abonnement ». Tu changes de carte, de rythme, ou tu arrêtes. Premium reste ouvert jusqu'à la fin de la période déjà payée.\nQ : Qu'est-ce qui arrive ensuite ?\nR : La circulation de ton argent sur un écran dédié, le tableau de projection de ton budget, ton profil sur plusieurs appareils, et les règles du compte propre (lots par jour, limite de perte par semaine, capital semaine après semaine). Sans date promise : chaque module entre quand il est prêt."
  },
  {
    "sujet": "ressources-gratuites",
    "titre": "Les ressources gratuites",
    "resume": "La bibliothèque, le workbook de 83 pages, le blog, la newsletter, le podcast Trading Edge Club, la chaîne YouTube et les masterclass.",
    "motsCles": [
      "gratuit",
      "bibliothèque",
      "workbook",
      "pdf",
      "blog",
      "articles",
      "newsletter",
      "podcast",
      "trading edge club",
      "youtube",
      "quiz"
    ],
    "verifieLe": "2026-10-18",
    "sections": [
      {
        "titre": "Ce que c'est",
        "texte": "Ce qu'AOKnowledge met à disposition gratuitement :\n- La bibliothèque : les outils et les ressources, au même endroit.\n- Le workbook « De la compréhension à l'exécution » : un PDF de 83 pages en huit étapes, des bases du marché à la gestion du risque, avec des exercices. Il s'envoie par email.\n- Le blog : des articles Smart Money et ICT, de psychologie et de discipline du trading.\n- La newsletter AOKnowledge.\n- Le podcast Trading Edge Club, sur Spotify et Apple Podcasts.\n- La chaîne YouTube de Brice.\n- Les masterclass en replay, avec un compte."
      },
      {
        "titre": "Pour qui",
        "texte": "Pour tout trader, et pour qui veut découvrir la façon de travailler d'AOKnowledge avant de s'engager."
      },
      {
        "titre": "Prix et accès",
        "texte": "Gratuit. Le workbook demande ton email pour te l'envoyer ; les masterclass demandent un compte AOKnowledge."
      },
      {
        "titre": "Comment y aller",
        "texte": "- La bibliothèque : https://aoknowledge.com/library\n- Le workbook : https://aoknowledge.com/library/workbooks\n- Le blog : https://aoknowledge.com/blog\n- La newsletter : https://aoknowledge.com/newsletter\n- Le podcast : https://aoknowledge.com/podcast, sur Spotify https://open.spotify.com/show/033uUTFunwByY1Dl1ppng4 et sur Apple Podcasts https://podcasts.apple.com/fr/podcast/trading-edge-club/id1896899847\n- YouTube : https://youtube.com/@BriceDlb\n- Les masterclass : https://masterclass.aoknowledge.com"
      }
    ],
    "questions": [
      {
        "q": "Par où commencer si je débute ?",
        "r": "Le workbook gratuit donne les huit étapes, et le blog et le podcast montrent la façon de travailler d'AOKnowledge. Sur l'académie, Novice en trading est gratuit avec un compte."
      }
    ],
    "texte": "Les ressources gratuites. La bibliothèque, le workbook de 83 pages, le blog, la newsletter, le podcast Trading Edge Club, la chaîne YouTube et les masterclass.\n\nCe que c'est :\nCe qu'AOKnowledge met à disposition gratuitement :\n- La bibliothèque : les outils et les ressources, au même endroit.\n- Le workbook « De la compréhension à l'exécution » : un PDF de 83 pages en huit étapes, des bases du marché à la gestion du risque, avec des exercices. Il s'envoie par email.\n- Le blog : des articles Smart Money et ICT, de psychologie et de discipline du trading.\n- La newsletter AOKnowledge.\n- Le podcast Trading Edge Club, sur Spotify et Apple Podcasts.\n- La chaîne YouTube de Brice.\n- Les masterclass en replay, avec un compte.\n\nPour qui :\nPour tout trader, et pour qui veut découvrir la façon de travailler d'AOKnowledge avant de s'engager.\n\nPrix et accès :\nGratuit. Le workbook demande ton email pour te l'envoyer ; les masterclass demandent un compte AOKnowledge.\n\nComment y aller :\n- La bibliothèque : https://aoknowledge.com/library\n- Le workbook : https://aoknowledge.com/library/workbooks\n- Le blog : https://aoknowledge.com/blog\n- La newsletter : https://aoknowledge.com/newsletter\n- Le podcast : https://aoknowledge.com/podcast, sur Spotify https://open.spotify.com/show/033uUTFunwByY1Dl1ppng4 et sur Apple Podcasts https://podcasts.apple.com/fr/podcast/trading-edge-club/id1896899847\n- YouTube : https://youtube.com/@BriceDlb\n- Les masterclass : https://masterclass.aoknowledge.com\n\nQuestions fréquentes :\nQ : Par où commencer si je débute ?\nR : Le workbook gratuit donne les huit étapes, et le blog et le podcast montrent la façon de travailler d'AOKnowledge. Sur l'académie, Novice en trading est gratuit avec un compte."
  }
]

/** Une masterclass, lue dans sites/Masterclass/src/data/masterclasses.ts. */
export type MasterclassConnue = {
  id: string
  titre: string
  description: string
  pointsCles: readonly string[]
  /** Le site n'a qu'une page : la meme adresse pour toutes. */
  url: string
}

export const MASTERCLASSES: readonly MasterclassConnue[] = [
  {
    "id": "perte",
    "titre": "Ta Dernière Perte est une Mine d'Or",
    "description": "Transforme chaque perte en outil de progression",
    "pointsCles": [
      "Lire réellement une perte au-delà du simple chiffre",
      "Identifier ton point de bascule entre discipline et impulsion",
      "Comprendre le Fonctionnement Intégral : technique, psychologie, comportement",
      "Structurer un journaling utile qui fait vraiment progresser"
    ],
    "url": "https://masterclass.aoknowledge.com"
  },
  {
    "id": "sl",
    "titre": "Transforme tes SL en guide vers le succès",
    "description": "Comprendre le stop-loss comme un signal, pas une défaite",
    "pointsCles": [
      "Distinguer le stop technique du stop émotionnel",
      "Utiliser chaque sortie comme une information exploitable",
      "Analyser tes SL pour affiner ton placement et ta stratégie",
      "Sortir de la logique \"gagner/perdre\" pour entrer dans la logique de progression"
    ],
    "url": "https://masterclass.aoknowledge.com"
  },
  {
    "id": "piege",
    "titre": "Le Piège du Trader Compétent",
    "description": "Pourquoi la compétence seule ne suffit pas",
    "pointsCles": [
      "Identifier le paradoxe du trader qui sait mais ne performe pas",
      "Comprendre pourquoi la maîtrise technique peut devenir un frein",
      "Les comportements inconscients qui sabotent l'exécution malgré le savoir",
      "Le passage de la compétence à la cohérence"
    ],
    "url": "https://masterclass.aoknowledge.com"
  },
  {
    "id": "risques",
    "titre": "Gestion des Risques",
    "description": "Construire un cadre solide pour préserver ton capital",
    "pointsCles": [
      "Définir un cadre de risque adapté à la taille de ton compte",
      "Calculer le sizing optimal pour chaque trade",
      "Éviter les erreurs classiques qui détruisent les comptes en bonne santé",
      "Construire une règle de risque que tu peux tenir sur le long terme"
    ],
    "url": "https://masterclass.aoknowledge.com"
  },
  {
    "id": "objectifs",
    "titre": "Comment préparer tes objectifs : Trading 2025",
    "description": "Fixer des objectifs réalistes et structurer ta progression",
    "pointsCles": [
      "Fixer des objectifs de performance réalistes et mesurables",
      "Éviter les pièges des objectifs financiers à court terme",
      "Structurer ta progression sur une vision annuelle cohérente",
      "Aligner tes objectifs avec ton niveau et ta psychologie de trader"
    ],
    "url": "https://masterclass.aoknowledge.com"
  },
  {
    "id": "backtesting",
    "titre": "Backtesting et Journaling",
    "description": "",
    "pointsCles": [],
    "url": "https://masterclass.aoknowledge.com"
  },
  {
    "id": "emotion-stress",
    "titre": "Gérer l'Émotion et le Stress",
    "description": "",
    "pointsCles": [],
    "url": "https://masterclass.aoknowledge.com"
  },
  {
    "id": "incertitude",
    "titre": "Comment Gérer l'Incertitude",
    "description": "",
    "pointsCles": [],
    "url": "https://masterclass.aoknowledge.com"
  },
  {
    "id": "un-mois-en-une-semaine",
    "titre": "Accomplir 1mois de travail en 1 semaine",
    "description": "",
    "pointsCles": [],
    "url": "https://masterclass.aoknowledge.com"
  },
  {
    "id": "maitriser-chaque-concept",
    "titre": "Faut-il maitriser chaque concept",
    "description": "",
    "pointsCles": [],
    "url": "https://masterclass.aoknowledge.com"
  },
  {
    "id": "cumul-emploi",
    "titre": "Le cumul d'emploi est-il bon pour votre trading",
    "description": "",
    "pointsCles": [],
    "url": "https://masterclass.aoknowledge.com"
  },
  {
    "id": "aligne-objectifs",
    "titre": "Aligne tes objectifs de trading avec ta croissance",
    "description": "",
    "pointsCles": [],
    "url": "https://masterclass.aoknowledge.com"
  },
  {
    "id": "miroir-inconscient",
    "titre": "Le trading comme miroir de ton inconscient",
    "description": "",
    "pointsCles": [],
    "url": "https://masterclass.aoknowledge.com"
  },
  {
    "id": "confiance-en-soi",
    "titre": "Confiance en soi Succès",
    "description": "",
    "pointsCles": [],
    "url": "https://masterclass.aoknowledge.com"
  },
  {
    "id": "journaling-perdre",
    "titre": "Comment le journaling peut te perdre",
    "description": "",
    "pointsCles": [],
    "url": "https://masterclass.aoknowledge.com"
  },
  {
    "id": "avant-investir",
    "titre": "Avant d'investir dans un projet Financier",
    "description": "",
    "pointsCles": [],
    "url": "https://masterclass.aoknowledge.com"
  },
  {
    "id": "retrait-croissance",
    "titre": "Jongler entre retrait et croissance de capital",
    "description": "",
    "pointsCles": [],
    "url": "https://masterclass.aoknowledge.com"
  },
  {
    "id": "edge",
    "titre": "C'est quoi un Edge et comment Trouver le tiens ?",
    "description": "",
    "pointsCles": [],
    "url": "https://masterclass.aoknowledge.com"
  },
  {
    "id": "preparer-2026",
    "titre": "Explose tous tes objectifs en 2026",
    "description": "",
    "pointsCles": [],
    "url": "https://masterclass.aoknowledge.com"
  }
]
