// « Un défi par jour » (issue #199) : branchement de defi.ts sur le stockage de l'appareil.
import { compteDansSerie, faitApres, goDuJourFait, lireFait, type Defi } from './defi';
import { SERIE_KEY, numeroDuJour, type Serie, type Version } from './goDuJour';
import { COTE_KEY } from './coteEtat';
import { CONNAIT_GO_KEY } from './connaitGo';
import { VERSION_KEY, choisirVersion } from './versionDuJour';
import { reussirAppareil } from './gelAppareil';
import { readLocal, writeLocal } from './hooks';

/** Numéro du dernier Go du jour réussi sur cet appareil (depuis #199). */
export const DU_JOUR_FAIT_KEY = 'go.go-du-jour.fait.v1';

/** Le Go du jour n° `numero` est-il réussi sur cet appareil ? */
export function goDuJourFaitAppareil(numero: number): boolean {
  return goDuJourFait(readLocal<Serie | null>(SERIE_KEY, null), lireFait(readLocal<unknown>(DU_JOUR_FAIT_KEY, null)), numero);
}

/** #743 : version du Go du jour n° `numero` à montrer sur cet appareil (accueil et Problèmes). */
export const versionAppareil = (numero: number): Version => choisirVersion({
  numero, fait: goDuJourFaitAppareil(numero), garde: readLocal<unknown>(VERSION_KEY, null),
  cote: readLocal<unknown>(COTE_KEY, null), connaitGo: readLocal<unknown>(CONNAIT_GO_KEY, null),
});

/** #743 : garde la version choisie par le joueur (`choix`), ou celle qu'il vient de réussir (`fait`). */
export function garderVersion(v: { choix: Version } | { fait: [numero: number, version: Version] }): void {
  writeLocal(VERSION_KEY, { ...readLocal<object | null>(VERSION_KEY, null), ...v });
}

/** #U5 : la série est-elle gardée aujourd'hui (n° `numero`), par le Go du jour ou par n'importe quel autre défi ? */
export const serieGardeeAppareil = (numero: number): boolean => readLocal<Serie | null>(SERIE_KEY, null)?.dernier === numero;

/**
 * Un défi du jour vient d'être relevé : série de l'appareil (et gel gagné tous les 7 jours) si ce défi compte,
 * repère du Go du jour. Idempotent dans la journée : la série n'avance qu'une fois par jour.
 * Rend la série après coup et `gagne` (gel gagné à l'instant).
 */
export function validerDefi(defi: Defi, maintenant: Date = new Date()): { serie: Serie | null; gagne: boolean } {
  const numero = numeroDuJour(maintenant);
  const serie = readLocal<Serie | null>(SERIE_KEY, null);
  writeLocal(DU_JOUR_FAIT_KEY, faitApres(lireFait(readLocal<unknown>(DU_JOUR_FAIT_KEY, null)), serie, defi, numero));
  if (!compteDansSerie(defi)) return { serie, gagne: false };
  return reussirAppareil(serie, numero);
}
