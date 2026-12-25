# Aucun groupe à toucher pendant les 3 premières parties (#751)

Mesures du 25/12/2026. Code : `src/engine/finirPartie.ts`.

## Règle

Quand le comptage sûr (#486) laisse un groupe incertain, Mochi finit la partie « dans sa tête », Noir (le joueur) en premier :

1. groupe à petit enclos fermé : recherche exacte (`preuve-vie-mort.ts`), Noir au trait ;
2. les autres : les deux camps jouent à la force de Caillou jusqu'à deux passes. Pris, ou mort à la fin : mort. Sinon : vivant.

Le plateau du joueur ne change pas, Mochi dit ce qu'il a fait, et « Corriger les pierres mortes » reste là.

## Mesures (débutants simulés du banc `indulgence.bench.test.ts` contre Pomme, 9 × 9, 60 parties chacun)

| Débutant | Parties qui finissaient à la main |
|---|---|
| Au hasard | 22 / 60 |
| Distrait | 7 / 60 |
| Attentif | 4 / 60 |

Après : 0, par construction (sauf panne du moteur, où le doute revient au joueur). Sur ces 33 parties, le score est le même que celui de trois suites jouées avec trois fois plus de simulations 32 fois,
et le vainqueur 33 fois. Durée du calcul : 134 ms en médiane ; quatre parties dépassaient 1,2 s, le plafond est à 1,5 s.

## Limites

- Des bots, pas des humains. Le comparateur est le même moteur, plus lent : il mesure la stabilité, pas la vérité.
- Un groupe que le premier à jouer sauve ou tue est réglé en faveur du joueur. C'est voulu, et seulement pendant 3 parties.
- Trancher selon la propriété moyenne des simulations a été essayé et écarté : trop souvent contredit par la suite jouée.
