// Bons coups fêtés (#737) : chaque détection, cas positifs et surtout négatifs (aucun compliment faux).
import { describe, expect, it } from 'vitest';
import { bonCoup, type BonCoup } from './bonCoup';
import { fromLabel, toLabel } from './coords';
import { fromRows } from './position';
import { newPosition, play, type Position } from './rules';
import { COUPS_424 } from '../app/partie424.fixture';

const pos = (rows: string[], trait: 1 | 2 = 1) => fromRows(rows, trait).pos;
const jouer = (p: Position, label: string): Position => {
  const r = play(p, fromLabel(label, p.size));
  if (typeof r === 'string') throw new Error(`${label} : ${r}`);
  return r;
};
const apres = (p: Position, label: string): BonCoup | null => bonCoup(p, jouer(p, label));
const labels = (b: BonCoup | null) => b?.pierres.map(p => toLabel(p, 9)).sort();

// X noir, O blanc. Noir en E5 met en atari D5 et E4 à la fois.
const DOUBLE = [
  '.........',
  '.........',
  '.........',
  '.........',
  '..XO.....',
  '...XOX...',
  '.........',
  '.........',
  '.........',
];

describe('double atari', () => {
  it('fêté quand un des deux groupes tombe quoi que réponde l’adversaire', () => {
    const b = apres(pos(DOUBLE), 'E5');
    expect(b?.type).toBe('double-atari');
    expect(labels(b)).toEqual(['D5', 'E4']);
  });
  it('tu si une réponse relie les deux groupes et les sauve', () => {
    const p = pos(DOUBLE);
    p.board[fromLabel('D4', 9)] = 0; // la liberté commune : Blanc D4 relie D5 et E4
    for (const l of ['D6', 'E3']) p.board[fromLabel(l, 9)] = 1;
    expect(apres(p, 'E5')).toBeNull();
  });
  it('tu si une pierre du joueur est en atari : l’adversaire prendrait en retour', () => {
    const p = pos(DOUBLE);
    for (const l of ['B5', 'C6', 'C4']) p.board[fromLabel(l, 9)] = 2;
    p.board[fromLabel('B5', 9)] = 0;
    expect(apres(p, 'E5')).toBeNull();
  });
  it('un seul groupe mis en atari ne suffit pas', () => {
    const p = pos(DOUBLE);
    p.board[fromLabel('F4', 9)] = 0;
    expect(apres(p, 'E5')).toBeNull();
  });
});

describe('sauvetage', () => {
  const EN_ATARI = [
    '.........',
    '.........',
    '...OO....',
    '..OXX....',
    '...OO....',
    '.........',
    '.........',
    '.........',
    '.........',
  ];
  it('fêté : deux pierres sorties de l’atari avec trois libertés', () => {
    const b = apres(pos(EN_ATARI), 'F6');
    expect(b).toMatchObject({ type: 'sauvetage', libertes: 3 });
    expect(labels(b)).toEqual(['D6', 'E6']);
  });
  it('tu à deux libertés : une échelle peut encore prendre le groupe', () => {
    const p = pos(EN_ATARI);
    p.board[fromLabel('F7', 9)] = 2;
    expect(apres(p, 'F6')).toBeNull();
  });
  it('tu pour une pierre seule', () => {
    const p = pos(EN_ATARI);
    p.board[fromLabel('D6', 9)] = 2;
    expect(apres(p, 'F6')).toBeNull();
  });
  it('tu si un autre groupe du joueur reste en atari', () => {
    const p = pos(EN_ATARI);
    p.board[fromLabel('A1', 9)] = 1; p.board[fromLabel('A2', 9)] = 2;
    expect(apres(p, 'F6')).toBeNull();
  });
  it('tu si le joueur ne répond pas à l’atari', () => {
    expect(apres(pos(EN_ATARI), 'A1')).toBeNull();
  });
});

describe('prise qui sauve', () => {
  const P = [
    '.........',
    '.........',
    '...OO....',
    '..OXX....',
    '...OOX...',
    '...XX....',
    '.........',
    '.........',
    '.........',
  ];
  it('fêtée : la prise sort le groupe de l’atari', () => {
    const b = apres(pos(P), 'C5');
    expect(b).toMatchObject({ type: 'prise-sauve', prises: 2 });
    expect(labels(b)).toEqual(['D6', 'E6']);
  });
  it('une prise sans groupe à sauver n’est pas un bon coup prouvé (la prise a déjà sa fête)', () => {
    const p = pos(P);
    p.board[fromLabel('D7', 9)] = 0;
    expect(apres(p, 'C5')).toBeNull();
  });
});

describe('partie réelle rejouée', () => {
  it('reste rare et rapide', () => {
    let p = newPosition(9), n = 0, coups = 0;
    const t0 = performance.now();
    for (const c of COUPS_424.match(/../g)!) {
      const r = play(p, c === 'tt' ? -1 : (c.charCodeAt(1) - 97) * 9 + c.charCodeAt(0) - 97);
      if (typeof r === 'string') break;
      if (bonCoup(p, r)) n++;
      p = r; coups++;
    }
    expect(coups).toBeGreaterThan(20);
    expect(n / coups).toBeLessThan(0.15);
    expect((performance.now() - t0) / coups).toBeLessThan(20);
  });
});
