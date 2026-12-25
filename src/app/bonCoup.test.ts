// #737 : rythme des bons coups fêtés, textes, et prises graduées (son, vibration).
import { describe, expect, it, vi } from 'vitest';
import { bonCoupAFeter, ECART_BONS_COUPS, motBonCoup, phraseBonCoup } from './bonCoup';
import { fromLabel } from '../go/coords';
import { newPosition, play, type Position } from '../go/rules';
import { hapticPrise, palierPrise, VIBRATIONS_PRISE } from '../ui/palierPrise';
import { setHapticsEnabled } from '../ui/haptics';

const suite = (coups: string[]) => coups.reduce<Position>((p, l) => play(p, fromLabel(l, 9)) as Position, newPosition(9));
const AVANT = ['C5', 'D5', 'F4', 'E4', 'D4', 'J9'];
const avant = suite(AVANT), apres = suite([...AVANT, 'E5']);

describe('bons coups : jamais deux fêtes de suite', () => {
  it('fêté la première fois, puis seulement après l’écart', () => {
    expect(bonCoupAFeter(avant, apres, 8, null)?.type).toBe('double-atari');
    expect(bonCoupAFeter(avant, apres, 8, 8 - ECART_BONS_COUPS + 1)).toBeNull();
    expect(bonCoupAFeter(avant, apres, 8, 8 - ECART_BONS_COUPS)).not.toBeNull();
  });
  it('annuler puis rejouer le même coup ne le fête pas deux fois', () => {
    expect(bonCoupAFeter(avant, apres, 8, 8)).toBeNull();
  });
});

describe('textes', () => {
  it('le mot et la phrase, en français et en anglais', () => {
    const b = bonCoupAFeter(avant, apres, 8, null)!;
    expect(motBonCoup(b, 'fr')).toBe('Double atari !');
    expect(phraseBonCoup(b, 'Pomme', 'fr')).toBe('Double atari ! Pomme ne peut pas sauver ses 2 groupes à la fois.');
    expect(phraseBonCoup({ type: 'prise-sauve', pierres: [1], prises: 1 }, 'Pomme', 'fr')).toContain('1 pierre et');
    expect(phraseBonCoup({ type: 'sauvetage', pierres: [1, 2], libertes: 3 }, 'Pomme', 'en')).toContain('3 liberties');
  });
});

describe('prises graduées', () => {
  it('trois paliers', () => {
    expect([1, 2, 3, 4, 5, 12].map(palierPrise)).toEqual([0, 0, 1, 1, 2, 2]);
  });
  it('la vibration suit la taille de la prise, reste brève et se coupe', () => {
    const vibre = vi.fn((_p: number | number[]) => true);
    vi.stubGlobal('navigator', { vibrate: vibre }); setHapticsEnabled(true);
    hapticPrise(2); hapticPrise(3); hapticPrise(7);
    expect(vibre.mock.calls.map(c => c[0])).toEqual(VIBRATIONS_PRISE.map(m => [...m]));
    for (const m of VIBRATIONS_PRISE) expect(m.reduce<number>((a, b) => a + b, 0)).toBeLessThanOrEqual(250);
    setHapticsEnabled(false); vibre.mockClear();
    expect(hapticPrise(7)).toBe(false);
    expect(vibre).not.toHaveBeenCalled();
    setHapticsEnabled(true); vi.unstubAllGlobals();
  });
});
