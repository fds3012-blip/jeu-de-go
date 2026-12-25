// Paliers des adversaires KataGo (#765) : quand l'ordi mène, il lâche du lest comme Pomme (src/engine/indulgence.ts), mais
// avec l'avance et le territoire estimés par le réseau. Mesures : docs/game-design/paliers-caillou.md.
import type { Position } from '../../go/rules';
import { coupsIndulgents } from '../indulgence';
import { plausibles } from '../ouverture';
import { candidates } from '../simple';
import type { Analysis } from './search';

/** Coup doux tiré au hasard, ou `null` si l'ordi doit jouer comme d'habitude. `retenue` : points d'avance gardés avant de se calmer. */
export function coupDoux(a: Analysis, pos: Position, retenue: number, rand: () => number): number | null {
  // Le joueur a passé, ou la recherche conseille de passer : la politique de passe décide.
  if (pos.lastMove === -1 || !a.moves.length || a.moves[0].move === -1) return null;
  const signe = pos.toPlay === 1 ? 1 : -1;
  const coups = plausibles(pos, candidates(pos, false).map(c => c.move), m => m);
  const doux = coupsIndulgents(pos, coups, a.lead - retenue, p => signe * a.ownership[p]);
  return doux && doux[Math.floor(rand() * doux.length)];
}
