import { describe, expect, it } from 'vitest';
import { choisir, imagesDuRejeu, plusBeauCoup, type Faits } from './beauCoup';
import { fromLabel } from '../go/coords';
import { newPosition, play, type Position } from '../go/rules';

const f = (coup: number, o: Partial<Faits> = {}): Faits => ({ coup, prises: 0, perduesApres: 0, sauvees: 0, groupesMenaces: 0, ...o });
function partie(...coups: string[]): Position[] {
  const h = [newPosition(9)];
  for (const c of coups) {
    const r = play(h[h.length - 1], c === 'passe' ? -1 : fromLabel(c, 9)!);
    if (typeof r === 'string') throw new Error(`${c} : ${r}`);
    h.push(r);
  }
  return h;
}

describe('plus beau coup (#760)', () => {
  it('sans fait à montrer : rien', () => {
    expect(choisir([])).toBeNull();
    expect(choisir([f(1), f(5, { prises: 1, perduesApres: 1 })])).toBeNull();
  });
  it('la plus grosse prise ; à égalité, la dernière', () => {
    expect(choisir([f(3, { prises: 5 }), f(9, { prises: 1 })])).toEqual({ coup: 3, genre: 'capture', n: 5 });
    expect(choisir([f(3, { prises: 2 }), f(9, { prises: 2 })])).toEqual({ coup: 9, genre: 'capture', n: 2 });
  });
  it('une prise reperdue aussitôt vaut moins', () => {
    expect(choisir([f(3, { prises: 3, perduesApres: 2 }), f(9, { prises: 2 })])?.coup).toBe(9);
  });
  it('groupe sauvé, double atari, prise qui sauve', () => {
    expect(choisir([f(3, { sauvees: 4 })])).toEqual({ coup: 3, genre: 'save', n: 4 });
    expect(choisir([f(3, { groupesMenaces: 2 })])).toEqual({ coup: 3, genre: 'double', n: 2 });
    expect(choisir([f(3, { prises: 1, sauvees: 2 })])).toEqual({ coup: 3, genre: 'capture-save', n: 1 });
  });
  it('sur une vraie partie : la prise de Noir, jamais celle de Blanc', () => {
    expect(plusBeauCoup(partie('D5', 'E5', 'F5', 'J9', 'E6', 'J8', 'E4', 'A1'))).toEqual({ coup: 7, genre: 'capture', n: 1 });
    expect(plusBeauCoup(partie('E5', 'D5', 'J9', 'F5', 'J8', 'E6', 'J7', 'E4', 'passe', 'passe'))).toBeNull();
  });
  it('rejeu : trois positions avant, le coup, la réponse après une seconde ; jamais plus de 3 secondes', () => {
    expect(imagesDuRejeu(5, 9)).toEqual([{ position: 2, a: 0 }, { position: 3, a: 500 }, { position: 4, a: 1000 }, { position: 5, a: 1500 }, { position: 6, a: 2500 }]);
    expect(imagesDuRejeu(1, 1)).toEqual([{ position: 0, a: 0 }, { position: 1, a: 500 }]);
    expect(() => imagesDuRejeu(4, 3)).toThrow(RangeError);
  });
});
