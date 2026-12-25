import type { CapacitorConfig } from '@capacitor/cli';

// Applications iOS et Android (docs/ops/stores.md). `webDir` : sortie de `npm run build:natif`.
const config: CapacitorConfig = {
  appId: 'app.mochigo',
  appName: 'Mochi Go',
  webDir: 'dist-natif',
  // Fond de l'ouverture (index.html) : pas d'éclair blanc entre l'écran de lancement et la page.
  backgroundColor: '#1C1916',
};

export default config;
