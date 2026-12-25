# Boucle de jeu

Tenu par l'agent `game-designer`. Une page. Chaque écran sert au moins une boucle ; chaque réglage est une constante nommée et testée, avec l'indicateur qu'il doit faire bouger. Indicateurs de la charte : `entreprise/charte.md`. Dernière mise à jour : 28/09/2026 (#160).

## Les quatre boucles

| Boucle | Ce que fait le joueur | Récompense | Écrans | Indicateur visé (mesure) |
|---|---|---|---|---|
| **Minute** | Poser une pierre, voir la réponse, capturer, esquiver un atari | Son, animation, capture qui tombe dans le couvercle, phrase de Mochi | Partie, leçon, problème | Première pierre dans la minute : 90 % (`premiere_pierre`, secondes depuis l'ouverture) |
| **Session** (5 à 15 min) | Finir une partie, une leçon ou quelques problèmes | Récit du score, écran de fin (sceau « BATTUE »), XP, adversaire suivant | Accueil → partie → fin → « Rejouer » ou « Défier » | Parties terminées par actif et par semaine : 5 (`partie_terminee`) ; part des premières parties menées à la fin (`premiere_partie_terminee`) |
| **Jour** | Revenir pour le Go du jour, garder sa série | Flamme de série, gel gagné tous les 7 jours | Accueil (Go du jour), Problèmes | Rétention J1 : 45 % (cohorte PostHog sur `app_ouverte`) ; `go_du_jour_resolu` |
| **Semaine** | Battre l'adversaire suivant de l'échelle, finir le chemin des leçons, monter d'un niveau | Nouvel adversaire ouvert, niveau, thème de goban débloqué | Échelle des 9 adversaires, Apprendre, Profil | Rétention J7 / J30 : 25 % / 12 % ; `niveau_atteint`, `lecon_terminee` |

Règles communes : pas de fausse urgence, pas de perte punitive (la série est protégée par les gels), pas de loot box. Le public inclut des enfants.

## Décision #160 : une première victoire possible et honnête

**Constat** (analyse du 27/09, `docs/ux/analyses/2026-09-27-premier-parcours.md`) : 5 premières parties perdues sur 6, de 0,5 à 5,5 points, surtout à cause du komi de 6,5. La barre d'avantage affichait « Blanc +5,5 » avant le premier coup : le débutant commençait « perdant » sans savoir pourquoi.

**Décision** (constantes dans `src/app/equilibrage.ts`, testées dans `equilibrage.test.ts` et `e2e/premiere-victoire.spec.ts`) :

| Constante | Valeur | Pourquoi |
|---|---|---|
| `KOMI_DEBUTANT` | 0,5 | Blanc garde un petit avantage (le komi existe, on peut l'expliquer) ; la demie évite l'égalité. |
| `PARTIES_KOMI_DEBUTANT` | 3 | Le « camp d'entraînement » de Clash Royale : 3 combats adoucis avant les vraies règles. |
| `PARTIES_SANS_BARRE_AVANTAGE` | 1 | La première partie se joue sans jugement permanent ; « Qui mène ? » reste disponible sur demande. |
| `KOMI_NORMAL` | 6,5 | Komi habituel, à partir de la 4e partie contre l'ordi, et toujours à deux. |

**Honnêteté** : rien n'est caché. Mochi annonce le komi au début de chaque partie adoucie (« Le komi, ce sont des points donnés à Blanc parce que Noir commence. Pour tes premières parties, il est de 0,5. », puis un rappel, puis « Dernière partie avec un komi de 0,5 point »). À la 4e partie, il dit que le komi passe à 6,5. Le récit du score compte exactement le komi annoncé, et l'ordi joue avec ce même komi. Le compteur est celui de l'appareil (`go.parties.v1`, champ `ordi` ; les anciens compteurs sans ce champ utilisent le total des parties).

**Indicateurs** :
- Part des premières parties contre l'ordi gagnées : de 1 sur 6 (script du 27/09) à 1 sur 3 au moins. Mesure : `partie_terminee` (`gagnant`) filtré sur la première `premiere_partie_terminee` de chaque appareil. *À ajouter* : une propriété `komi` sur `partie_terminee` pour séparer les parties adoucies.
- Part des nouveaux joueurs qui lancent une 2e partie dans la même session (boucle de session).
- Rétention J1 : 45 % (charte). Hypothèse : la règle pic-fin (base UX) fait d'une première victoire le souvenir qui fait revenir.

**Garde-fous** : si la victoire devient trop facile (plus de 80 % des 3 premières parties gagnées contre Pomme), on garde 0,5 mais pour 2 parties seulement. Si la 4e partie (retour à 6,5) montre une chute nette des parties terminées, on étudie un komi intermédiaire (3,5) pour les parties 4 à 6.

## Décision #744 : Pomme s'ajuste au joueur pendant la partie

**Constat** : des débutants simulés à règles simples ne battent Pomme que 15 ou 16 fois sur 100, même avec le komi à 0,5. Plus de coups au hasard ne suffit pas.

**Décision** : à chaque coup, Pomme regarde si elle mène (ses propres simulations). Derrière, elle joue comme avant. Devant ou presque, elle ne prend plus, ne menace plus, puis joue chez elle. Elle ne se renforce jamais. Cela s'arrête à la 3e victoire contre elle (`VICTOIRES_POMME_INDULGENTE`) : un joueur de sa force gagnerait sinon 39 parties sur 40. Sa description le dit au joueur.

**Résultat** au banc : 54 et 61 victoires sur 100. Mesures et limites : `pomme-indulgente.md`.

**Indicateur** : part des 3 premières parties contre Pomme gagnées (`partie_terminee`, `gagnant`), cible entre 50 % et 80 %, puis 2e partie dans la session.

## Décision #758 : Caillou monte par paliers

**Constat** : un joueur simulé qui bat Pomme 47 fois sur 60 perd 20 fois sur 20 contre Caillou, l'adversaire suivant.

**Décision** : jusqu'à la 4e victoire contre lui, Caillou lâche du lest quand il mène, un peu plus tard à chaque victoire. Ensuite, c'est le Caillou de l'échelle. Sa description le dit au joueur.

**Résultat** au banc pour ce joueur : 46, 31, 24 puis 17 victoires sur 60. Mesures et limites : `paliers-caillou.md`.

**Indicateur** : part des 3 premières parties contre Caillou gagnées (`partie_terminee`, `adversaire = caillou`, `gagnant`), cible entre 40 % et 70 %, puis part des joueurs qui le battent dans leur première semaine.

## Décision #765 : Bambou monte par paliers

**Constat** : Bambou, ouvert par une seule victoire contre Caillou, prend tout le plateau à un joueur simulé qui bat Pomme 3 fois sur 4 (0 victoire sur 30).

**Décision** : la règle de Caillou, avec l'avance estimée par KataGo et des marches jamais plus douces que les siennes.

**Résultat** au banc pour ce joueur : 39, 20, 14 puis 10 victoires sur 60. Mesures et limites : `paliers-caillou.md`.

**Indicateur** : part des 3 premières parties contre Bambou gagnées (`partie_terminee`, `adversaire = bambou`, `gagnant`), cible entre 30 % et 60 %.

## Décision #710 : l'introduction des règles se joue comme une boucle de la minute

**Constat** (test iPhone de Florian, 24/10) : la bulle de Mochi gardait sa consigne après le geste (« pose ta pierre au point vert » sans point vert), les libertés étaient demandées avant d'être montrées, aucun mot ne nommait la notion. Le joueur cherchait le bouton au lieu de jouer : la boucle de la minute (geste, réponse, geste) était cassée.

**Décision** : expliquer, puis faire ; la bulle décrit toujours l'écran (avant, à toi, après) ; chaque geste réussi répond tout de suite (bulle jade, anneau sur le point, point de progression, son et vibration des préférences) ; « Continuer » est dit par la bulle et montré par un anneau qui s'allume deux fois ; un mot du go par écran. Parcours cible, preuves et suite (plateau, objectif, fin de partie, première mini-partie gagnée) : `docs/pedagogie/intro-regles-v2-2026-10.md`.

**Suite (#715)** : juste après les règles, « Ta première partie » : une mini-partie 5 × 5 où l'on gagne à coup sûr (preuve exhaustive), première capture et victoire fêtées, « Encore une mini-partie ». C'est la boucle de session offerte avant même la première vraie partie.

**Suite (#738)** : « Jamais joué » passe de dix écrans à trois gestes (poser, libertés, capturer), puis un parcours de capture : 5 × 5, 7 × 7, et la partie de découverte en 9 × 9. Détails et preuves : `docs/pedagogie/intro-regles-v2-2026-10.md`, section 6.

**Suite (#745)** : la partie de découverte n'impose plus aucun coup. C'est une partie libre, avec deux buts sur le même plateau (capturer 3 pierres, puis entourer plus de terrain) et un Mochi qui s'adapte. Détails et mesures : `docs/pedagogie/intro-regles-v2-2026-10.md`, section 7.

**Indicateur** : `intro_regles_finie` ÷ `intro_regles_etape` (index 1), par écran (`index`), puis `mini_partie_finie` (gagnée) et rétention J1. Pas de fausse urgence, pas de perte : un mauvais geste explique et se rejoue.

## Décision #737 : prises graduées et bons coups fêtés

**Constat** : prendre 1 pierre ou 8 donnait presque la même fête, et un bon coup sans prise n'en avait aucune avant la revue.

**Décision** : trois paliers de prise (`palierPrise` : 1 à 2, 3 à 4, 5 pierres et plus) pour le son, la vibration et le goban ; trois bons coups prouvés par les règles (double atari, prise qui sauve, sauvetage), au moins `ECART_BONS_COUPS` (4) demi-coups entre deux. Ni XP, ni hasard. Jamais « le meilleur coup » : seule la revue le sait.

**Indicateur** : parties terminées par actif et 2e partie dans la session, selon le nombre de `bon_coup` de la partie. Les seuils sont des hypothèses à régler avec ces chiffres.

## Prochains réglages à instruire
- Courbe des 9 adversaires : un nouveau joueur doit battre Pomme dans ses 3 premières parties et Caillou dans sa première semaine. Mesurée dans `equilibrage.md` (#179) : l'ordre est bon, mais Caillou → Bambou est un mur (proposition P1 : une part de hasard pour Bambou et Renard).
- XP : le niveau 2 doit tomber pendant la première session (progrès offert, base UX).
- Économie de progression (#233) : carte de toutes les récompenses, simulation sur 30 jours et incohérences restantes dans `economie.md`. Tenu : le niveau 2 tombe à J1, le niveau 3 dans la première semaine à 10 min/jour.
- Go du jour : version « Débutant » livrée (#743), proposée selon le niveau et non les 7 premiers jours. À régler : `SEUIL_TOUS` (`src/app/versionDuJour.ts`), pour qu'au moins un débutant sur deux réussisse sans aide.
