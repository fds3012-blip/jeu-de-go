// Banc de Pomme indulgente (#744) : parties entières de débutants simulés (Noir) contre Pomme (Blanc), avec et sans l'ajustement
// pendant la partie. Désactivé par défaut (environ une minute par série de 60 parties).
//   INDULGENCE_BENCH=1 npx vitest run src/engine/indulgence.bench.test.ts
// Variables : INDULGENCE_PARTIES (60), INDULGENCE_GRAINE (25000), INDULGENCE_TAILLE (9), INDULGENCE_KOMI (0.5),
// INDULGENCE_DEBUTANTS (noms séparés par des virgules), INDULGENCE_QUAND (« avant » ou « apres »),
// INDULGENCE_ADVERSAIRE (pomme, caillou, ou bambou : voir les prérequis de echelle.bench.test.ts), INDULGENCE_VICTOIRES (0 : palier de l'adversaire), INDULGENCE_SIMULATIONS (1000 :
// Caillou à pleine force, bridé pour que le banc se termine ; dans l'app il en fait autant que 600 ms le permettent).
// Comptage japonais, comme l'app. Simulations en nombre fixe (250, sans plafond de temps) : séries reproductibles.
import { readFileSync } from 'node:fs';
import { beforeAll, describe, it } from 'vitest';
import { groupAt, newPosition, play, type Color, type Position } from '../go/rules';
import { score } from '../go/score';
import { frontieresOuvertes, partieAvancee } from '../go/frontieres';
import { chooseMoveDetail, opponent, OPPONENTS, type OpponentId } from './simple';
import { palier } from './indulgence';
import { bestMoveExplique, setKataGo, type KataGoBackend } from './index';
import { gunzip, parseNet } from './katago/parse';
import { TfNet } from './katago/net';
import { search } from './katago/search';
import { deadStones } from './dead';
import { isEye, rng } from './sim';

const env = process.env;
const PARTIES = Number(env.INDULGENCE_PARTIES ?? 60), GRAINE = Number(env.INDULGENCE_GRAINE ?? 25000);
const TAILLE = Number(env.INDULGENCE_TAILLE ?? 9), KOMI = Number(env.INDULGENCE_KOMI ?? 0.5);
const ADVERSAIRE = (env.INDULGENCE_ADVERSAIRE ?? 'pomme') as OpponentId, VICTOIRES = Number(env.INDULGENCE_VICTOIRES ?? 0);
const SIMULATIONS = Math.min(opponent(ADVERSAIRE).playouts, Number(env.INDULGENCE_SIMULATIONS ?? 1000));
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
  // Pour Caillou : la Pomme de l'échelle, et un joueur en progrès, qui la bat environ 3 fois sur 4 au komi 6,5.
  pomme: (pos, graine) => chooseMoveDetail(pos, 'pomme', { komi: KOMI, seed: graine, timeMs: SANS_LIMITE }).move,
  progres: (pos, graine) => chooseMoveDetail(pos, 'caillou', { komi: KOMI, seed: graine, timeMs: SANS_LIMITE, playouts: 250, hasard: 0.35 }).move,
};

/** Coup de l'adversaire. KataGo passe par `bestMoveExplique`, comme dans l'app, sans le plafond de temps. */
async function coupAdverse(pos: Position, opts: Parameters<typeof chooseMoveDetail>[2]): Promise<number> {
  return (opponent(ADVERSAIRE).katago ? await bestMoveExplique(pos, ADVERSAIRE, opts) : chooseMoveDetail(pos, ADVERSAIRE, opts)).move;
}
async function chargerKataGo(): Promise<void> {
  const tf = await import('@tensorflow/tfjs'), natif = '@tensorflow/tfjs-node';
  try { await import(/* @vite-ignore */ natif); await tf.setBackend('tensorflow'); } catch { await tf.setBackend('cpu'); }
  const net = new TfNet(tf, parseNet(await gunzip(new Uint8Array(readFileSync('public/models/g170-b6c96-s175395328-d26788732.bin.gz')))));
  setKataGo({ info: { state: 'pret' }, analyze: (pos: Position, o: { komi: number; visits: number }) => search(net, pos, { komi: o.komi, visits: o.visits }) } as unknown as KataGoBackend);
}

async function partie(noir: Joueur, apres: boolean, graine: number) {
  let pos = newPosition(TAILLE), passes = 0, n = 0, passesJoueur = 0;
  while (passes < 2 && n < MAX_COUPS) {
    const g = graine * 1000 + n;
    const m = pos.toPlay === 1 ? noir(pos, g)
      : await coupAdverse(pos, { komi: KOMI, seed: g, timeMs: SANS_LIMITE, playouts: SIMULATIONS, accommodant: ADVERSAIRE === 'pomme', passesJoueur, ...(apres ? palier(ADVERSAIRE, VICTOIRES) : {}) });
    if (m === -1) { passes++; if (pos.toPlay === 1) passesJoueur++; } else passes = 0;
    pos = play(pos, m) as Position;
    n++;
  }
  const s = score(pos, KOMI, 'japanese', new Set(deadStones(pos, { seed: graine, playouts: 400, timeMs: SANS_LIMITE })));
  return { gagne: s.winner === (1 as Color), ecart: s.black - s.white, coups: n, prises: pos.captures[1], perdues: pos.captures[2] };
}

describe.skipIf(env.INDULGENCE_BENCH !== '1')('banc : Pomme indulgente', () => {
  if (opponent(ADVERSAIRE).katago) beforeAll(chargerKataGo, 60_000);
  for (const nom of (env.INDULGENCE_DEBUTANTS ?? Object.keys(DEBUTANTS).join(',')).split(',')) {
    for (const quand of (env.INDULGENCE_QUAND ?? 'avant,apres').split(',')) {
      it(`${nom} contre ${ADVERSAIRE} (${quand})`, async () => {
        const ps = [];
        for (let i = 0; i < PARTIES; i++) { ps.push(await partie(DEBUTANTS[nom], quand === 'apres', GRAINE + i)); await new Promise(r => setTimeout(r, 0)); }
        const med = (l: number[]) => [...l].sort((a, b) => a - b)[l.length >> 1], moy = (l: number[]) => +(l.reduce((a, b) => a + b, 0) / l.length).toFixed(1);
        console.info(JSON.stringify({ debutant: nom, adversaire: ADVERSAIRE, victoires_avant: VICTOIRES, quand, taille: TAILLE, komi: KOMI, graine: GRAINE, parties: PARTIES, victoires: ps.filter(p => p.gagne).length,
          ecartMedian: med(ps.map(p => p.ecart)), ecartAbsoluMedian: med(ps.map(p => Math.abs(p.ecart))), coups: med(ps.map(p => p.coups)), prises: moy(ps.map(p => p.prises)), perdues: moy(ps.map(p => p.perdues)) }));
      }, 3_600_000);
    }
  }
});
