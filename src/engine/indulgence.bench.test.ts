// Banc de Pomme indulgente (#744) : parties entières de débutants simulés (Noir) contre Pomme (Blanc), avec et sans l'ajustement
// pendant la partie. Désactivé par défaut (environ une minute par série de 60 parties).
//   INDULGENCE_BENCH=1 npx vitest run src/engine/indulgence.bench.test.ts
// Variables : INDULGENCE_PARTIES (60), INDULGENCE_GRAINE (25000), INDULGENCE_TAILLE (9), INDULGENCE_KOMI (0.5),
// INDULGENCE_DEBUTANTS (noms séparés par des virgules), INDULGENCE_QUAND (« avant » ou « apres »).
// Comptage japonais, comme l'app. Simulations en nombre fixe (250, sans plafond de temps) : séries reproductibles.
import { describe, it } from 'vitest';
import { groupAt, newPosition, play, type Color, type Position } from '../go/rules';
import { score } from '../go/score';
import { frontieresOuvertes, partieAvancee } from '../go/frontieres';
import { chooseMoveDetail, OPPONENTS } from './simple';
import { deadStones } from './dead';
import { isEye, rng } from './sim';

const env = process.env;
const PARTIES = Number(env.INDULGENCE_PARTIES ?? 60), GRAINE = Number(env.INDULGENCE_GRAINE ?? 25000);
const TAILLE = Number(env.INDULGENCE_TAILLE ?? 9), KOMI = Number(env.INDULGENCE_KOMI ?? 0.5);
const SANS_LIMITE = 600_000, MAX_COUPS = 200;

type Joueur = (pos: Position, graine: number) => number;

/** Débutant à règles simples : il voit une prise, un sauvetage ou un atari avec ces probabilités ; sinon, au hasard. */
const regles = (prise: number, sauve: number, atari: number): Joueur => (pos, graine) => {
  const r = rng(Math.imul(graine ^ 0x9e3779b9, 0x85ebca6b)), { size, board } = pos, c = pos.toPlay;
  const fini = partieAvancee(board) && !frontieresOuvertes(board, size).length;
  if (fini && pos.lastMove === -1) return -1;
  const owner = score(pos, 0, 'chinese').owner;
  const prises: number[] = [], sauvetages: number[] = [], ataris: number[] = [], autres: number[] = [];
  for (let p = 0; p < board.length; p++) {
    if (board[p] || isEye(board, size, p, c)) continue;
    const q = play(pos, p);
    if (typeof q === 'string') continue;
    if (q.captures[c] > pos.captures[c]) { prises.push(p); continue; }
    if (groupAt(q.board, size, p).liberties.size === 1) continue;
    const x = p % size, y = (p - x) / size;
    const vois = [x > 0 ? p - 1 : -1, x < size - 1 ? p + 1 : -1, y > 0 ? p - size : -1, y < size - 1 ? p + size : -1].filter(v => v >= 0);
    if (vois.some(v => board[v] === c && groupAt(board, size, v).liberties.size === 1)) sauvetages.push(p);
    else if (vois.some(v => board[v] === 3 - c && groupAt(q.board, size, v).liberties.size === 1)) ataris.push(p);
    if (!(fini && owner[p])) autres.push(p);
  }
  const tire = (l: number[]) => l[Math.floor(r() * l.length)];
  if (prises.length && r() < prise) return tire(prises);
  if (sauvetages.length && r() < sauve) return tire(sauvetages);
  if (ataris.length && r() < atari) return tire(ataris);
  return autres.length ? tire(autres) : -1;
};
const moteur = (hasard: number): Joueur => (pos, graine) =>
  chooseMoveDetail(pos, { ...OPPONENTS[0], hasard, ouverture: false }, { komi: KOMI, seed: graine, timeMs: SANS_LIMITE }).move;

const DEBUTANTS: Record<string, Joueur> = {
  hasard: regles(0, 0, 0), distrait: regles(0.5, 0.3, 0.2), attentif: regles(0.9, 0.7, 0.4),
  mochiDoux: moteur(0.5), anciennePomme: moteur(0.3),
};

function partie(noir: Joueur, indulgent: boolean, graine: number) {
  let pos = newPosition(TAILLE), passes = 0, n = 0, passesJoueur = 0;
  while (passes < 2 && n < MAX_COUPS) {
    const g = graine * 1000 + n;
    const m = pos.toPlay === 1 ? noir(pos, g)
      : chooseMoveDetail(pos, 'pomme', { komi: KOMI, seed: g, timeMs: SANS_LIMITE, accommodant: true, passesJoueur, indulgent }).move;
    if (m === -1) { passes++; if (pos.toPlay === 1) passesJoueur++; } else passes = 0;
    pos = play(pos, m) as Position;
    n++;
  }
  const s = score(pos, KOMI, 'japanese', new Set(deadStones(pos, { seed: graine, playouts: 400, timeMs: SANS_LIMITE })));
  return { gagne: s.winner === (1 as Color), ecart: s.black - s.white, coups: n, prises: pos.captures[1], perdues: pos.captures[2] };
}

describe.skipIf(env.INDULGENCE_BENCH !== '1')('banc : Pomme indulgente', () => {
  for (const nom of (env.INDULGENCE_DEBUTANTS ?? Object.keys(DEBUTANTS).join(',')).split(',')) {
    for (const quand of (env.INDULGENCE_QUAND ?? 'avant,apres').split(',')) {
      it(`${nom} contre Pomme (${quand})`, async () => {
        const ps = [];
        for (let i = 0; i < PARTIES; i++) { ps.push(partie(DEBUTANTS[nom], quand === 'apres', GRAINE + i)); await new Promise(r => setTimeout(r, 0)); }
        const med = (l: number[]) => [...l].sort((a, b) => a - b)[l.length >> 1], moy = (l: number[]) => +(l.reduce((a, b) => a + b, 0) / l.length).toFixed(1);
        console.info(JSON.stringify({ debutant: nom, quand, taille: TAILLE, komi: KOMI, graine: GRAINE, parties: PARTIES, victoires: ps.filter(p => p.gagne).length,
          ecartMedian: med(ps.map(p => p.ecart)), ecartAbsoluMedian: med(ps.map(p => Math.abs(p.ecart))), coups: med(ps.map(p => p.coups)), prises: moy(ps.map(p => p.prises)), perdues: moy(ps.map(p => p.perdues)) }));
      }, 3_600_000);
    }
  }
});
