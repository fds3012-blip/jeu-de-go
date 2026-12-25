---
name: profondeur-go
description: Game design propre au go - rendre une partie simple à commencer et profonde à maîtriser. Use when designing or reviewing a game mode, an opponent, a lesson order, a daily challenge, a difficulty setting, a hint, or any idea meant to make the go game deeper, more fun or more replayable, and to decide which good moves deserve a celebration. For the effect itself (sound, animation, vibration) use sensation-de-jeu.
---

# Profondeur du go

Le go est déjà profond. Le travail consiste à faire **sentir** cette profondeur tôt, sans ajouter de règles ni de systèmes autour.

À lire avant : `docs/game-design/boucle.md`, `docs/game-design/equilibrage.md`, `docs/ux/base-de-connaissances.md`. Ces documents, `CLAUDE.md` et `DESIGN.md` priment sur cette skill. Les seuils marqués *hypothèse* sont à régler avec nos mesures.

## 1. Le test de profondeur

Une idée de mode, de réglage ou de défi passe si les quatre réponses sont oui, exemple de position à l'appui.

1. **Choix** : le joueur a-t-il au moins deux coups raisonnables, pour des raisons différentes ?
2. **Prix** : choisir l'un fait-il renoncer à quelque chose de visible (des pierres, du territoire, l'initiative) ?
3. **Suite** : voit-on l'effet du choix quelques coups plus tard ?
4. **Progrès** : le même joueur, un mois plus tard, jouerait-il autrement ici ?

Si la réponse 1 est non, c'est un exercice : sa place est dans une leçon, pas dans une partie. Si seule la récompense change (XP, badge, thème), l'idée n'ajoute pas de profondeur. Le dire.

## 2. L'échelle des décisions

Une notion entre quand elle ouvre une **décision nouvelle**, une à la fois. Ordre de travail, à confronter à `docs/pedagogie/programme-chapitres-2026-10.md` :

| Marche | Notion | Décision qu'elle ouvre |
|---|---|---|
| 1 | Libertés, atari, capture | Prendre ou me protéger ? |
| 2 | Double atari, sauvetage | Quelle menace compte le plus ? |
| 3 | Connecter, couper | Rester solide ou séparer l'autre ? |
| 4 | Territoire | Prendre des pierres ou entourer des points ? |
| 5 | Deux yeux, vie et mort | Ce groupe a-t-il encore besoin d'un coup ? |
| 6 | Échelle, filet, sacrifice | Puis-je perdre une pierre pour gagner plus ? |
| 7 | Ko | Quelle menace vaut plus que ce ko ? |
| 8 | Initiative (sente, gote) | Répondre ici ou jouer ailleurs ? |
| 9 | Influence, invasion, réduction | Entrer chez l'autre ou le limiter ? |

La marche 4 est le passage délicat : la capture donne un plaisir immédiat, le territoire un plaisir différé. Tout parcours de capture prévoit le moment où entourer rapporte plus que prendre, et le montre sur le plateau.

## 3. Les leviers, du moins cher au plus cher

1. **Position de départ** : commencer au milieu d'un combat ou d'une fin de partie. Aucune règle nouvelle.
2. **Taille du plateau** : 5 × 5, 7 × 7, 9 × 9, 13 × 13. Plus petit, tout se touche ; plus grand, il faut choisir où jouer.
3. **Objectif** : prendre N pierres, faire vivre un groupe, tenir une avance.
4. **Adversaire** : un style reconnaissable (attaque, prudence, territoire) enseigne une réponse. La force seule n'enseigne rien.
5. **Handicap et komi**, toujours annoncés au joueur.
6. **Règle nouvelle** : en dernier recours, jamais dans la partie principale. Un mode qui apprend un faux go se paie plus tard.

Pour un adversaire ou une marche de difficulté, mesurer avec le banc d'essai décrit dans `equilibrage.md`. Une impression sur trois parties ne suffit pas.

## 4. Quels bons coups fêter

Un compliment faux abîme la confiance dans tous les autres.

- **Prouvé par les règles** (prise, double atari dont une prise reste assurée, groupe sorti d'atari) : on peut fêter pendant la partie.
- **Jugé par KataGo** : attendre l'analyse, et citer ce que le coup gagne. Tenir compte du bruit d'une recherche courte.
- **Deviné par une heuristique** : ne pas fêter.
- Dire le **fait** (« Tu menaces deux groupes »). « Le meilleur coup » demande une analyse qui le montre.
- Une grosse prise peut être un mauvais échange. On fête la prise, pas la décision, et la revue garde le droit de la critiquer.
- Une fête à chaque coup n'en est plus une. Fixer un écart minimal entre deux, dans une constante testée.
- Varier **ce qui** est fêté selon la marche du joueur : la capture au début, puis le sacrifice, la vie d'un groupe, le coup joué ailleurs au bon moment.

## 5. Après une défaite

C'est là qu'un débutant part. L'écran de fin donne trois choses, dans cet ordre : une chose réussie et vraie, **un seul** moment à rejouer, puis un bouton pour relancer. Respecter `docs/game-design/revue-honnete.md`.

## 6. Donner envie sans piéger

Le public inclut des enfants. Pas de récompense tirée au hasard, de fausse urgence, de perte punitive ni de défaite arrangée pour vendre. « Addictif » se traduit ici par : le joueur veut rejouer parce qu'il a **vu ce qu'il pourrait mieux faire**. Si l'attrait disparaît quand on retire l'XP, l'idée est à revoir.

## 7. Ce que tu rends

1. L'idée en une phrase, et la boucle servie (minute, session, jour, semaine).
2. Les quatre réponses du test, avec une position concrète vérifiée par `src/go/rules.ts`.
3. Le levier choisi, et pourquoi un levier moins cher ne suffit pas.
4. Les constantes à créer, avec leur test Vitest.
5. L'indicateur visé, l'événement qui le mesure (`docs/data/plan-de-marquage.md`) et le résultat qui ferait **abandonner** l'idée.
6. Si le volume de joueurs est trop faible pour conclure, le dire et proposer un test avec 5 personnes (`playtest-protocol-designer`).
