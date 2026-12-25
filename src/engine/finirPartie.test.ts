// Mochi finit la partie à la place du débutant (#751) : plus aucun groupe incertain dans les 3 premières parties.
import { fromRows } from '../go/position';
import { modeComptage } from '../app/partie';
import { comptageFini, FIN, mortsEnFinissant } from './finirPartie';
import { proposeComptage } from './index';

const droite = (lignes: string[]) => [...lignes, ...Array(9 - lignes.length).fill('......XO.')];
const idx = (x: number, y: number) => y * 9 + x;
// Œil de trois points vide dans le coin : vit si Blanc joue, meurt si Noir joue. La preuve ne peut pas trancher.
const INSTABLE = droite(['...OX.XO.', 'OOOOX.XO.', 'XXXXX.XO.']);
const COIN = [idx(3, 0), idx(0, 1), idx(1, 1), idx(2, 1), idx(3, 1)];

describe('finir la partie (#751)', () => {
  it('groupe que le premier à jouer tue : Noir (le joueur) commence, Blanc est pris', () => {
    const { pos } = fromRows(INSTABLE, 2); // même si Blanc avait le trait
    expect(mortsEnFinissant(pos, COIN, { timeMs: 60_000 })).toEqual(COIN);
  });

  it('même position, couleurs inversées : le groupe du joueur vit', () => {
    const inverse = INSTABLE.map(l => l.replace(/[XO]/g, (c: string) => (c === 'X' ? 'O' : 'X')));
    const { pos } = fromRows(inverse, 1);
    expect(mortsEnFinissant(pos, COIN, { timeMs: 60_000 })).toEqual([]);
  });

  it('ne touche pas au plateau, et rien à faire sans groupe incertain', () => {
    const { pos } = fromRows(INSTABLE, 1), avant = [...pos.board];
    mortsEnFinissant(pos, COIN, { coups: 6, playouts: 50 });
    expect([...pos.board]).toEqual(avant);
    expect(mortsEnFinissant(pos, [])).toEqual([]);
  });

  it('borné : sans temps, la réponse arrive quand même', () => {
    const { pos } = fromRows(INSTABLE, 1), t0 = performance.now();
    mortsEnFinissant(pos, COIN, { timeMs: 0 });
    expect(performance.now() - t0).toBeLessThan(FIN.timeMs);
  });

  it('comptageFini : les morts s\'ajoutent, plus rien d\'incertain', () => {
    expect(comptageFini({ dead: [7], incertains: [1, 2, 3] }, [2, 1])).toEqual({ dead: [1, 2, 7], incertains: [] });
  });

  it('proposeComptage : automatique dans les 3 premières parties, au joueur ensuite', async () => {
    const { pos } = fromRows(INSTABLE, 1);
    const debut = await proposeComptage(pos, 6.5, { sur: true });
    expect(modeComptage(true, debut.incertains)).toBe('auto');
    expect(debut).toMatchObject({ dead: COIN, finis: COIN.length });
    const apres = await proposeComptage(pos, 6.5);
    expect(modeComptage(true, apres.incertains)).toBe('manuel');
    expect(apres.finis).toBeUndefined();
  });
});
