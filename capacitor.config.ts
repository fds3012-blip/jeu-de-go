import type { CapacitorConfig } from '@capacitor/cli';

// Applications iOS et Android (docs/ops/stores.md). `webDir` : sortie de `npm run build:natif`.
const config: CapacitorConfig = {
  appId: 'app.mochigo',
  appName: 'Mochi Go',
  webDir: 'dist-natif',
  // Fond de l'ouverture (index.html) : pas d'éclair blanc entre l'écran de lancement et la page.
  backgroundColor: '#1C1916',
  plugins: {
    // Rappel du Go du jour (#770). Rien ne s'affiche sur iPhone quand l'app est déjà ouverte.
    LocalNotifications: { smallIcon: 'ic_rappel', iconColor: '#34B07F', presentationOptions: [] },
  },
};

export default config;
