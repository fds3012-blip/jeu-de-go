// Mochi dans la partie de découverte (#745) : ses coups doux, et sa force qui suit l'écart.
import { describe, expect, it } from 'vitest';
import { groupAt, neighbors, newPosition, play, type Position } from '../go/rules';
import { PALIERS, choixMochi, coupDoux } from './mochiDecouverte';
import { rng } from './sim';

/** Positions de Blanc au trait, tirées de débuts de parties au hasard (graine fixe). */
function positions(): Position[] {
  const out: Position[] = [];
  for (let g = 1; g <= 30; g++) {
    const r = rng(g * 7919);
    let pos = newPosition(9);
    for (let k = 0; k < 25; k++) {
      const q = play(pos, Math.floor(r() * 81));
      if (typeof q === 'string') continue;
      pos = q;
      if (pos.toPlay === 2) out.push(pos);
    }
  }
  return out;
}

describe('coupDoux', () => {
  it('est légal, ne prend rien et ne met aucune pierre du joueur en atari', () => {
    for (const pos of positions()) for (const contact of [true, false]) {
      const m = coupDoux(pos, rng(m0(pos)), contact);
      if (m < 0) continue;
      const r = play(pos, m) as Position;
      expect(typeof r).toBe('object');
      expect(r.captures[2]).toBe(pos.captures[2]);
      for (const q of neighbors(9)[m]) if (r.board[q] === 1) expect(groupAt(r.board, 9, q).liberties.size).toBeGreaterThan(1);
    }
  });
  it('au contact : se colle aux pierres du joueur, et ne sauve pas une pierre en atari', () => {
    const pos = play(newPosition(9), 40) as Position;
    for (let g = 1; g < 20; g++) expect(neighbors(9)[40]).toContain(coupDoux(pos, rng(g * 101), true));
    const b = newPosition(9); b.board[40] = 2; for (const p of [31, 39, 41]) b.board[p] = 1; b.toPlay = 2;
    for (let g = 1; g < 40; g++) expect(coupDoux(b, rng(g * 101), true)).not.toBe(49);
  });
});
const m0 = (pos: Position) => 1 + pos.board.reduce((s, v, i) => s + v * i, 0);

describe('choixMochi', () => {
  const pos = play(newPosition(9), 40) as Position;
  it('devant ou à égalité, il joue doux ; plus il est mené, moins il laisse de place au hasard', () => {
    for (const avance of [-30, 0, PALIERS.at(-1)!.avance - 0.1]) expect(choixMochi(pos, 'terrain', avance, rng(5))).toHaveProperty('move');
    for (const p of PALIERS) expect(choixMochi(pos, 'terrain', p.avance, rng(5))).toEqual({ hasard: p.hasard });
    expect(choixMochi(pos, 'capture', 50, rng(5))).toHaveProperty('move');
  });
});
