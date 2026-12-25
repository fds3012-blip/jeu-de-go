// Prises possibles (#764) : les pierres adverses qui n'ont plus qu'une liberté, regroupées par point à jouer.
// Lecture du plateau écrite par l'usine (tâche 13), relue et typée ici ; le tri « légal et sûr » passe par les règles.
import { groupAt, neighbors, play, type Color, type Position } from '../go/rules';

export interface Prise { point: number; pierres: number[] }

/** Toutes les prises en un coup de `moi`, la plus grosse d'abord (à égalité, le plus petit point). Ne regarde pas le ko. */
export function prisesPossibles(board: ArrayLike<number>, size: number, moi: Color): Prise[] {
  const eux = 3 - moi, nb = neighbors(size), vu = new Uint8Array(board.length), parLiberte = new Map<number, number[]>();
  for (let depart = 0; depart < board.length; depart++) {
    if (vu[depart] || board[depart] !== eux) continue;
    vu[depart] = 1;
    const pierres = [depart], libertes = new Set<number>();
    for (const p of pierres) for (const r of nb[p]) {
      if (board[r] === 0) libertes.add(r);
      else if (board[r] === eux && !vu[r]) { vu[r] = 1; pierres.push(r); }
    }
    if (libertes.size !== 1) continue;
    const [liberte] = libertes;
    parLiberte.set(liberte, [...(parLiberte.get(liberte) ?? []), ...pierres]);
  }
  return [...parLiberte]
    .map(([point, pierres]) => ({ point, pierres: pierres.sort((a, b) => a - b) }))
    .sort((a, b) => b.pierres.length - a.pierres.length || a.point - b.point);
}

/** Les prises légales (ko compris) dont la pierre posée garde deux libertés : pas de reprise immédiate. `moi` au trait. */
export function prisesSures(pos: Position, moi: Color): Prise[] {
  if (pos.toPlay !== moi) return [];
  return prisesPossibles(pos.board, pos.size, moi).filter(({ point }) => {
    const r = play(pos, point);
    return typeof r !== 'string' && groupAt(r.board, r.size, point).liberties.size >= 2;
  });
}
