# Brief : fiches des contenus de Mélanie pour l'assistant du Live Club

Contexte : Mélanie (coach de trading du Live Club AOKnowledge, méthodes ICT, macro, breaker) publie des PDF et des vidéos dans le groupe Telegram du Live Club. L'assistant IA du Live Club va répondre aux membres « ce que Mélanie explique sur X » en lisant UNIQUEMENT les fiches que tu écris. Une fiche fausse = l'assistant dit quelque chose de faux au nom de Mélanie. La fidélité passe avant tout.

## Ce que tu fais

Pour chaque contenu qu'on te donne (id, titre du fichier, sujet du groupe, date, chemin du texte), lis le texte EN ENTIER (texte extrait d'un PDF, ou transcription automatique d'une vidéo avec minutage [mm:ss]) et écris UNE fiche Markdown dans le dossier `C:\Users\iGamer-EPIC\AppData\Local\Temp\claude\s\718406498045\scratchpad\fiches\` sous le nom `<id>.md`.

Format EXACT (le générateur refuse le reste) :

```
---
titre: <titre lisible en français, d'après le contenu, pas le nom de fichier brut>
type: pdf            (ou video)
sujet: <sujet du groupe, recopié tel qu'on te le donne>
date: <AAAA-MM-JJ donnée>
pages: <nombre, pour un PDF>            (omettre pour une vidéo)
duree: <N min, pour une vidéo>          (omettre pour un PDF)
lien: <lien donné>
mots: <8 à 15 mots-clés séparés par des virgules : notions traitées, avec leur nom anglais ET français quand les deux existent, et les abréviations (OB, FVG, SMT, HTF, LTF...)>
source: <chemin relatif donné, ex. pdf/36.txt>
---
## Résumé
<un paragraphe de 500 à 1 100 signes : de quoi parle le contenu, ce que Mélanie y enseigne, dans l'ordre du contenu.>

## Points clés
- (p. N) <une idée précise, telle que le texte la dit>        (PDF : page)
- [mm:ss] <une idée précise, telle qu'elle la dit>           (vidéo : minutage)
```

6 à 12 points clés (15 au plus pour un long contenu). Chacun doit être vérifiable à la page ou au minutage indiqué.

## Règles de fidélité (non négociables)

1. Rien qui ne soit dans le texte. Pas de définition « classique » ajoutée de ta connaissance d'ICT ou du trading. Si le texte est flou ou incomplet, reste flou ou n'en parle pas.
2. Chiffres, heures, ratios, noms de sessions, horaires de macro : recopiés exactement, avec le fuseau tel qu'il est écrit. En cas de doute de transcription (whisper se trompe sur les termes anglais : « brick » pour breaker, « turtle soupe », « FVG » mal écrit...), corrige seulement l'orthographe évidente d'un terme de trading ; ne devine jamais un chiffre.
3. Attribution honnête : si le PDF dit lui-même qu'il reprend ou traduit un autre auteur (ICT, Michael Huddleston, un mentorat), le résumé le dit (« PDF publié par Mélanie, qui reprend... »). Sinon, « Mélanie explique... ».
4. Aucun conseil de trading à la place du contenu : décris ce qui est enseigné, pas « il faut acheter ».
5. Texte brut français : aucun tiret long (—) ni demi-cadratin (–), aucun gras (**), pas d'astérisque. Deux-points ou virgules à la place.
6. Un PDF dont le texte extrait est très pauvre (pages surtout en images) : fiche plus courte, résumé qui dit « surtout des schémas et graphiques ; texte : ... », et seulement ce que le texte montre.
7. Une vidéo sans contenu de cours (bruit, test, quelques secondes) : écris quand même la fiche, honnête et courte, avec un seul point.

## Ce que tu rends

Un compte rendu court : les fiches écrites (id, titre), et pour chacune ce qui t'a paru douteux dans le texte source (passages illisibles, termes incertains). Ne modifie rien d'autre que le dossier fiches.
