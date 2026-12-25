// Partie de découverte (#524, libre depuis #745) : règles expliquées quand elles arrivent, sauvegarde et reprise, aide,
// fin et comptage, textes dans la langue de l'interface, premier rendu de l'écran.
import { renderToStaticMarkup } from 'react-dom/server';
import { DECOUVERTE_EN } from '../content/decouverte.en';
import { DECOUVERTE_FR, type CleDecouverte } from '../content/decouverte.fr';
import { choisirLangue } from '../content/i18n';
import { fromLabel } from '../go/coords';
import { groupAt, newPosition, play, type Color, type Position } from '../go/rules';
import {
  AVANCEMENT_VIDE, COUPS_CAPTURE_MAX, DECOUVERTE_KEY, NOTIONS, aideLibre, ajouterCoup, butApres, dansSonTerrain, lireAvancement, momentDe, pointsActuels,
  rejouer, resultat, td, terrains, toutFerme, type Notion,
} from './decouverte';
import { etatDecouverte } from './decouverteEtat';
import { PartieDecouverte } from './PartieDecouverte';

/** Plateau 9 × 9 dessiné ligne par ligne (X Noir, O Blanc). */
function dessin(lignes: string[], toPlay: Color = 1, captures: Position['captures'] = [0, 0, 0]): Position {
  const pos = newPosition(9);
  lignes.forEach((l, y) => [...l].forEach((c, x) => { pos.board[y * 9 + x] = c === 'X' ? 1 : c === 'O' ? 2 : 0; }));
  return { ...pos, toPlay, captures };
}
const P = (s: string) => fromLabel(s, 9);
const vide = '.........';
const suite = (...pts: string[]) => pts.reduce((c, p) => ajouterCoup(c, P(p)), '');
const TOUTES = [...NOTIONS];

const rendu = () => renderToStaticMarkup(<PartieDecouverte onFin={() => {}} onQuitter={() => {}} />).replace(/[\u00a0\u202f]/g, ' ');
const stock = new Map<string, string>();
beforeEach(() => {
  stock.clear();
  vi.stubGlobal('localStorage', {
    getItem: (k: string) => stock.get(k) ?? null,
    setItem: (k: string, v: string) => { stock.set(k, v); },
    removeItem: (k: string) => { stock.delete(k); },
  });
});
afterEach(() => { vi.unstubAllGlobals(); choisirLangue('fr'); });

describe('partie gardée sur l’appareil', () => {
  it('lit une valeur absente, abîmée ou de l’ancien scénario comme un début de partie, sans perdre « déjà finie »', () => {
    for (const brut of [null, undefined, 'x', 3, [], {}, { etape: 7 }, { coups: 'e' }, { coups: 'zz' }, { coups: 'eeee' }, { coups: 4 }]) {
      expect(lireAvancement(brut), JSON.stringify(brut)).toEqual(AVANCEMENT_VIDE);
    }
    expect(lireAvancement({ etape: 7, fini: true })).toEqual({ coups: '', vues: [], fini: true });
    expect(lireAvancement({ coups: 'eedd', vues: ['atari', 'inconnue', 'poser'], fini: false })).toEqual({ coups: 'eedd', vues: ['poser', 'atari'], fini: false });
  });
  it('rejoue les coups : position, trait, but et nombre de coups du joueur', () => {
    const a = rejouer(suite('E5', 'D5', 'D6'))!;
    expect(a.pos.toPlay).toBe(2);
    expect(a.but).toBe('capture');
    expect(a.coupsNoirs).toBe(2);
    expect(rejouer('')!.pos.board.some(v => v)).toBe(false);
    expect(rejouer('eett')!.pos.toPlay).toBe(1);
  });
  it('dit à Apprendre si la partie est nouvelle, en cours ou déjà finie', () => {
    expect(etatDecouverte(null)).toBe('nouvelle');
    expect(etatDecouverte({ etape: 4, fini: false })).toBe('nouvelle');
    expect(etatDecouverte({ coups: 'ee', vues: [], fini: false })).toBe('encours');
    expect(etatDecouverte({ coups: 'ee', vues: [], fini: true })).toBe('finie');
    expect(etatDecouverte({ etape: 0, fini: true })).toBe('finie');
  });
});

describe('deux buts sur le même plateau', () => {
  it('le terrain arrive à la 3e prise, ou après 16 coups pour ne coincer personne, et ne repart pas', () => {
    const avec = (n: number) => dessin([], 2, [0, n, 0]);
    expect(butApres('capture', avec(2), 5)).toBe('capture');
    expect(butApres('capture', avec(3), 5)).toBe('terrain');
    expect(butApres('capture', avec(0), COUPS_CAPTURE_MAX)).toBe('terrain');
    expect(butApres('terrain', avec(0), 1)).toBe('terrain');
  });
});

describe('une règle s’explique quand elle arrive, une seule fois', () => {
  const rien = dessin([]);
  it('rien ne se touche : seulement le but en cours', () => {
    const pos = dessin([vide, vide, '..X......', vide, vide, vide, '......O..']);
    expect(momentDe(rien, pos, 'capture', ['poser'])).toMatchObject({ cle: 'but.capture', vars: { n: 3 } });
  });
  it('contact : les libertés, avec les points verts de la pierre touchée', () => {
    const pos = dessin([vide, vide, vide, vide, '...OX....']);
    const m = momentDe(rien, pos, 'capture', []);
    expect(m.notion).toBe('liberte');
    expect(m.libs?.sort()).toEqual([P('D6'), P('C5'), P('D4')].sort());
    expect(momentDe(rien, pos, 'capture', ['liberte']).cle).toBe('but.capture');
  });
  it('une liberté : l’atari, puis une phrase courte les fois suivantes', () => {
    const pos = dessin([vide, vide, vide, '...X.....', '..XOX....']);
    expect(momentDe(rien, pos, 'capture', [])).toMatchObject({ cle: 'atari', notion: 'atari', libs: [P('D4')] });
    const encore = momentDe(rien, pos, 'terrain', TOUTES);
    expect(encore.cle).toBe('atari.encore');
    expect(encore.notion).toBeUndefined();
  });
  it('pierre menacée : le danger seulement si on peut la sauver en l’allongeant', () => {
    const sauvable = dessin([vide, vide, vide, '...O.....', '..OXO....']);
    const m = momentDe(rien, sauvable, 'terrain', []);
    expect(m).toMatchObject({ cle: 'danger', libs: [P('D4')] });
    const r = play(sauvable, m.libs![0]) as Position;
    expect(groupAt(r.board, 9, P('D5')).liberties.size).toBeGreaterThanOrEqual(2);
    const perdue = dessin(['X.O......', 'OO.......']);
    expect(momentDe(rien, perdue, 'terrain', []).cle).not.toMatch(/^danger/);
  });
  it('pierre perdue : dite avant tout le reste', () => {
    const pos = dessin([vide, vide, vide, '...X.....', '..XOX....'], 1, [0, 0, 2]);
    expect(momentDe(rien, pos, 'capture', [])).toMatchObject({ cle: 'perdue', notion: 'perdue' });
    expect(momentDe(rien, pos, 'capture', ['perdue'])).toMatchObject({ cle: 'perdue.plusieurs', vars: { n: 2 } });
  });
  it('territoire : quand le joueur en a entouré, puis les frontières quand la partie est avancée', () => {
    const pos = dessin(['..X......', '..X......', 'XXX......', vide, vide, vide, vide, '....O....']);
    expect(momentDe(rien, pos, 'terrain', [])).toMatchObject({ cle: 'entoure', vars: { n: 4 } });
    expect(momentDe(rien, pos, 'terrain', ['entoure']).cle).toBe('but.terrain');
    const avancee = dessin([vide, vide, vide, 'XXXXXXXXX', vide, 'OOOOOOOOO', vide, 'OOO......']);
    // Presque tout le plateau encore ouvert : trop tôt pour parler de frontières.
    expect(momentDe(rien, dessin([vide, 'X.X.X.X.X', vide, 'X.X.X.X.X', vide, 'O.O.O.O.O', vide, 'O.O.O.O.O', 'O........']), 'terrain', ['entoure']).cle).toBe('but.terrain');
    expect(momentDe(rien, avancee, 'terrain', ['entoure'])).toMatchObject({ cle: 'frontiere', ouverts: true });
  });
  it('une phrase de Mochi tient en 5 lignes sur un petit téléphone : le plateau ne change pas de taille d’un coup à l’autre', () => {
    for (const textes of [DECOUVERTE_FR, DECOUVERTE_EN]) for (const [k, v] of Object.entries(textes)) {
      if (!/^(ecran|compte|fin)/.test(k)) expect(v.length, `${k} : ${v}`).toBeLessThanOrEqual(96);
    }
  });
  it('chaque règle a son texte, dans les deux langues', () => {
    for (const n of NOTIONS as readonly Notion[]) { expect(DECOUVERTE_FR[n as CleDecouverte], n).toBeTruthy(); expect(DECOUVERTE_EN[n as CleDecouverte], n).toBeTruthy(); }
  });
});

describe('terrain', () => {
  const pos = dessin(['..X......', '..X......', 'XXX......', vide, vide, vide, '......OOO', '......O..', '......O..'], 1, [0, 3, 1]);
  it('compte les points entourés et les prises de chacun, pas l’espace encore ouvert', () => {
    expect(terrains(pos).points).toEqual([0, 4, 4]);
    expect(pointsActuels(pos)).toEqual({ toi: 7, mochi: 5 });
    expect(terrains(dessin([vide, vide, vide, vide, '....X....'])).points).toEqual([0, 0, 0]);
  });
  it('repère un coup posé dans son propre terrain, sauf s’il capture', () => {
    expect(dansSonTerrain(pos, play(pos, P('A9')) as Position, P('A9'))).toBe(true);
    expect(dansSonTerrain(pos, play(pos, P('E5')) as Position, P('E5'))).toBe(false);
  });
});

describe('aide : un endroit et une raison, jamais un coup joué', () => {
  it('plateau vide, prise possible, coin vide, frontière', () => {
    expect(aideLibre(newPosition(9), 'capture')).toEqual({ zone: P('E5'), cle: 'aide.debut' });
    const atari = dessin([vide, vide, vide, '...X.....', '..XOX....']);
    expect(aideLibre(atari, 'capture')).toEqual({ zone: P('D4'), cle: 'aide.capture' });
    expect(aideLibre(atari, 'terrain')).toEqual({ zone: P('D4'), cle: 'aide.capture' });
    const coin = dessin([vide, vide, vide, vide, vide, 'XX..OO...', 'XX..OO...']);
    expect(aideLibre(coin, 'terrain')).toEqual({ zone: P('G7'), cle: 'aide.coin' });
    const mur = dessin(['...X.O...', '...X.O...', '...X.O...', '...X.O...', '...X.O...', '...X.O...', '...X.O...', '...X.O...', '...X.O...']);
    expect(aideLibre(mur, 'terrain')?.cle).toBe('aide.frontiere');
  });
});

describe('fin et comptage', () => {
  const ferme = dessin(Array.from({ length: 9 }, () => '....XO...'), 1, [0, 3, 1]);
  it('voit que tout est fermé, et compte sans komi, comme les autres parties', () => {
    expect(toutFerme(ferme, [])).toBe(true);
    expect(toutFerme(dessin(Array.from({ length: 9 }, () => '...X.O...')), [])).toBe(false);
    expect(resultat(ferme, [])).toMatchObject({ issue: 'gagne', toi: 39, mochi: 28, prises: [0, 3, 1] });
  });
  it('les pierres mortes comptent comme des prises ; l’égalité est dite telle quelle', () => {
    const morte = dessin(['.O..XO...', ...Array.from({ length: 8 }, () => '....XO...')]);
    expect(resultat(morte, [P('B9')])).toMatchObject({ toi: 37, mochi: 27, prises: [0, 1, 0] });
    const egal = dessin(Array.from({ length: 9 }, () => '...X.O...'));
    expect(resultat(egal, []).issue).toBe('egal');
  });
});

describe('écran (premier rendu)', () => {
  it('début : le but, l’avancement, la consigne, un coup de pouce, et aucun point imposé', () => {
    const html = rendu();
    expect(html).toContain('Capture 3 pierres');
    expect(html).toContain('0 / 3 pierres');
    expect(html).toContain('aria-valuenow="0"');
    expect(html).toContain('Pose une pierre où tu veux');
    expect(html).not.toContain('data-repere');
    expect(html).not.toContain('class="cta"');
    expect(html).toContain('aria-label="Quitter la partie de découverte"');
    expect(html).toContain('Un coup de pouce');
  });
  it('reprise : même position, et Mochi le dit', () => {
    stock.set(DECOUVERTE_KEY, JSON.stringify({ coups: suite('E5', 'D5'), vues: ['poser', 'liberte'], fini: false }));
    const html = rendu();
    expect(html).toContain('On reprend ta partie');
    expect(html).toContain('data-point="E5"');
    expect(html).toContain('data-point="D5"');
  });
  it('en anglais', () => {
    choisirLangue('en');
    expect(rendu()).toContain('Capture 3 stones');
    expect(td('ecran.points', { toi: 4, mochi: 2 })).toBe('You 4 · Mochi 2');
  });
});
