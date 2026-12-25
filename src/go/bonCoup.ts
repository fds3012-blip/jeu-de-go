// Bons coups fêtés pendant la partie (#737) : détection à partir des règles seules. Module pur, sans texte ni écran.
//
// Principe (le même que src/go/coach.ts) : un compliment faux abîme la confiance dans tout le reste. On ne fête donc
// qu'un fait vérifié sur le plateau ; dans le doute, `null`. Ces faits ne disent pas « le meilleur coup » : seule la
// revue avec KataGo le sait. Aucun n'est rendu si le joueur garde un groupe en atari après son coup.
//
// 1. double-atari  : le coup met en atari deux groupes adverses d'un coup, et quelle que soit la réponse (toutes sont
//                    essayées), le joueur peut encore prendre au moins un des deux.
// 2. prise-sauve   : le coup prend des pierres et sort de l'atari un groupe du joueur.
// 3. sauvetage     : le coup sort de l'atari un groupe d'au moins deux pierres, qui a maintenant trois libertés ou plus.
import { groupAt, play, type Color, type Position } from './rules';

export type BonCoup =
  | { type: 'double-atari'; pierres: number[]; groupes: number }
  | { type: 'prise-sauve'; pierres: number[]; prises: number }
  | { type: 'sauvetage'; pierres: number[]; libertes: number };

/** Pierres au moins dans un groupe sauvé sans prise : fuir avec une seule pierre est souvent un mauvais coup. */
export const SAUVETAGE_MIN_PIERRES = 2;
/** Libertés au moins après un sauvetage : à deux, une échelle peut encore prendre le groupe. */
export const SAUVETAGE_MIN_LIBERTES = 3;

/** Groupes de `c` qui n'ont plus qu'une liberté. */
function enAtari(pos: Position, c: Color): number[][] {
  const vu = new Uint8Array(pos.board.length), res: number[][] = [];
  for (let p = 0; p < pos.board.length; p++) {
    if (pos.board[p] !== c || vu[p]) continue;
    const g = groupAt(pos.board, pos.size, p);
    for (const s of g.stones) vu[s] = 1;
    if (g.liberties.size === 1) res.push(g.stones);
  }
  return res;
}

/** Le joueur au trait peut-il prendre tout de suite le groupe de la pierre `s` (ko compris) ? */
function prenable(pos: Position, s: number): boolean {
  if (pos.board[s] !== 3 - pos.toPlay) return false;
  const { liberties } = groupAt(pos.board, pos.size, s);
  if (liberties.size !== 1) return false;
  return typeof play(pos, [...liberties][0]) !== 'string';
}

/**
 * Quelle que soit la réponse (passe comprise), un des `groupes` reste prenable. L'adversaire ne peut rien prendre en
 * retour : aucun groupe du joueur n'est en atari (vérifié par `bonCoup`).
 */
function gagneUnGroupe(apres: Position, groupes: number[][]): boolean {
  for (let m = -1; m < apres.board.length; m++) {
    const r = play(apres, m);
    if (typeof r === 'string') continue;
    if (!groupes.some(g => prenable(r, g[0]))) return false;
  }
  return true;
}

/** Fait à fêter dans le coup que `avant.toPlay` vient de jouer (`apres`), ou `null`. */
export function bonCoup(avant: Position, apres: Position): BonCoup | null {
  const moi = avant.toPlay, coup = apres.lastMove;
  if (coup === null || coup < 0 || enAtari(apres, moi).length) return null;
  const sauves = enAtari(avant, moi).sort((a, b) => b.length - a.length);
  const prises = apres.captures[moi] - avant.captures[moi];
  if (prises > 0) return sauves.length ? { type: 'prise-sauve', pierres: sauves[0], prises } : null;
  const eux = (3 - moi) as Color, deja = new Set(enAtari(avant, eux).flat());
  const menaces = enAtari(apres, eux);
  if (menaces.filter(g => !g.some(s => deja.has(s))).length >= 2 && gagneUnGroupe(apres, menaces)) return { type: 'double-atari', pierres: menaces.flat(), groupes: menaces.length };
  if (sauves.length && sauves[0].length >= SAUVETAGE_MIN_PIERRES) {
    const libertes = groupAt(apres.board, apres.size, sauves[0][0]).liberties.size;
    if (libertes >= SAUVETAGE_MIN_LIBERTES) return { type: 'sauvetage', pierres: sauves[0], libertes };
  }
  return null;
}
