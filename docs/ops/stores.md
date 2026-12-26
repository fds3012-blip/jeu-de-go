# Applications iOS et Android (#767)

Le site et les deux applications partagent le même code. Capacitor 9 met une copie du site dans une application iPhone et une application Android, avec les vibrations, le partage et le bouton retour du téléphone.

État au 25/12/2026 : la CI compile les deux projets sans signature, les démarre dans un simulateur, et KataGo y répond. Rien n'est envoyé aux stores, aucun compte n'existe.

## Construire

Il faut Node 24, et Xcode 27 (iOS) ou le SDK Android 37 avec JDK 21 (Android).

```
npm install
npm run natif                 # construit dist-natif/ puis le copie dans ios/ et android/
npx cap open ios              # ouvre Xcode
npx cap open android          # ouvre Android Studio
```

Les variables `VITE_*` viennent de `.env.local`, comme pour le site. **Sans `VITE_SUPABASE_URL` et `VITE_SUPABASE_ANON_KEY`, l'application marche mais sans comptes ni parties en ligne** : à vérifier avant tout envoi.

Icônes et écrans de lancement : `node scripts/generate-icones-natif.mjs` après un changement de logo.

## Ce qui change par rapport au site

Le build `--mode natif` (`outils/natif.ts`, `src/natif/`). Le site n'en reçoit rien.

| Sujet | Dans l'application | Pourquoi |
|---|---|---|
| Vibrations | Moteur haptique de l'iPhone | Safari n'en a pas |
| Partage, fichiers SGF et images | Feuille de partage du téléphone ; les liens mènent à mochi-go.app | Une WebView ne télécharge pas de fichier |
| KataGo | Livré dans l'application | Hors ligne dès l'installation, et Apple demande d'annoncer tout gros téléchargement (4.2.3) |
| Connexion | Code par e-mail seulement | Google refuse les WebView ; sans Google, la règle 4.8 d'Apple n'exige pas « Se connecter avec Apple » |
| Rappel du Go du jour | Posé sur le téléphone (`src/natif/rappels.ts`), sans compte : 14 jours d'avance, reposé à chaque passage au second plan | Une WebView ne reçoit pas les notifications web |
| « À toi de jouer » | Masqué | Il faut un service d'envoi (voir plus bas) |
| Service worker | Absent | Il garderait une vieille version |
| Tablettes | iPhone seulement, utilisable sur iPad en mode iPhone | Pas de captures ni d'examen iPad ; l'iPad pourra être ajouté, jamais retiré |

Identifiant : `app.mochigo`, sur les deux stores. **Il devient définitif à la première publication.**

## CI

`.github/workflows/natif.yml`, sur les PR qui touchent à ces fichiers ou à la main. Il compile les versions des stores sans signature, puis démarre l'application dans un émulateur Android et un simulateur iPhone. `scripts/essai-natif.mjs` y vérifie l'affichage, les vibrations, le partage, les rappels, le moteur simple, KataGo et la CSP. Captures et journaux : fichiers joints au passage.

Un simulateur ne dit rien des vraies vibrations, de la vitesse de KataGo ni de la mémoire : essai sur un vrai iPhone et un vrai Android avant l'envoi.

## Règles des stores, vérifiées le 25/12/2026

| Règle | Texte | Notre état |
|---|---|---|
| Apple, SDK | Xcode 26 et SDK iOS 26 au minimum ([Apple](https://developer.apple.com/news/upcoming-requirements/?id=04282026a)). Aucune date officielle trouvée pour le SDK 27 | Compilé avec Xcode 27 |
| Apple, 4.2 | Plus qu'un site emballé ([règles](https://developer.apple.com/app-store/review/guidelines/)) | Vibrations, partage, IA hors ligne, rappel du Go du jour |
| Apple, 5.1.1(v) | Jeu utilisable sans compte, suppression du compte dans l'application | Fait : #756, #114 |
| Apple, 1.2 | Filtrer, signaler, bloquer, contact publié | Fait dans l'application (#363, #531) ; contact à publier |
| Google, version d'Android | API 36 au minimum depuis le 31/08/2026 ([Android](https://developer.android.com/google/play/requirements/target-sdk)) | API 37 |
| Google, test fermé | Compte personnel : 12 testeurs inscrits 14 jours de suite, puis examen de 7 jours en général ([Google](https://support.google.com/googleplay/android-developer/answer/14151465?hl=en)) | À faire |

## Ce que seul Florian peut faire

1. **Type de compte : personnel**, choisi le 26/12/2026. Le nom légal est affiché comme vendeur, et Google impose le test à 12.
2. **Compte Google Play** : 25 $ une fois, pièce d'identité, et un téléphone Android pour la vérification ([étapes](https://support.google.com/googleplay/android-developer/answer/6112435?hl=en)). Les cartes prépayées sont refusées.
3. **Compte Apple Developer** : 99 $ par an, identifiant Apple avec double authentification ([inscription](https://developer.apple.com/programs/enroll/)).
4. **Trouver 12 testeurs Android** avec une adresse Google, qui restent inscrits 14 jours. En prévoir 15 à 20.
5. **Compléter les mentions légales** : identité, adresse, contact (`docs/juridique/mentions-legales.md`, `politique-confidentialite.md`). Les deux stores demandent une politique de confidentialité publiée.
6. **Déclarer son statut de professionnel ou non** (règlement européen DSA), dans les deux consoles.
7. **Garder les clés de signature** hors du dépôt et de toute conversation.
8. **Valider l'envoi** de chaque version.

## Reste à faire dans le code, avant l'envoi

- « À toi de jouer » dans l'application : un projet Firebase (Android) et une clé APNs (iPhone, compte Apple payé), puis l'envoi depuis `envoyer-rappels`.
- Liens mochi-go.app (défi, partie partagée) qui ouvrent l'application : il faut l'identifiant d'équipe Apple et l'empreinte de la clé Android. D'ici là, ils ouvrent le site.
- Signature et envoi depuis la CI, une fois les comptes ouverts.
- Captcha Turnstile : ne pas l'activer dans Supabase avant de l'avoir essayé dans l'application. Il bloquerait la connexion s'il refuse l'origine `capacitor://localhost`.
- Déclarations de confidentialité des deux consoles, à aligner sur `ios/App/App/PrivacyInfo.xcprivacy`.
