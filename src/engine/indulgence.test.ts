import { describe, expect, it } from 'vitest';
import { newPosition, play, type Color, type Position } from '../go/rules';
import { AVANCE_CASANIERE, AVANCE_DOUCE, coupPaisible, coupsIndulgents, humeur, palier, pommeIndulgente, RETENUES_BAMBOU, RETENUES_CAILLOU, VICTOIRES_POMME_INDULGENTE } from './indulgence';
import { candidates, chooseMove } from './simple';

const N = 9, at = (x: number, y: number) => y * N + x;
function lire(rows: string[], toPlay: Color): Position {
  const pos = newPosition(N);
  rows.forEach((r, y) => [...r].forEach((ch, x) => { if (ch !== '.') pos.board[y * N + x] = ch === 'X' ? 1 : 2; }));
  return { ...pos, toPlay, lastMove: at(8, 8) };
}
const joue = (pos: Position, indulgent: boolean, seed: number) => chooseMove(pos, 'pomme', { seed, komi: 0.5, timeMs: 60_000, indulgent });

// Blanc (Pomme) tient presque tout. La pierre noire en C7 (2, 2) n'a plus qu'une liberté : C8 (2, 1).
const MENE = lire([
  '.........',
  '.........',
  '.OXO.....',
  '..O...O..',
  '.........',
  '..O...O..',
  '....O....',
  '.X.......',
  'X........',
], 2);
const PRISE = at(2, 1);

describe('humeur de Pomme', () => {
  it('normale si elle est derrière, douce à l’approche, casanière devant', () => {
    expect([-40, AVANCE_DOUCE - 0.1, AVANCE_DOUCE, AVANCE_CASANIERE - 0.1, AVANCE_CASANIERE, 40].map(humeur))
      .toEqual(['normale', 'normale', 'douce', 'douce', 'casaniere', 'casaniere']);
  });
});

describe('coup paisible', () => {
  it('ni prise, ni atari, ni sauvetage', () => {
    expect(coupPaisible(MENE, PRISE)).toBe(false); // prend C7
    expect(coupPaisible(MENE, at(6, 7))).toBe(true);
    expect(coupPaisible(MENE, at(0, 7))).toBe(false); // atari sur A1
    expect(coupPaisible({ ...MENE, toPlay: 1 }, PRISE)).toBe(false); // Noir sauverait C7
  });
});

describe('coups indulgents', () => {
  const coups = candidates(MENE, false).map(c => c.move);
  const droite = (p: number) => (p % N >= 5 ? 1 : 0);
  it('derrière : rien ne change', () => expect(coupsIndulgents(MENE, coups, AVANCE_DOUCE - 1, droite)).toBeNull());
  it('à l’approche : coups paisibles ; devant : chez elle seulement', () => {
    const doux = coupsIndulgents(MENE, coups, AVANCE_DOUCE, droite)!, maison = coupsIndulgents(MENE, coups, AVANCE_CASANIERE, droite)!;
    expect(doux).not.toContain(PRISE);
    expect(doux.length).toBeGreaterThan(maison.length);
    expect(maison.length).toBeGreaterThan(0);
    expect(maison.every(p => p % N >= 5)).toBe(true);
  });
  it('aucun coup paisible : elle joue comme d’habitude', () => expect(coupsIndulgents(MENE, [PRISE], 40, droite)).toBeNull());
});

describe('Pomme pendant une partie', () => {
  const graines = Array.from({ length: 40 }, (_, i) => 100 + i);
  it('devant, elle laisse la prise ; sans l’ajustement, elle la joue parfois', () => {
    expect(graines.some(g => joue(MENE, false, g) === PRISE)).toBe(true);
    for (const g of graines) {
      const m = joue(MENE, true, g);
      expect(m).not.toBe(PRISE);
      expect(typeof play(MENE, m)).not.toBe('string');
    }
  });
  it('loin derrière, elle joue exactement comme la Pomme de l’échelle', () => {
    const board = MENE.board.map(v => (v ? 3 - v : 0)) as Int8Array; // couleurs inversées : Noir tient tout
    const derriere: Position = { ...MENE, board };
    for (const g of graines) expect(joue(derriere, true, g)).toBe(joue(derriere, false, g));
  });
});

describe('Pomme indulgente (#744)', () => {
  it('Pomme seulement, jusqu’à ta 3e victoire contre elle', () => {
    expect([undefined, 0, 2, 3, 10].map(v => pommeIndulgente('pomme', v))).toEqual([true, true, true, false, false]);
    expect(VICTOIRES_POMME_INDULGENTE).toBe(3);
    expect(pommeIndulgente('caillou', 0)).toBe(false);
  });
});

describe('paliers de Caillou (#758)', () => {
  const joueCaillou = (pos: Position, opts: object, seed: number) => chooseMove(pos, 'caillou', { seed, komi: 6.5, timeMs: 60_000, playouts: 250, ...opts });
  const graines = Array.from({ length: 30 }, (_, i) => 100 + i);
  it('se calme de plus en plus tard, une marche par victoire contre lui, puis sa force de l’échelle', () => {
    expect([undefined, 0, 1, 2, 3].map(v => palier('caillou', v).retenue)).toEqual([0, ...RETENUES_CAILLOU]);
    expect([...RETENUES_CAILLOU].sort((a, b) => a - b)).toEqual(RETENUES_CAILLOU);
    expect([4, 50].map(v => palier('caillou', v))).toEqual([{}, {}]);
  });
  it('Bambou : même règle, jamais plus doux que Caillou', () => {
    expect([undefined, 0, 1, 2, 3].map(v => palier('bambou', v).retenue)).toEqual([RETENUES_BAMBOU[0], ...RETENUES_BAMBOU]);
    RETENUES_BAMBOU.forEach((r, i) => expect(r).toBeGreaterThanOrEqual(RETENUES_CAILLOU[i]));
    expect([...RETENUES_BAMBOU].sort((a, b) => a - b)).toEqual(RETENUES_BAMBOU);
    expect(palier('bambou', 4)).toEqual({});
  });
  it('les autres adversaires ne changent pas', () => {
    expect([palier('pomme', 0), palier('pomme', 3), palier('renard', 0)]).toEqual([{ indulgent: true }, {}, {}]);
  });
  it('nettement devant, il laisse la prise au 1er palier', () => {
    for (const g of graines) expect(joueCaillou(MENE, palier('caillou', 0), g)).not.toBe(PRISE);
  });
  it('tant qu’il ne lâche pas de lest, le hasard ne lui fait jamais oublier une prise', () => {
    const dur = { ...palier('caillou', 0), retenue: 1000 };
    for (const g of graines) expect(joueCaillou(MENE, dur, g)).toBe(PRISE);
    expect(graines.some(g => joueCaillou(MENE, { ...dur, hasard: 1, prisesDAbord: false }, g) !== PRISE)).toBe(true);
  });
});
