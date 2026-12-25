# Caillou et Bambou montent par paliers (#758, #765)

Mesures du 25/12/2026. Décision : `boucle.md`. Code : `palier` dans `src/engine/indulgence.ts`.

## Règle

| Tes victoires contre Caillou | Il lâche du lest à partir de |
|---|---|
| 0 | −5 points (comme Pomme) |
| 1 | 5 points d'avance |
| 2 | 15 points |
| 3 | 25 points |
| 4 et plus | Jamais : Caillou de l'échelle, inchangé |

Pendant ces quatre paliers, il fait 250 simulations par coup et joue 30 % de coups au hasard, jamais à la place d'une prise ou d'un sauvetage. Quand il lâche du lest, il suit la règle de Pomme (`pomme-indulgente.md`) : ni prise, ni atari. Une défaite ne fait pas redescendre.

## Mesures

Victoires du joueur simulé (Noir), 9 × 9, komi 6,5 (le komi dès la 4e partie), comptage japonais, 60 parties par case, 20 pour Caillou à pleine force.

| Joueur simulé | Pomme de l'échelle | Caillou, 0 victoire | 1 | 2 | 3 | Pleine force |
|---|---|---|---|---|---|---|
| Distrait | non mesuré | 20 | 13 | 7 | 3 | non mesuré |
| Attentif | 9 / 60 | 26 | 8 | 4 | 1 | 0 / 20 |
| De la force de Pomme | 26 / 60 | 43 | 24 | 17 | 9 | 0 / 20 |
| En progrès (bat Pomme 3 fois sur 4) | 47 / 60 | 46 | 31 | 24 | 17 | 0 / 20 |

- Paliers : graines 72000 et suivantes, jamais utilisées pour choisir les réglages (31000 à 33000). Autres colonnes : graines 71000 et suivantes.
- « Pleine force » est bridée à 1 000 simulations pour que le banc se termine. Dans l'app, il en fait autant que 600 ms le permettent : le mur réel est au moins aussi haut.
- Essayé et écarté : baisser seulement la part de hasard (65 %, puis 30 %, puis 0 %). Les joueurs les plus faibles passaient de 26 victoires sur 60 à 0 dès la 2e marche.

## Limites

- Des bots, pas des humains, et ils n'apprennent pas d'une partie à l'autre.
- La dernière marche, de la 3e victoire à la pleine force, reste haute : 17 sur 60, puis 0 sur 20.
- Une seule victoire contre Caillou ouvre Bambou : le joueur y arrive plus tôt. D'où les paliers de Bambou (#765, plus bas).
- 13 × 13 et 19 × 19 : non mesurés.

## Bambou (#765)

Même règle, avec l'avance et le territoire estimés par KataGo (`src/engine/katago/doux.ts`). Son réglage de l'échelle ne change pas. Il lâche du lest à partir de 0, 5, 15 puis 25 points d'avance, selon tes victoires contre lui (0, 1, 2, 3), et plus jamais à partir de la 4e.

| Joueur simulé | Avant | 0 victoire | 1 | 2 | 3 |
|---|---|---|---|---|---|
| Attentif | 0 / 30 | 11 | 13 | 2 | 5 |
| De la force de Pomme | 0 / 30 | 29 | 19 | 11 | 7 |
| En progrès | 0 / 30 | 39 | 20 | 14 | 10 |

- 9 × 9, komi 6,5, 60 parties par case, graines 74000 et suivantes, jamais utilisées pour choisir les réglages. Le coup passe par `bestMoveExplique`, comme dans l'app, sans son plafond de 1,8 s.
- Avant, l'écart médian était de −87,5 points : Bambou prenait tout le plateau, komi compris.
- Limites : la dernière marche (4e victoire) retombe sur le Bambou d'avant, que ces joueurs ne battent jamais. Une victoire contre Bambou ouvre Renard, qui n'a pas de paliers et n'a pas été mesuré.
- Si KataGo ne démarre pas, le moteur simple joue à sa place avec la même retenue.

## Refaire la mesure

```sh
INDULGENCE_BENCH=1 INDULGENCE_ADVERSAIRE=caillou INDULGENCE_VICTOIRES=1 INDULGENCE_QUAND=apres INDULGENCE_KOMI=6.5 INDULGENCE_GRAINE=72000 INDULGENCE_DEBUTANTS=progres npx vitest run src/engine/indulgence.bench.test.ts
```

Pour Bambou : `INDULGENCE_ADVERSAIRE=bambou`, après `npm run fetch-model` et `npm i --no-save @tensorflow/tfjs-node`.
