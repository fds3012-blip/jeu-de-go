// Bons coups fêtés pendant la partie (#737), côté écran : lequel dire, quand, et avec quels mots.
// Les faits viennent de src/go/bonCoup.ts (règles seules, vrais à coup sûr, sinon rien).
import { bonCoup, type BonCoup } from '../go/bonCoup';
import type { Position } from '../go/rules';
import { langue as langueCourante, traduire, type Langue } from '../content/i18n/secondaires';

export type { BonCoup } from '../go/bonCoup';

/** Demi-coups au moins entre deux bons coups fêtés : une fête à chaque coup n'en est plus une. */
export const ECART_BONS_COUPS = 4;

/**
 * Bon coup à fêter, ou `null`. `len` : longueur de l'historique après le coup ; `dernierA` : celle du dernier bon coup
 * fêté. Annuler puis rejouer le même coup ne le fête pas deux fois.
 */
export function bonCoupAFeter(avant: Position, apres: Position, len: number, dernierA: number | null): BonCoup | null {
  if (dernierA !== null && Math.abs(len - dernierA) < ECART_BONS_COUPS) return null;
  return bonCoup(avant, apres);
}

/** Le mot qui monte de la pierre. */
export const motBonCoup = (b: BonCoup, l: Langue = langueCourante()): string =>
  traduire(l, b.type === 'double-atari' ? 'bonCoup.mot.double' : 'bonCoup.mot.sauve');

/** La phrase de Mochi : ce que le coup a fait, jamais « le meilleur coup ». */
export function phraseBonCoup(b: BonCoup, nom: string, l: Langue = langueCourante()): string {
  switch (b.type) {
    case 'double-atari': return traduire(l, 'bonCoup.double', { nom, n: b.groupes });
    case 'prise-sauve': return traduire(l, 'bonCoup.priseSauve', { n: b.prises });
    case 'sauvetage': return traduire(l, 'bonCoup.sauvetage', { n: b.libertes });
  }
}
