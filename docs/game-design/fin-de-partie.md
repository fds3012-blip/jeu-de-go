# Fin de partie : dire quand passer (#772)

Mesures du 26/12/2026. Code : `toutEntoure` dans `src/app/partie.ts`, appelé par `src/app/Game.tsx`.

## Problème

Avec l'aide de Mochi, le conseil « passe » ne venait qu'une fois, dès que 60 % du plateau était rempli, puis plus jamais. Trop tôt pour décider, et oublié quand il devenait utile. Un testeur simulé a joué environ 17 tours de trop dans une partie, et 60 tours sans arriver au bout dans une autre.

## Règle

Mochi conseille de passer quand tout est entouré :

- la partie est avancée ;
- chaque point a un propriétaire clair (|propriété| ≥ 0,5 dans l'estimation du moteur simple) ;
- il ne reste aucune frontière ouverte, une fois les pierres mortes retirées.

Le bouton « Passer » s'allume et la bulle le dit, à chaque tour tant que c'est vrai. Passer à ce moment ne déclenche aucun avertissement.

## Mesures

80 parties simulées contre Pomme indulgente, avec des joueurs qui ne passent jamais.

| | Ancien conseil (60 % rempli) | Tout est entouré |
|---|---|---|
| Parties où le conseil vient | 80 / 80 | 77 / 80 |
| Le vainqueur change encore après le conseil | 25 / 80 | **1 / 77** |
| Coups joués après le conseil (médiane, selon le joueur simulé) | 34 à 39 | 7 à 10 |

## Limites

- Des bots, pas des humains.
- Dans 3 parties sur 80, le conseil ne vient pas. Le joueur peut toujours passer lui-même, et la réponse à « l'ordi passe » ne change pas.
- Mesuré contre Pomme seulement.
