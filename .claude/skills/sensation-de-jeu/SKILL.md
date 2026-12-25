---
name: sensation-de-jeu
description: Rendre un coup satisfaisant dans Mochi Go - doser ensemble son, animation, vibration et temps d'arrêt pour la pose, l'atari, la capture, le bon coup et la victoire, en React, SVG, CSS et Web Audio. Use when a move, capture, win or reward feels flat, when adding or reviewing in-game feedback, or when online and solo games do not feel the same. For deciding which moves deserve it use profondeur-go; for a UI transition use animate.
---

# Sensation de jeu

Chaque événement du plateau reçoit une réponse **proportionnée** à ce qu'il vaut. Le contraste fait le plaisir : si la pose est aussi forte que la capture, la capture ne vaut rien.

Prime sur cette skill : `DESIGN.md` (tableau « Mouvement »), puis `docs/design/v2/direction.md` (tableau par moment). Les paliers ci-dessous servent à **classer** un événement. Les durées exactes sont dans `DESIGN.md`.

## 1. Classer l'événement

| Palier | Événements | Canaux |
|---|---|---|
| 0, silence | Survol, navigation, réglage | Retour visuel de l'interface seulement |
| 1, discret | Pose d'une pierre | Son court, petite échelle, vibration brève |
| 2, net | Atari, prise d'une ou deux pierres, problème réussi | Son propre, mouvement des pierres concernées, vibration |
| 3, fort | Prise plus grande, bon coup prouvé | Palier 2, plus un accent sur le goban et un mot |
| 4, rare | Victoire, adversaire battu, niveau | Séquence complète, sur l'écran de fin |

Un événement ne monte que d'un palier à la fois. Pour renforcer un moment, essayer d'abord de **baisser** ce qui l'entoure.

## 2. Construire la réponse

1. **Couper tout** et jouer le coup. Le joueur comprend-il ce qui s'est passé ? Sinon, corriger la lisibilité avant d'ajouter un effet.
2. **Brancher sur l'événement du jeu**, pas sur un rendu React. Un nouveau rendu, un « Annuler » ou une reconnexion en ligne ne doit pas rejouer la fête.
3. **Partir du geste** : un premier retour en moins de 100 ms, puis l'accent.
4. **Ajouter un canal à la fois**, et s'arrêter dès que le moment se lit.
5. **Laisser respirer** : l'adversaire répond après la fin de l'accent. L'attente reste courte et ne bloque ni « Annuler » ni la sortie.
6. **Revenir au repos** : échelle, opacité et décalage retrouvent leur valeur exacte, même si l'effet est interrompu.

## 3. Règles du goban

- L'effet pointe les pierres concernées. Pas de secousse de l'écran entier : le go demande de lire la position, et le doigt vise des intersections proches.
- Le dernier coup et les libertés restent lisibles pendant l'effet.
- N'animer que `transform` et `opacity`, avec les jetons de durée.
- Le calque décoratif ne capte aucun toucher et porte `aria-hidden`. La phrase de Mochi dit la même chose en texte.
- Trois éclairs par seconde au plus sur une grande surface (WCAG 2.3.1).

## 4. Son

- Tout passe par `src/ui/sound.ts`. La pose est le son le plus entendu : varier légèrement hauteur et force pour éviter l'effet mitraillette.
- Une prise monte avec le nombre de pierres, avec un plafond.
- Deux sons au même instant se masquent : décaler l'accent après le bruit de la pierre.
- Rien ne sature quand pose, capture et victoire se suivent. Aucun son avant le premier geste.
- Personne ne peut juger un son en lisant le code. Écrire « à écouter sur un téléphone » dans la PR.

## 5. Vibration

- Tout passe par `src/ui/haptics.ts` : bref, plus discret que le son, jamais continu.
- Sur iPhone, rien ne vibre dans le navigateur. Le retour visuel et sonore doit suffire seul. Avec Capacitor, brancher le plugin Haptics derrière les mêmes fonctions.

## 6. Mêmes sensations partout

Avant de livrer, remplir ce tableau en lisant le code. Un trou est un défaut, ou un choix écrit.

| Événement | Contre l'ordi (`Game.tsx`) | En direct (`Direct.tsx`) | Par lien (`Defis.tsx`) | Problème, leçon |
|---|---|---|---|---|
| Pose, atari, capture, bon coup, fin | | | | |

En ligne, ne jamais aider un joueur pendant la partie : signaler ce qui est **déjà** visible sur le plateau, pas ce qu'il devrait jouer.

## 7. Vérifier

- [ ] Vitest : le bon événement déclenche le bon palier, une seule fois ; réglage éteint, rien ne part.
- [ ] Deux coups très rapprochés, « Annuler » pendant l'effet, sortie d'écran pendant l'effet : tout revient au repos.
- [ ] Son coupé, vibrations coupées, mouvements réduits : le résultat du coup reste compris.
- [ ] 320 × 568 et 390 × 844, clair et sombre.
- [ ] Budget JS initial : `scripts/budget-bundle.mjs`. Charger l'effet avec la partie, pas avec l'accueil.
- [ ] Essai sur un vrai téléphone, ou écrit comme non fait.

## Origine

Texte écrit pour Mochi Go. L'idée de classer les événements par paliers et de vérifier le retour au repos vient de la skill `game-feel` de [gamedev-skills/awesome-gamedev-agent-skills](https://github.com/gamedev-skills/awesome-gamedev-agent-skills) (Apache 2.0, commit `2edd54a`), prévue pour Godot et Unity. Aucun code n'en est repris.
