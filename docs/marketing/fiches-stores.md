# Fiches App Store et Google Play (v4, #770 ; v3 : #473 ; v2 : #208)

Textes prêts à coller dans App Store Connect et la Play Console, en français puis en anglais. Version 4, mise à jour le 26/12/2026 (#770), captures comprises ; v3 du 08/10/2026 (#473, captures #501), v2 du 28/09/2026 (#208), v1 : #112. Ces fiches décrivent uniquement ce qui existe dans les applications iOS et Android de `main` à cette date (`docs/ops/stores.md`).

## Ce qui a changé depuis la v1

| v1 (27/09) | v2 (28/09) | Preuve dans le dépôt |
|---|---|---|
| « Des leçons animées » | 7 leçons où tu poses ta pierre dès le premier écran | `content/lessons.fr.js` (l1 à l7), #177, #198, `e2e/apprendre.spec.ts` |
| « 74 problèmes vérifiés en paliers » | Plus de 100 problèmes prouvés, sans fin visible | 117 dans `ALL_PUZZLES` (`src/content/puzzles.ts` et `src/content/lots/`), un test de preuve par lot, #147, `e2e/problemes-sans-fin.spec.ts` |
| « Chaque coup reçoit une note » | La revue s'ouvre sur le moment clé, dit combien de points il a coûté et propose de rejouer ce coup ; pas de faux compliment | #186, `e2e/revue.spec.ts` |
| (rien) | Première victoire possible : komi de 0,5 annoncé pour les 3 premières parties | #160, `src/app/equilibrage.ts`, `e2e/premiere-victoire.spec.ts` |
| « Grandes cibles, mouvements réduits » | Plus : partie jouable au clavier avec annonces pour lecteur d'écran, zoom 200 % | #116, #121, `e2e/clavier.spec.ts`, `e2e/zoom.spec.ts` |
| Série protégée pour un compte | Série dès le premier jour, même sans compte, avec gel | #161, `src/app/gelAppareil.ts` |

## Ce qui a changé en v3 (08/10/2026, #473)

Les faits de la v2 étaient dépassés. Chiffres recomptés dans le dépôt le 08/10/2026 :

| v2 (28/09) | v3 (08/10) | Preuve dans le dépôt |
|---|---|---|
| 7 leçons | 35 leçons en 6 chapitres, sur 9 × 9, 13 × 13 et 19 × 19 | `content/lessons.fr.js` (l1 à l36, sans l28), `src/content/lessons.en.test.ts` |
| « Plus de 100 problèmes » | Plus de 200 problèmes prouvés (231), classés par thème | `ALL_PUZZLES` (231, autant que la table `puzzles`), #471 |
| « Tu joues sans créer de compte » | **Faux depuis #343** : sans compte, 3 parties d'essai, les leçons 1 à 3 et le Go du jour ; ensuite un compte gratuit | `creer.raison.parties`, #343 |
| (rien) | Mochi coach en partie, révisions espacées des erreurs, Rush de 3 minutes | #470, #469, `course.*` |
| Parties en ligne « pas encore » | Parties avec tes amis par un lien, 3 jours par coup (le direct existe, non mis en avant) | #81, #359, #440 |
| Fiche anglaise « pas avant l'interface » | Interface, leçons, problèmes, e-mails et rappels en anglais | #473, `src/content/anglais-complet.test.ts` |

## Ce qui a changé en v4 (26/12/2026, #770)

| v3 (08/10) | v4 (26/12) | Preuve dans le dépôt |
|---|---|---|
| 35 leçons, 6 chapitres | 55 leçons, 7 chapitres : on écrit « plus de 50 » | `LESSONS` et `CHAPITRES`, `content/lessons.fr.js` |
| Plus de 200 problèmes (231) | 296 : on écrit « plus de 250 » | `ALL_PUZZLES` |
| 3 parties d'essai sans compte | Contre l'ordi : sans compte et sans limite | #756, #759 |
| Première partie contre Pomme | « Jamais joué » : trois gestes, capture 5 × 5, 7 × 7, partie de découverte ; Pomme ensuite | #740, #748 |
| (rien) | Pomme, Caillou et Bambou montent par paliers ; ton plus beau coup rejoué ; prise possible signalée | #747, #762, #769, #763, #766 |
| « Hors ligne une fois l'IA téléchargée » | KataGo est livré dans l'application | #768 |
| (rien) | Rappel du Go du jour sur le téléphone, sans compte | #770 |

## Limites de caractères (vérifiées le 27/09/2026)

| Champ | App Store | Google Play |
|---|---|---|
| Nom / titre | 30 | 30 |
| Sous-titre | 30 | (n'existe pas) |
| Texte promotionnel | 170 (modifiable sans mise à jour) | (n'existe pas) |
| Description courte | (n'existe pas) | 80 |
| Description longue | 4 000 | 4 000 |
| Mots-clés | 100, séparés par des virgules, sans espace | (pas de champ : Google lit le titre et les descriptions) |
| Nouveautés | 4 000 | 500 |

Sources : [AppStyle, limites 2026](https://www.appstyle.dev/blog/app-store-character-limits/), [AppLaunchFlow, référence 2026](https://www.applaunchflow.com/blog/app-store-metadata-character-limits-2026), [Aide Play Console](https://support.google.com/googleplay/android-developer/answer/13393723?hl=en).

Chaque texte indique son nombre de caractères (espaces compris), compté par script.

## Règles d'écriture

- Tutoiement, phrases courtes, chaleureux (charte, CLAUDE.md règle 5). Anglais : termes du glossaire `docs/localisation/glossaire.md` (*Puzzles*, *Daily Go*, *streak*, *freeze*, *Game review*, *Who's ahead?*).
- Aucune promesse que l'app ne tient pas. Pas de « n° 1 », « meilleure app », « le plus fort ». Aucun nom de concurrent (Apple le refuse aussi).
- Aucun chiffre inventé. Les seuls chiffres sont comptés dans le dépôt : plus de 50 leçons (55 aujourd'hui), plus de 250 problèmes (296 aujourd'hui ; des seuils, pour ne pas changer la fiche à chaque lot), 9 adversaires, komi de 0,5 pour 3 parties, zoom 200 %. Pas de nombre de joueurs, pas de note, pas d'avis tant qu'ils n'existent pas.
- « Hors ligne » : vrai dans l'application dès l'installation, pour jouer contre l'ordi. Sur le site, seulement une fois l'IA téléchargée.
- « Gratuit » : vrai aujourd'hui. On n'écrit pas « toujours gratuit » : un Premium est à l'étude (charte).
- Ce que l'on ne dit pas encore : Premium, cote affichée comme argument, « jouer contre des inconnus » en avant (le direct existe, mais dépend du nombre de joueurs en ligne).
- Le compte : ne jamais écrire « sans compte » tout court. On dit ce qui est ouvert sans compte : jouer contre l'ordi sans limite, les leçons 1 à 3, le Go du jour.
- « À toi de jouer » : les notifications de tour n'existent pas encore dans l'application. Ne pas les annoncer.

---

# Français

## Nom et sous-titre

L'appli s'appelle **Mochi Go** (#416) ; site : https://mochi-go.app. URL de la politique de confidentialité à donner aux stores : https://mochi-go.app/confidentialite.

| Champ | Texte | Car. |
|---|---|---|
| Nom (Apple et Google) | Mochi Go : apprendre le go | 26 |
| Sous-titre (Apple) | Leçons jouables et IA gratuite | 30 |
| Texte promotionnel (Apple) | Plus de 50 leçons où tu joues dès le premier écran. Plus de 250 problèmes prouvés. Et Mochi qui t'explique tes coups pendant la partie. | 135 |

Variante de sous-titre à tester (Product Page Optimization) : « Le jeu de go, pas à pas » (23, sous-titre v1).

## Catégorie

- App Store : **Jeux**, sous-catégories **Stratégie** (principale) et **Société** (secondaire).
- Google Play : **Jeux > Société**. Balises : Stratégie, Réflexion, Jeu de plateau, Un joueur, Hors ligne.
- Classification d'âge : 4+ (Apple), PEGI 3 (Google). Aucun achat intégré à déclarer en 1.0.

## Description courte (Google Play)

> Apprends le go en jouant : 50+ leçons, 250+ problèmes, une IA forte. Sans pub.

(78 caractères)

## Mots-clés (App Store)

```
baduk,weiqi,igo,goban,échecs,stratégie,plateau,réflexion,tsumego,règles,débutant,katago,IA,problème
```

(99 caractères.) On ne répète ni « go », ni « jeu », ni « apprendre », ni « leçon » : ils sont déjà indexés par le nom et le sous-titre. « débutant » remplace « apprendre » (v1), en double avec le nom. Pas de pluriel en double : Apple rapproche singulier et pluriel.

## Description longue

```
Le go se joue depuis plus de 2 500 ans. Les règles s'apprennent en quelques minutes. Ici, tu les découvres en jouant.

JAMAIS JOUÉ ? TU JOUES TOUT DE SUITE
Trois gestes, puis une petite partie de capture sur un plateau 5 × 5, puis 7 × 7. Mochi, le chat, t'explique chaque règle au moment où tu en as besoin. Pas de page à lire, pas de compte à créer.

DES ADVERSAIRES QUI ATTENDENT QUE TU PROGRESSES
Pomme débute comme toi. Caillou et Bambou montent par paliers, au fil de tes parties. Pour tes 3 premières parties, le komi (les points donnés à Blanc, qui joue en second) est de 0,5 au lieu de 6,5. Ils sont 9 en tout, jusqu'à Sensei (1 dan), chacun avec son portrait et son caractère.

MOCHI T'ACCOMPAGNE EN PARTIE
Un groupe en danger, une prise possible, une occasion manquée : Mochi te le signale. Il ne joue jamais à ta place, et tu peux le faire taire. À la fin, tu revois ton plus beau coup, même si tu as perdu.

PLUS DE 50 LEÇONS
Les bases, l'ouverture, capturer et sauver, la vie et la mort, la fin de partie, la forme, les ouvertures célèbres. Tu poses ta pierre et tu vois ce qui se passe. Chaque mot du go (atari, ko, komi) est expliqué la première fois qu'il apparaît.

PLUS DE 250 PROBLÈMES, PAR THÈME
Capture, sauver, vie et mort, relier et couper, fin de partie, tesuji. Chaque solution est prouvée contre toutes les défenses : si ta réponse est bonne, elle marche vraiment. Tes erreurs reviennent au bon moment, pour que ça reste.

LE GO DU JOUR ET TA SÉRIE
Un nouveau problème chaque jour. Partage ton résultat sans dévoiler la réponse. Un rappel par jour si tu le veux, jamais la nuit. Un jour manqué ? Un gel peut protéger ta série.

UNE IA FORTE, SUR TON TÉLÉPHONE
Les adversaires les plus forts sont joués par KataGo, une IA de go open source. Elle est livrée avec l'appli et tourne sur ton téléphone, même hors ligne.

UNE REVUE HONNÊTE
La revue va droit au moment clé : le coup qui t'a coûté le plus, avec les points perdus. Rejoue-le depuis cette position. Pas de faux compliment.

TES AMIS, À TON RYTHME
Défie un ami par un lien : 3 jours par coup, chacun joue quand il peut.

POUR TOUT LE MONDE
- Gratuit et sans publicité.
- Contre l'ordi : sans compte et sans limite. Les 3 premières leçons et le Go du jour aussi. Un compte gratuit ouvre le reste et garde ta progression.
- Annonces pour lecteur d'écran, zoom à 200 %.
- Mode sombre et mode clair, grandes cibles tactiles, mouvements réduits respectés.
- En français et en anglais.

Tu joues aux échecs ou aux jeux de société ? Pose ta première pierre.
```

(2 532 caractères, sur 4 000.)

## Les 6 captures d'écran (v4, #770)

Refaites le 26/12/2026 : mêmes écrans, légendes 1, 3 et 4 à jour. Depuis la version 3 du 08/10/2026 (#501) : nouvel ordre (les atouts de l'app, du premier geste au jeu entre amis), français **et** anglais, et les formats exigés aujourd'hui par chaque store. Remplace les captures v2 (#208), qui étaient en 1290 × 2796 seulement : Google Play les refuse (côté long plus de 2 fois le côté court).

### Ordre et légendes

Chaque capture est l'écran réel de l'app (390 × 844 à ×3, mode sombre Encre), posé sous sa légende sur le fond encre avec le filet jade. Chaque légende est vérifiée dans le code.

| # | Fichier | Écran montré | Légende FR | Légende EN | Preuve dans le dépôt |
|---|---|---|---|---|---|
| 1 | `01-pomme.jpg` | Première partie contre Pomme (20 kyu), 4 coups joués : « Pomme joue D6. À toi. » | Joue dès la première minute | Play in your very first minute | « Jamais joué » pose sa première pierre dans l'introduction (`src/app/IntroRegles.tsx`, #740) ; « Je sais jouer » trouve un seul bouton, « Joue ta première partie contre Pomme » (`accueil.cta.premiereNom`, `e2e/accueil-une-action.spec.ts`, `e2e/premieres-minutes.spec.ts`) |
| 2 | `02-coach.jpg` | Mochi signale une prise ratée en E4 et montre le point sur le plateau | Mochi t'aide pendant la partie | Mochi coaches you as you play | Coach actif par défaut pendant les 10 premières parties (`PARTIES_AVEC_COACH`, `src/app/coach.ts`, #470, `e2e/coach-mochi.spec.ts`) |
| 3 | `03-lecons.jpg` | Leçon 1 : la pierre posée, ses 4 libertés s'allument, Mochi explique | Plus de 50 leçons à jouer, pas à lire | Over 50 lessons to play, not to read | 55 leçons (`LESSONS`, `content/lessons.fr.js`) |
| 4 | `04-problemes.jpg` | Écran « Par thème » : Capture, Sauver, Vie et mort, Relier et couper, Finir la partie, Tesuji | Plus de 250 problèmes, par thème | Over 250 puzzles, by theme | 296 problèmes dans `ALL_PUZZLES` (`src/content/puzzles.ts` et `src/content/lots/`), séries par thème #471 (`e2e/problemes-par-theme.spec.ts`) |
| 5 | `05-revue.jpg` | Revue d'une partie : « D6 est un coup manqué », les points perdus, et le bon coup (E3, la pierre verte) ; « Rejoue cette erreur » | La revue t'explique tes coups | A review that explains your moves | Revue v3 #405, parcours des coups clés expliqués (`src/app/Revue.tsx`, `e2e/revue-bilan.spec.ts`) |
| 6 | `06-ami.jpg` | Partie avec une amie (Lea) par un lien : « À toi de jouer. Il te reste 2 jours et 1 h. » | Défie un ami par un lien | Challenge a friend with a link | Défi par lien #81, 3 jours par coup (`defi.etat.aToi`, `e2e/defi-ami.spec.ts`, `e2e/defi-partie-v3.spec.ts`) |

Pourquoi cet ordre : dans les résultats de recherche, seules les 3 premières captures se voient. Elles disent ce que la charte promet (« apprendre en jouant ») dans l'ordre où le joueur le vit : il joue tout de suite, Mochi l'aide pendant la partie, puis il apprend avec les leçons et les problèmes ; la revue et le jeu entre amis le font revenir. Les légendes reprennent les titres des descriptions longues (« Mochi t'accompagne en partie », « Plus de 250 problèmes, par thème », « Défie un ami par un lien »). Elles font 5 à 9 mots, sur 2 lignes au plus (le script le vérifie).

Mise en scène, sans rien inventer : chaque écran sort de l'app (build de test `VITE_E2E=1`). Pour qu'il soit le même à chaque génération, les coups de Pomme sont écrits d'avance (`window.__coupsOrdi`), la revue porte sur une partie fixe avec une analyse figée (`e2e/revueFactice.ts`), et la partie entre amis passe par le Supabase simulé des tests (`e2e/fauxSupabase.ts`). Le pseudo de l’amie (Lea) est fictif.

À signaler à l'équipe revue (vu en préparant la capture 5) : à 390 × 844, dans le parcours des coups clés, le bouton « Suivant », collé au bas de l'écran, cache en partie « Rejoue cette erreur » tant qu'on n'a pas fait défiler la page. La capture est prise après un léger défilement (titre « Revoir ma partie » en haut), où les deux boutons se lisent.

### Formats (vérifiés le 08/10/2026)

| Store | Dossier | Taille | Règle de la console |
|---|---|---|---|
| App Store, iPhone 6,9 pouces | `docs/marketing/captures-stores/{fr,en}/iphone-6.9/` | 1320 × 2868, JPEG | « iPhone with Dynamic Island (large display) » : 1260 × 2736, 1290 × 2796 ou 1320 × 2868. App Store Connect réduit ces images pour les autres tailles d'iPhone si l'interface est la même. 1 à 10 captures par taille, JPEG ou PNG sans transparence. |
| App Store, iPhone 6,3 pouces (facultatif) | hors dépôt, à générer (voir plus bas) | 1206 × 2622, JPEG | « iPhone with Dynamic Island (medium display) » : 1179 × 2556 ou 1206 × 2622. La page d'Apple la dit requise, mais aussi tirée du 6,9 pouces s'il manque. Si la console la réclame, la générer. |
| Google Play, téléphone | `docs/marketing/captures-stores/{fr,en}/play/` | 1080 × 1920 (9:16), JPEG | Côtés de 320 à 3 840 px, côté long au plus 2 fois le côté court, JPEG ou PNG 24 bits, 8 Mo maximum, 2 à 8 captures. Pour les jeux, au moins 3 captures 9:16 d'au moins 1080 × 1920 pour être éligible aux recommandations. Google déconseille les cadres d'appareil : la version Play montre l'écran seul, aux coins arrondis. |

Sources : [Apple, Screenshot specifications](https://developer.apple.com/help/app-store-connect/reference/app-information/screenshot-specifications/) ; [Aide Play Console, éléments graphiques](https://support.google.com/googleplay/android-developer/answer/9866151) (non joignable depuis le conteneur des agents le 08/10/2026 : règles relevées dans ses extraits cités par [AppScreens](https://appscreens.com/google-play-screenshot-sizes) et [The App Launchpad](https://theapplaunchpad.com/blog/google-play-store-screenshot-requirements/) ; à vérifier d'un coup d'œil dans la console au premier dépôt).

Poids : JPEG qualité 82, 120 à 245 Ko par image ; 4,2 Mo pour les 24 images versionnées (6 captures × 2 langues × 2 formats). Les captures v2 (`docs/marketing/stores/captures/fr/`) sont retirées.

### Les régénérer

Après un changement d'écran, d'une légende (dans `e2e/captures-stores.spec.ts`, tableau `CAPTURES`, et ici) ou d'un format :

```
CAPTURES_STORES=1 PW_PORT=4591 npx playwright test e2e/captures-stores.spec.ts --workers=1
```

- Donner le chemin complet du fichier : un simple `captures-stores` filtre aussi sur le nom du dossier du dépôt, et peut lancer toute la suite.
- Le script est ignoré sans `CAPTURES_STORES` (donc en CI). Il construit l'app (`VITE_E2E=1`), joue les 6 écrans dans chaque langue, vérifie chacun avant la photo (langue de la page, bulle du coach sur E4, 6 thèmes, bon coup montré, « À toi de jouer », pas de défilement horizontal), puis compose les images. Environ 2 minutes.
- Formats : `CAPTURES_STORES_FORMATS=iphone-6.9,iphone-6.3,play` ; dossier : `CAPTURES_STORES_SORTIE=<dossier>` (par exemple le scratchpad pour le 6,3 pouces, qu'on ne versionne pas).
- D'autres specs réécrivent des captures versionnées : `git checkout -- docs/design docs/qa docs/localisation` avant de commiter.

### Dépôt dans les consoles (pour Florian)

App Store Connect :
1. Mon app > la version 1.0 > **Aperçus et captures d'écran**.
2. Langue **Français (France)** en haut à droite. Onglet **iPhone**, taille **6,9 pouces** : glisser les 6 fichiers de `fr/iphone-6.9/` dans l'ordre 01 à 06 (l'ordre se règle aussi à la souris après dépôt).
3. Si la console réclame la taille 6,3 pouces, générer `iphone-6.3` (commande ci-dessus) et la déposer de même.
4. Changer de langue : **English (U.S.)** (et **English (U.K.)** si la fiche y est publiée) : mêmes étapes avec `en/iphone-6.9/`.
5. Enregistrer. Les captures partent avec la version soumise à la revue.

Google Play Console :
1. Développer > **Présence sur le Play Store** > **Fiche principale du Play Store**.
2. Langue par défaut **Français – fr-FR** : section **Captures d'écran pour téléphone**, déposer les 6 fichiers de `fr/play/` dans l'ordre 01 à 06.
3. **Gérer les traductions** > ajouter **Anglais – en-US** : même section, fichiers de `en/play/`. Ne pas laisser Google « traduire automatiquement » : les images en français s'afficheraient pour les joueurs anglophones.
4. Enregistrer, puis **Envoyer les modifications pour examen** (page Vue d'ensemble de la publication).

À la mise à jour des captures : remplacer les 6 images de chaque langue d'un coup, pour garder un ensemble cohérent.

Vidéo d'aperçu (facultative, 15 à 30 s) : première pierre posée en leçon, libertés qui s'allument, capture avec glissement vers le couvercle, moment clé en revue, partage du Go du jour. Pas de texte parlé, sous-titres courts.

## Nouveautés de la version 1.0

Apple (champ « Nouveautés ») et Google (500 caractères max) :

```
Bienvenue ! Voici la première version :
- jamais joué ? tu captures ta première pierre tout de suite ;
- contre l'ordi, sans compte et sans limite ;
- plus de 50 leçons et de 250 problèmes ;
- Mochi qui t'explique tes coups en partie ;
- le Go du jour, ta série et un rappel si tu le veux ;
- 9 adversaires, de Pomme à Sensei, et tes amis.
Gratuit, sans publicité. Bonne première pierre !
```

(388 caractères.)

---

# English

Same rules: warm, direct ("you"), no false claims, no invented numbers, no competitor names. Terms from the glossary
(`docs/localisation/glossaire.md`). Version 4 (#770): the whole app is in English (interface, 55 lessons, 296
puzzles, Mochi's coach, emails, reminders), so this listing can be published. Device language is detected
(`DETECTION_APPAREIL = true`), and it can be changed in Profile.

## Name and subtitle

| Field | Text | Chars |
|---|---|---|
| Name (Apple and Google) | Mochi Go: Learn Go | 18 |
| Subtitle (Apple) | Playable lessons and free AI | 28 |
| Promotional text (Apple) | Over 50 lessons where you play from the very first screen. Over 250 proven puzzles. And Mochi explains your moves during the game. | 130 |

"Go" alone is hard to find in English search. Alternative name to test: "Mochi Go: Learn Baduk, Weiqi" (28).

## Category

- App Store: **Games**, subcategories **Strategy** (primary) and **Board** (secondary).
- Google Play: **Games > Board**. Tags: Strategy, Puzzle, Board game, Single player, Offline.
- Age rating: 4+ (Apple), PEGI 3 / Everyone (Google).

## Short description (Google Play)

> Learn Go by playing: 50+ lessons, 250+ puzzles and a strong AI. Free, no ads.

(77 characters)

## Keywords (App Store)

```
baduk,weiqi,igo,board game,chess,strategy,tsumego,puzzle,rules,beginner,katago,AI,tutorial,offline
```

(98 characters.) "learn" and "play" are already in the name.

## Full description

```
Go has been played for over 2,500 years. You can learn the rules in a few minutes. Here, you learn them by playing.

NEVER PLAYED? YOU PLAY RIGHT AWAY
Three moves to get the idea, then a small capture game on a 5 × 5 board, then 7 × 7. Mochi the cat explains each rule when you need it. No pages to read, no account to create.

OPPONENTS THAT WAIT FOR YOU TO IMPROVE
Pomme is a beginner like you. Caillou and Bambou step up gradually as you play. For your first 3 games, komi (the points given to White, who plays second) is 0.5 instead of 6.5. There are 9 opponents, up to Sensei (1 dan), each with a portrait and a personality.

MOCHI HAS YOUR BACK DURING THE GAME
A group in danger, a possible capture, a missed chance: Mochi points it out. Mochi never plays for you, and you can turn the coach off. At the end, you see your best move again, even if you lost.

OVER 50 LESSONS
The basics, the opening, capturing and saving, life and death, the endgame, good shape, famous openings. You place your stone and see what happens. Every Go word (atari, ko, komi) is explained the first time it shows up.

OVER 250 PUZZLES, BY THEME
Capture, save, life and death, connect and cut, ending the game, tesuji. Every solution is proven against every defense: if your answer is right, it really works. Your mistakes come back at the right time, so they stick.

DAILY GO AND YOUR STREAK
A new puzzle every day. Share your result without spoiling the answer. One reminder a day if you want it, never at night. Missed a day? A freeze can protect your streak.

A STRONG AI, ON YOUR PHONE
The strongest opponents are played by KataGo, an open-source Go AI. It ships with the app and runs on your phone, even offline.

AN HONEST GAME REVIEW
The review goes straight to the key moment: the move that cost you the most, with the points lost. Replay it from that position. No fake praise.

YOUR FRIENDS, AT YOUR OWN PACE
Challenge a friend with a link: 3 days per move, everyone plays when they can.

FOR EVERYONE
- Free, with no ads.
- Against the computer: no account, no limit. The first 3 lessons and the Daily Go too. A free account opens the rest and keeps your progress.
- Screen reader announcements, zoom up to 200%.
- Dark and light modes, large touch targets, reduced motion respected.
- In English and French.

Do you play chess or board games? Place your first stone.
```

(2 361 characters.)

## The 6 screenshots (v4, #770)

Same order, same screens as the French set, played in English (`?lang=en`) by the same script,
`e2e/captures-stores.spec.ts`. Files: `docs/marketing/captures-stores/en/iphone-6.9/` (1320 × 2868, App Store) and
`docs/marketing/captures-stores/en/play/` (1080 × 1920, Google Play). Sizes, proof for each caption and upload steps:
see the French section above.

| # | File | Screen | Caption | Words |
|---|---|---|---|---|
| 1 | `01-pomme.jpg` | First game vs Pomme (20 kyu), 4 moves in: "Pomme plays D6. Your turn." | Play in your very first minute | 6 |
| 2 | `02-coach.jpg` | Mochi points out a missed capture at E4 and shows the point on the board | Mochi coaches you as you play | 6 |
| 3 | `03-lecons.jpg` | Lesson 1: stone placed, its 4 liberties light up, Mochi explains | Over 50 lessons to play, not to read | 8 |
| 4 | `04-problemes.jpg` | "By theme" screen: Capture, Save, Life and death, Connect and cut, Ending the game, Tesuji | Over 250 puzzles, by theme | 5 |
| 5 | `05-revue.jpg` | Game review: "D6 is a miss", the points lost, and the better move (E3, the green stone); "Replay this mistake" | A review that explains your moves | 6 |
| 6 | `06-ami.jpg` | Game with a friend (Lea) through a link: "Your move. You have 2 days and 1 hour left." | Challenge a friend with a link | 6 |

## What's New in version 1.0

```
Welcome! Here's our first version:
- never played? You capture your first stone right away;
- against the computer: no account, no limit;
- over 50 lessons and 250 puzzles;
- Mochi explains your moves during the game;
- Daily Go, your streak and a reminder if you want it;
- 9 opponents, from Pomme to Sensei, and your friends.
Free, no ads. Enjoy your first stone!
```

(365 characters.)

---

## Mesure

| Action | Coût | Indicateur visé | Mesure |
|---|---|---|---|
| Fiches v3 FR et EN (interface anglaise complète, #473) | 0 € (temps interne) | Conversion de la fiche (vues vers installations) : viser 30 % sur l'App Store | App Store Connect > Analytics ; Play Console > Acquisition de la fiche |
| Test du sous-titre v2 contre v1 (A/B) | 0 € | + 10 % de conversion relative | « Product Page Optimization » (Apple), « Tests de fiche » (Google), 2 semaines par test |
| Captures 1 et 2 en tête (premier geste) | 0 € | Part des installations qui posent une première pierre dans la minute : 90 % (charte) | PostHog, événement `premiere_pierre` (propriété secondes) |
| Captures v3 FR et EN aux formats des deux stores (#501) | 0 € (temps interne, script rejouable en 2 min) | Conversion de la fiche EN au moins égale à la FR, à ±3 points (même ordre, mêmes écrans) | App Store Connect > Analytics, par territoire ; Play Console > Acquisition de la fiche, par langue ; comparer après 4 semaines |
| Ordre « Pomme, coach, leçons » en tête | 0 € | + 10 % de conversion relative contre l'ordre v2 (accueil, leçon, première victoire) | Test de fiche Google (« Tests de fiche », 50/50, 2 semaines) ; Product Page Optimization chez Apple |
| Capture 3 et texte « première victoire » | 0 € | Part des 3 premières parties gagnées, puis rétention J1 (45 %, charte) | PostHog : résultat des parties contre l'ordi (rang 0 à 2), cohortes J1 |
| Réponses aux avis | 0 € | Note moyenne 4,7 (charte) | Console des deux stores, chaque semaine |
