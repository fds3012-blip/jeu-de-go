// Finir la partie à la place du débutant (#751, 3 premières parties) : quand le comptage sûr (comptageSur.ts) laisse un
// groupe incertain, Mochi joue la suite « dans sa tête », les deux camps à la même force, le joueur (Noir) en premier.
// Un groupe incertain est mort s'il est pris dans cette suite, ou s'il y est mort à la fin ; sinon il est vivant.
// Le plateau du joueur ne change pas : seules les pierres mortes proposées en dépendent, et il peut les corriger.
//
// Noir commence : un groupe que le premier à jouer sauve ou tue n'a pas de bonne réponse, on le règle en faveur du débutant.
// D'abord la preuve exacte de preuve-vie-mort.ts, Noir au trait, pour les groupes à petit enclos ; puis la suite jouée pour
// les autres. Borné en coups et en temps ; simulations en nombre fixe par coup, sans DOM (tourne dans le Worker du moteur simple).
import { neighbors, play, type Position } from '../go/rules';
import { defautsDeZone, evaluer } from '../go/preuve-vie-mort';
import { enclos, PREUVE } from './comptageSur';
import { deadStones, groupesDiscutables, ownership, type ComptageAuto } from './dead';
import { chooseMove, opponent } from './simple';
import { now } from './sim';

export const FIN = { coups: 60, playouts: 500, timeMs: 1500 } as const;

export interface OptionsFin { coups?: number; playouts?: number; timeMs?: number; seed?: number }

/** Pierres de `incertains` mortes si la partie se finissait, Noir (le joueur) en premier. */
export function mortsEnFinissant(pos: Position, incertains: readonly number[], opts: OptionsFin = {}): number[] {
  if (!incertains.length) return [];
  const coups = opts.coups ?? FIN.coups, playouts = opts.playouts ?? FIN.playouts, seed = opts.seed ?? 751;
  const fin = now() + (opts.timeMs ?? FIN.timeMs), depart: Position = { ...pos, toPlay: 1, ko: -1, lastMove: null };
  const morts = new Set<number>(), reste = new Set(incertains), doute = new Set(incertains), voisins = neighbors(pos.size);
  // 1. Un groupe à petit enclos fermé : la recherche exacte dit s'il est pris quand Noir joue le premier.
  for (const { stones } of groupesDiscutables(pos)) {
    if (!reste.has(stones[0]) || now() > fin) continue;
    const zone = enclos(pos, stones[0]);
    if (!zone || defautsDeZone(pos, stones[0], zone).length) continue;
    // Un mur lui-même incertain ne prouve rien : la suite jouée tranche les deux ensemble.
    if (zone.some(q => voisins[q].some(r => doute.has(r) && pos.board[r] !== pos.board[stones[0]] && !zone.includes(r)))) continue;
    const v = evaluer(depart, stones[0], zone, PREUVE);
    if (!v) continue;
    for (const s of stones) { reste.delete(s); if (v < 0) morts.add(s); }
  }
  if (reste.size) {
    // 2. Les autres : la partie se joue jusqu'à deux passes. Le moteur vise la victoire, pas les points : très en avance, il
    // jouerait n'importe où. Un komi égal à l'avance estimée remet la partie à égalité, et chaque groupe compte.
    const komi = Math.round(ownership(pos, { seed, playouts: 400 }).reduce((s, v) => s + v, 0)) + 0.5;
    // Les deux camps jouent comme Caillou (il prend ce qui se prend et ferme ses frontières, sans hasard), sans le filtre des
    // coups plausibles (#488) : en fin de partie, le coup utile est souvent sur la première ligne.
    const finisseur = { ...opponent('caillou'), ouverture: false };
    let p = depart;
    for (let n = 0, passes = 0; n < coups && passes < 2 && now() < fin; n++) {
      const m = chooseMove(p, finisseur, { seed: seed + n, komi, playouts, timeMs: Math.max(0, fin - now()) });
      const suite = play(p, m);
      if (typeof suite === 'string') break;
      passes = m < 0 ? passes + 1 : 0;
      for (const s of reste) if (p.board[s] && !suite.board[s]) { morts.add(s); reste.delete(s); }
      p = suite;
    }
    for (const s of deadStones(p, { seed, playouts: 400 })) if (reste.has(s)) morts.add(s);
  }
  return incertains.filter(s => morts.has(s));
}

/** Comptage complet : les incertains de `c` sont tranchés par `morts` (voir `mortsEnFinissant`), il n'en reste aucun. */
export function comptageFini<C extends ComptageAuto>(c: C, morts: readonly number[]): C {
  return { ...c, dead: [...new Set([...c.dead, ...morts])].sort((x, y) => x - y), incertains: [] };
}
