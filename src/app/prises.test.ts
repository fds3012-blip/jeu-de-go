import { describe, expect, it } from 'vitest';
import { prisesPossibles, prisesSures } from './prises';
import { fromRows } from '../go/position';
import { play, type Position } from '../go/rules';

const pos = (rows: string[], trait: 1 | 2 = 1) => fromRows(rows, trait).pos;
const lire = (rows: string[], moi: 1 | 2 = 1) => prisesPossibles(pos(rows).board, rows.length, moi);

describe('prisesPossibles', () => {
  it('la plus grosse d’abord, puis le plus petit point', () => {
    expect(lire(['OX...', '.....', '.XX..', 'XOO..', '.XX..'])).toEqual([{ point: 18, pierres: [16, 17] }, { point: 5, pierres: [0] }]);
    expect(lire(['OX.XO', '.....', '.....', '.....', '.....'])).toEqual([{ point: 5, pierres: [0] }, { point: 9, pierres: [4] }]);
  });
  it('deux groupes pris par le même coup sont comptés ensemble', () => {
    expect(lire(['.OX..', 'OX...', 'X....', '..XX.', '.XOO.'])).toEqual([{ point: 0, pierres: [1, 5] }, { point: 24, pierres: [22, 23] }]);
  });
  it('ne passe pas d’un bord à l’autre, et sert aussi Blanc', () => {
    expect(lire(['....O', 'X....', '.....', '.....', '.....'])).toEqual([]);
    expect(lire(['OXXO.', 'OXXO.', 'OXXO.', '.XO..', '.O...'], 2)).toEqual([{ point: 15, pierres: [1, 2, 6, 7, 11, 12, 16] }]);
  });
});

describe('prisesSures', () => {
  it('écarte le ko et la prise reprise aussitôt', () => {
    // Noir prend en B3 (point 11), mais sa pierre n'aurait qu'une liberté : Blanc la reprendrait.
    const p = pos(['.....', '.XO..', 'X.XO.', '.XO..', '.....'], 2);
    expect(prisesPossibles(p.board, 5, 2).map(x => x.point)).toContain(11);
    expect(prisesSures(p, 2)).toEqual([]);
    const apres = play(p, 11) as Position;
    expect(prisesSures(apres, 1)).toEqual([]);
  });
  it('garde une prise franche, seulement à ton tour', () => {
    const rows = ['.....', '..X..', '.XO..', '..X..', '.....'];
    expect(prisesSures(pos(rows), 1)).toEqual([{ point: 13, pierres: [12] }]);
    expect(prisesSures(pos(rows, 2), 1)).toEqual([]);
  });
});
