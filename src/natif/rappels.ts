// Rappel du Go du jour dans les applications (#770) : posé sur le téléphone, sans compte, sans serveur et hors ligne.
// Le site garde les notifications web (src/app/rappel.ts), qu'une WebView ne reçoit pas.
// Reposé à chaque ouverture et chaque fois que l'app passe au second plan : rien ne sonne un jour déjà joué.
import { App } from '@capacitor/app';
import { Capacitor } from '@capacitor/core';
import { LocalNotifications } from '@capacitor/local-notifications';
import { chargeDuJour, URL_RAPPEL } from '../../supabase/functions/envoyer-rappels/logique';
import { goDuJourFaitAppareil, serieGardeeAppareil } from '../app/defiAppareil';
import { numeroDuJour } from '../app/goDuJour';
import { HEURES, etatRappel } from '../app/rappelEtat';
import { langue, t } from '../content/i18n/secondaires';
import { JOURS_POSES, prochainsRappels } from './planRappels';

const CANAL = 'rappel-du-jour';

/** Demande la permission si le téléphone ne l'a pas encore fait. À appeler à la suite d'un geste du joueur. */
export async function autoriser(): Promise<boolean> {
  return (await LocalNotifications.requestPermissions()).display === 'granted';
}

async function reposer(): Promise<void> {
  const { actif, moment } = etatRappel();
  if (!actif) {
    await LocalNotifications.cancel({ notifications: Array.from({ length: JOURS_POSES }, (_, i) => ({ id: i + 1 })) });
    return;
  }
  // `schedule` demanderait la permission lui-même : jamais sans un geste du joueur.
  if ((await LocalNotifications.checkPermissions()).display !== 'granted') return;
  if (Capacitor.getPlatform() === 'android') await LocalNotifications.createChannel({ id: CANAL, name: t('rappel.interrupteur'), importance: 3 });
  const maintenant = new Date();
  const numero = numeroDuJour(maintenant);
  const fait = goDuJourFaitAppareil(numero) || serieGardeeAppareil(numero);
  await LocalNotifications.schedule({
    notifications: prochainsRappels(maintenant, HEURES[moment], fait).map(({ le, jour }, i) => {
      const { titre, texte } = chargeDuJour(langue(), jour);
      // Heure à quelques minutes près : l'heure exacte ouvrirait un écran de réglages d'Android.
      return { id: i + 1, title: titre, body: texte, channelId: CANAL, isExactNotification: false, schedule: { at: le, allowWhileIdle: true } };
    }),
  });
}

let file: Promise<unknown> = Promise.resolve();
/** Pose ou retire les rappels selon le réglage du joueur, une demande à la fois. */
export function poserRappels(): Promise<void> {
  const suite = file.then(reposer);
  file = suite.catch(() => {});
  return suite;
}

export function suivreRappels(): void {
  const poser = () => { poserRappels().catch((e: unknown) => console.warn('Rappels non posés', e)); };
  poser();
  void App.addListener('pause', poser);
  // Rappel touché : même adresse que sur le site, qui ouvre le Go du jour et le mesure.
  void LocalNotifications.addListener('localNotificationActionPerformed', ({ actionId }) => {
    if (actionId === 'tap') location.replace(URL_RAPPEL);
  });
}
