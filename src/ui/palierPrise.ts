// Prises du joueur graduées (#737). Fichier à part de haptics.ts, qui est dans le JS initial : ceci arrive avec la partie.
import { vibrate, VIBRATIONS } from './haptics';

/**
 * Taille d'une prise : le son, la vibration et le plateau montent avec elle.
 * 0 : une ou deux pierres ; 1 : trois ou quatre ; 2 : cinq et plus, rare en 9 × 9.
 */
export type PalierPrise = 0 | 1 | 2;
export const palierPrise = (n: number): PalierPrise => (n >= 5 ? 2 : n >= 3 ? 1 : 0);

/** Une vibration par palier : plus longue, jamais plus d'un quart de seconde. */
export const VIBRATIONS_PRISE = [VIBRATIONS.capture, [20, 40, 30], [20, 35, 25, 35, 45]] as const;
export const hapticPrise = (n: number): boolean => vibrate([...VIBRATIONS_PRISE[palierPrise(n)]]);
