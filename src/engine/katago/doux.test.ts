// Paliers des adversaires KataGo (#765). Faux moteur : aucune inférence.
import { afterEach, describe, expect, it } from 'vitest';
import { bestMove, setKataGo, type Analysis, type KataGoBackend } from '../index';
import { newPosition, type Color, type Position } from '../../go/rules';
import { rng } from '../sim';
import { coupDoux } from './doux';

const N = 9, at = (x: number, y: number) => y * N + x;
// La pierre en (4, 4) n'a plus qu'une liberté : (4, 5) la prend.
const PRISE = at(4, 5);
function position(ordi: Color, lastMove = at(8, 8)): Position {
  const p = newPosition(N);
  for (const q of [at(3, 4), at(5, 4), at(4, 3)]) p.board[q] = ordi;
  p.board[at(4, 4)] = 3 - ordi;
  return { ...p, toPlay: ordi, lastMove };
}
/** L'ordi mène de `lead` points et tient la moitié gauche du plateau. */
const analyse = (ordi: Color, lead: number, move = PRISE): Analysis => ({
  moves: [{ move, visits: 10, prior: 1, winrate: 0.9, lead, scoreLoss: 0 }], winrate: 0.9, lead, visits: 10, ms: 1, engine: 'faux',
  ownership: Float32Array.from({ length: N * N }, (_, p) => (p % N < 5 ? 0.9 : -0.9) * (ordi === 1 ? 1 : -1)),
});
const tirages = (ordi: Color, lead: number, retenue: number) => Array.from({ length: 40 }, (_, i) => coupDoux(analyse(ordi, lead), position(ordi), retenue, rng(1000 + i * 77)));

describe('coup doux de KataGo', () => {
  for (const ordi of [1, 2] as const) {
    it(`${ordi === 1 ? 'Noir' : 'Blanc'} : nettement devant, il joue chez lui et laisse la prise`, () => {
      for (const m of tirages(ordi, 30, 10)) { expect(m).not.toBe(PRISE); expect(m! % N).toBeLessThan(5); }
    });
  }
  it('la retenue repousse le moment où il se calme', () => {
    expect(tirages(2, 14, 20).every(m => m === null)).toBe(true);
    expect(tirages(2, 14, 10).every(m => m !== null)).toBe(true);
  });
  it('ne touche pas à la politique de passe', () => {
    expect(coupDoux(analyse(2, 50), position(2, -1), 0, rng(1))).toBeNull();
    expect(coupDoux(analyse(2, 50, -1), position(2), 0, rng(1))).toBeNull();
  });
});

describe('Bambou dans une partie', () => {
  afterEach(() => setKataGo(undefined));
  const joue = (opts: object, seed: number) => {
    setKataGo({ info: { state: 'pret' }, analyze: async () => analyse(2, 30) } as unknown as KataGoBackend);
    return bestMove(position(2), 'bambou', { seed, ...opts });
  };
  it('avec le palier, il laisse la prise ; sans, il la joue', async () => {
    const graines = Array.from({ length: 10 }, (_, i) => i + 1);
    for (const g of graines) expect(await joue({ indulgent: true, retenue: 10 }, g)).not.toBe(PRISE);
    const sans = await Promise.all(graines.map(g => joue({}, g)));
    expect(sans).toContain(PRISE);
  });
});
