# Pomme s'ajuste au joueur pendant la partie (#744)

Mesures du 25/12/2026. Décision : `boucle.md`. Code : `src/engine/indulgence.ts`, option `indulgent` du moteur simple.

## Règle

L'avance de Pomme est la moyenne des 250 simulations qu'elle fait déjà pour choisir son coup, komi compris. Rien à calculer ni à attendre en plus.

| Avance estimée de Pomme | Ce qu'elle joue |
|---|---|
| Moins de −5 | Comme avant (65 % de coups au hasard) |
| De −5 à 3 | Un coup plausible au hasard, sans prise, sans atari, sans sauvetage |
| 3 et plus | Un tel coup, chez elle : elle consolide au lieu de prendre du terrain |

Limites voulues : Pomme seulement, jusqu'à la 3e victoire contre elle (`VICTOIRES_POMME_INDULGENTE`). La partie guidée, l'indice et les huit autres adversaires ne changent pas.

## Mesures

Victoires du débutant simulé (Noir), comptage japonais, mêmes graines avant et après. L'écart et les pierres perdues sont ceux du joueur.

| Débutant simulé | Plateau | Komi | Avant | Après | Écart médian | Pierres perdues (moyenne) |
|---|---|---|---|---|---|---|
| Au hasard | 9 × 9 | 0,5 | 1 / 100 | **30 / 100** | −22,5 → −7,5 | 9,3 → 3,3 |
| Distrait : voit 50 % des prises, 30 % des sauvetages, 20 % des atari | 9 × 9 | 0,5 | 15 / 100 | **54 / 100** | −9,5 → 0,5 | 8,2 → 3,8 |
| Attentif : 90 %, 70 %, 40 % | 9 × 9 | 0,5 | 16 / 100 | **61 / 100** | −9,5 → 5,5 | 7,2 → 3,5 |
| De la force de Pomme (ancienne Pomme, #488) | 9 × 9 | 0,5 | 20 / 40 | **39 / 40** | 0,5 → 9,5 | 9,5 → 3,8 |
| Distrait : voit 50 % des prises, 30 % des sauvetages, 20 % des atari | 9 × 9 | 6,5 | 2 / 60 | **21 / 60** | −15,5 → −4,5 | 7,5 → 3,1 |
| Distrait : voit 50 % des prises, 30 % des sauvetages, 20 % des atari | 13 × 13 | 0,5 | 9 / 20 | **14 / 20** | −1,5 → 11,5 | 16,2 → 8,9 |

- Les seuils ont été choisis sur d'autres graines (25000 et suivantes) que celles du tableau (70000 et suivantes) : le résultat n'est pas ajusté aux parties mesurées.
- Un joueur de la force de Pomme gagne presque toujours : d'où l'arrêt à la 3e victoire.
- Essayé et écarté : renforcer Pomme quand elle est loin derrière (20 % de hasard). Le joueur de sa force gagnait encore 20 ou 22 parties sur 24, et le débutant distrait n'y gagnait rien (17 et 21 sur 40).

## Limites

- Des bots, pas des humains. Ce débutant simulé n'est pas celui de l'analyse du 25/12 (7 / 30), dont le code n'est pas dans le dépôt : ici, le départ est à 15 et 16 sur 100.
- 13 × 13 : 20 parties seulement, une tendance.
- Quand elle mène, Pomme peut laisser une pierre du joueur en atari. C'est voulu, mais le joueur peut en déduire que l'atari n'est pas grave. Caillou, lui, capture toujours.
- Caillou à pleine force bat Pomme 12 fois sur 12 (`ouverture-pomme-2026-10-08.md`). Depuis #758, il monte par paliers : `paliers-caillou.md`.

## Refaire la mesure

```sh
INDULGENCE_BENCH=1 INDULGENCE_DEBUTANTS=distrait INDULGENCE_PARTIES=100 INDULGENCE_GRAINE=70000 npx vitest run src/engine/indulgence.bench.test.ts
```
