// Mochi dans la partie de découverte (#745) : une vraie partie libre, où il s'adapte à quelqu'un qui n'a jamais joué.
// - But « capture » : il se colle aux pierres du joueur, ne prend rien et ne se sauve pas : il y a toujours quelque chose
//   à attraper. Le joueur joue où il veut ; c'est Mochi qui provoque les rencontres.
// - But « terrain » : sa force suit l'écart. Mené, il joue ses meilleurs coups ; devant, il joue doux (ni prise, ni atari).
// Logique pure : l'écran demande les coups au moteur simple (src/engine/index.ts) quand il faut réfléchir.
import { groupAt, neighbors, play, type Position } from '../go/rules';
import { plausibles } from './ouverture';
import { candidates } from './simple';

export type ButDecouverte = 'capture' | 'terrain';
/** Un coup tout de suite, ou une part de hasard à donner au moteur simple. */
export type ChoixMochi = { move: number } | { hasard: number };

/** Avance du joueur (points) à partir de laquelle Mochi se renforce, et la part de hasard qu'il garde. */
export const PALIERS: readonly { avance: number; hasard: number }[] = [
  { avance: 24, hasard: 0 },
  { avance: 14, hasard: 0.3 },
  { avance: 6, hasard: 0.65 },
];

/** Coup doux : plausible, sans prise ni atari sur le joueur. `contact` : collé à ses pierres, sans sauver les siennes. -1 : aucun. */
export function coupDoux(pos: Position, rand: () => number, contact = false): number {
  const { size, board, toPlay: c } = pos, o = 3 - c, nb = neighbors(size);
  const doux = candidates(pos, false).map(a => a.move).filter(p => {
    const r = play(pos, p) as Position;
    if (r.captures[c] > pos.captures[c]) return false;
    if (nb[p].some(q => r.board[q] === o && groupAt(r.board, size, q).liberties.size === 1)) return false;
    return !contact || !nb[p].some(q => board[q] === c && groupAt(board, size, q).liberties.size === 1);
  });
  const choix = plausibles(pos, doux, p => p);
  const colles = contact ? choix.filter(p => nb[p].some(q => board[q] === o)) : [];
  const liste = colles.length ? colles : choix;
  return liste.length ? liste[Math.floor(rand() * liste.length)] : -1;
}

/** Ce que Mochi fait au trait. `avance` : avance estimée du joueur, en points (sert au but « terrain »). */
export function choixMochi(pos: Position, but: ButDecouverte, avance: number, rand: () => number): ChoixMochi {
  const palier = but === 'terrain' ? PALIERS.find(p => avance >= p.avance) : undefined;
  if (palier) return { hasard: palier.hasard };
  const move = coupDoux(pos, rand, but === 'capture');
  return move >= 0 ? { move } : { hasard: 0.65 };
}
