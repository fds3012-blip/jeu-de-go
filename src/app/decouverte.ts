// Partie de découverte (#524), libre depuis #745 : logique pure de l'écran (src/app/PartieDecouverte.tsx), sans React.
// Le joueur joue où il veut. Deux buts se suivent sur le même plateau : capturer 3 pierres, puis entourer plus de terrain.
// Une règle ne s'explique que lorsqu'elle arrive sur le plateau, une seule fois (`momentDe`).
import { DECOUVERTE_FR, type CleDecouverte } from '../content/decouverte.fr';
import { DECOUVERTE_EN } from '../content/decouverte.en';
import { langue } from '../content/i18n';
import { aideMini, type TypeAide } from '../content/miniPartie';
import type { ButDecouverte } from '../engine/mochiDecouverte';
import { fromSgf, toSgf } from '../go/coords';
import { coupDeFermeture, frontieresOuvertes, partieAvancee } from '../go/frontieres';
import { groupAt, neighbors, newPosition, play, type Color, type Position } from '../go/rules';
import { score } from '../go/score';
import { zoneLibre } from '../go/coach';
import { fr } from '../ui/typo';

export { DECOUVERTE_KEY } from './decouverteEtat';

export const TAILLE = 9;
/** Pierres à capturer avant de passer au terrain. */
export const CAPTURES = 3;
/** Coups du joueur au bout desquels on passe au terrain, même sans les trois prises : personne ne reste coincé. */
export const COUPS_CAPTURE_MAX = 16;
/** Hésitation (ms) avant que Mochi entoure un endroit où regarder. Il ne joue jamais à la place du joueur. */
export const HESITATION_MS = 8000;
/** Pierres sur le plateau à partir desquelles on peut demander à finir, puis à partir desquelles Mochi regarde si tout est fermé. */
export const PIERRES_FINIR = 30;
export const PIERRES_FERMEE = 36;
/** Points encore ouverts en dessous desquels on parle de frontières : avant, tout le plateau serait rouge. */
export const FRONTIERES_MAX = 25;
/** Coups du joueur au-delà desquels Mochi propose de compter, même si des frontières restent ouvertes. */
export const COUPS_MAX = 60;

/** Règles expliquées, chacune une fois, quand elle arrive. L'ordre donne l'`index` des mesures, pas l'ordre en partie. */
export const NOTIONS = ['poser', 'liberte', 'atari', 'capture', 'danger', 'perdue', 'ko', 'suicide', 'terrain', 'entoure', 'dedans', 'frontiere', 'fin'] as const;
export type Notion = (typeof NOTIONS)[number];

// ---------- Partie gardée sur l'appareil ----------
export interface Avancement {
  /** Coups joués, deux lettres SGF par coup (« tt » : passe). */
  coups: string;
  /** Règles déjà expliquées dans cette partie. */
  vues: Notion[];
  /** Une partie a déjà été menée au bout sur cet appareil (l'XP ne se gagne qu'une fois). */
  fini: boolean;
}
export const AVANCEMENT_VIDE: Avancement = { coups: '', vues: [], fini: false };

export interface PartieLibre { pos: Position; but: ButDecouverte; coupsNoirs: number }

/** But après ce coup. Le terrain, une fois annoncé, le reste. */
export const butApres = (but: ButDecouverte, pos: Position, coupsNoirs: number): ButDecouverte =>
  but === 'terrain' || pos.captures[1] >= CAPTURES || coupsNoirs >= COUPS_CAPTURE_MAX ? 'terrain' : 'capture';

/** Rejoue les coups gardés ; `null` si l'un d'eux est abîmé ou illégal. */
export function rejouer(coups: string): PartieLibre | null {
  if (coups.length % 2) return null;
  let pos = newPosition(TAILLE), but: ButDecouverte = 'capture', coupsNoirs = 0;
  for (let i = 0; i < coups.length; i += 2) {
    const s = coups.slice(i, i + 2), p = fromSgf(s, TAILLE);
    if (p < 0 && s !== 'tt') return null;
    const noir = pos.toPlay === 1, r = play(pos, p);
    if (typeof r === 'string') return null;
    pos = r;
    if (noir) but = butApres(but, pos, ++coupsNoirs);
  }
  return { pos, but, coupsNoirs };
}

/** Lit la partie gardée ; une valeur abîmée ou de l'ancien scénario ({ etape }) repart du début, sans perdre « déjà finie ». */
export function lireAvancement(brut: unknown): Avancement {
  if (!brut || typeof brut !== 'object') return AVANCEMENT_VIDE;
  const { coups, vues, fini } = brut as Record<keyof Avancement, unknown>;
  const ok = typeof coups === 'string' && rejouer(coups) !== null;
  return {
    coups: ok ? coups : '',
    vues: ok && Array.isArray(vues) ? NOTIONS.filter(n => vues.includes(n)) : [],
    fini: fini === true,
  };
}
export const ajouterCoup = (coups: string, p: number): string => coups + toSgf(p, TAILLE);

// ---------- Terrain ----------
/** Au-delà, une zone vide bordée d'une seule couleur est encore de l'espace ouvert, pas un terrain. */
const TERRAIN_MAX = 27;
/** Points vides déjà entourés par une seule couleur, et leur nombre pour chacun. */
export function terrains(pos: Position): { owner: Int8Array; points: [number, number, number] } {
  const { board, size } = pos, nb = neighbors(size), vu = new Uint8Array(board.length);
  const owner = new Int8Array(board.length), points: [number, number, number] = [0, 0, 0];
  for (let p = 0; p < board.length; p++) {
    if (board[p] || vu[p]) continue;
    const zone = [p];
    let bord = 0;
    vu[p] = 1;
    for (let i = 0; i < zone.length; i++) for (const r of nb[zone[i]]) {
      if (board[r]) bord |= board[r];
      else if (!vu[r]) { vu[r] = 1; zone.push(r); }
    }
    if ((bord !== 1 && bord !== 2) || zone.length > TERRAIN_MAX) continue;
    points[bord] += zone.length;
    for (const q of zone) owner[q] = bord;
  }
  return { owner, points };
}

/** Points de chacun pour l'instant : terrain entouré et pierres capturées. */
export function pointsActuels(pos: Position): { toi: number; mochi: number } {
  const { points } = terrains(pos);
  return { toi: points[1] + pos.captures[1], mochi: points[2] + pos.captures[2] };
}

// ---------- Ce qui arrive sur le plateau ----------
export interface Moment { cle: CleDecouverte; notion?: Notion; vars?: Record<string, number>; libs?: number[]; cibles?: number[]; ouverts?: boolean }

/** Les groupes d'une couleur, du moins de libertés au plus, les plus gros d'abord à égalité. */
function groupes(pos: Position, c: Color) {
  const vus = new Set<number>(), out: ReturnType<typeof groupAt>[] = [];
  pos.board.forEach((v, p) => {
    if (v !== c || vus.has(p)) return;
    const g = groupAt(pos.board, pos.size, p);
    for (const s of g.stones) vus.add(s);
    out.push(g);
  });
  return out.sort((a, b) => a.liberties.size - b.liberties.size || b.stones.length - a.stones.length);
}

/**
 * Ce que Mochi dit quand c'est au joueur, après le coup blanc qui mène de `avant` à `pos`.
 * La perte et le danger passent d'abord, puis l'occasion de prendre, puis ce qui n'a pas encore été expliqué.
 */
export function momentDe(avant: Position, pos: Position, but: ButDecouverte, vues: readonly Notion[]): Moment {
  const nouveau = (n: Notion) => !vues.includes(n), nb = neighbors(pos.size);
  const perdues = pos.captures[2] - avant.captures[2];
  if (perdues > 0) return nouveau('perdue') ? { cle: 'perdue', notion: 'perdue' } : { cle: perdues > 1 ? 'perdue.plusieurs' : 'perdue.encore', vars: { n: perdues } };

  const blancs = groupes(pos, 2), noirs = groupes(pos, 1);
  const prise = blancs.find(g => g.liberties.size === 1 && typeof play(pos, [...g.liberties][0]) !== 'string');
  // En danger seulement si on peut la sauver en l'allongeant : sinon, dire « sauve-la » serait un mauvais conseil.
  const danger = noirs.find(g => {
    if (g.liberties.size !== 1) return false;
    const [l] = g.liberties, r = play(pos, l);
    return typeof r !== 'string' && groupAt(r.board, pos.size, l).liberties.size >= 2;
  });
  if (danger && !(prise && nouveau('atari'))) {
    return { cle: nouveau('danger') ? 'danger' : 'danger.encore', notion: nouveau('danger') ? 'danger' : undefined, libs: [...danger.liberties], cibles: danger.stones };
  }
  if (prise) return { cle: nouveau('atari') ? 'atari' : 'atari.encore', notion: nouveau('atari') ? 'atari' : undefined, libs: [...prise.liberties], cibles: prise.stones };
  if (but === 'capture') {
    const touche = blancs.find(g => g.stones.some(s => nb[s].some(q => pos.board[q] === 1)));
    if (touche && nouveau('liberte')) return { cle: 'liberte', notion: 'liberte', vars: { n: touche.liberties.size }, libs: [...touche.liberties], cibles: touche.stones };
    const reste = CAPTURES - pos.captures[1];
    return { cle: reste === 1 ? 'but.capture1' : 'but.capture', vars: { n: reste } };
  }
  const { points } = terrains(pos);
  if (points[1] >= 2 && nouveau('entoure')) return { cle: 'entoure', notion: 'entoure', vars: { n: points[1] } };
  if (nouveau('frontiere') && partieAvancee(pos.board) && frontieresOuvertes(pos.board, pos.size).length <= FRONTIERES_MAX) return { cle: 'frontiere', notion: 'frontiere', ouverts: true };
  return { cle: 'but.terrain' };
}

/** Vrai si le joueur vient de poser dans son propre terrain, sans rien prendre : ce coup ne lui rapporte rien. */
export const dansSonTerrain = (avant: Position, apres: Position, p: number): boolean =>
  apres.captures[1] === avant.captures[1] && terrains(avant).owner[p] === 1;

// ---------- Aide après une hésitation ----------
/** Un endroit où regarder (jamais le point exact) et la raison. `null` : rien d'utile à montrer. */
export function aideLibre(pos: Position, but: ButDecouverte): { zone: number; cle: CleDecouverte } | null {
  if (!pos.board.some(v => v)) return { zone: (TAILLE * TAILLE) >> 1, cle: 'aide.debut' };
  const a = aideMini(pos), urgent: readonly TypeAide[] = but === 'capture' ? ['capture', 'sauve', 'atari'] : ['capture', 'sauve'];
  if (a && urgent.includes(a.type)) return { zone: a.p, cle: `aide.${a.type}` as CleDecouverte };
  if (but === 'capture') return a && { zone: a.p, cle: 'aide.approche' };
  const coin = zoneLibre(pos);
  // Le point 3-3 du coin : `zone` est un carré de 4 trié, son centre côté milieu du plateau.
  if (coin && 'zone' in coin) {
    const x = coin.coin[1] === 'd' ? TAILLE - 3 : 2, y = coin.coin[0] === 'b' ? TAILLE - 3 : 2;
    return { zone: y * TAILLE + x, cle: 'aide.coin' };
  }
  const f = coupDeFermeture(pos);
  return f < 0 ? null : { zone: f, cle: 'aide.frontiere' };
}

// ---------- Fin ----------
/** Vrai quand plus aucun coup utile ne ferme une frontière, pour personne (pierres mortes retirées). */
export function toutFerme(pos: Position, mortes: readonly number[]): boolean {
  return ([1, 2] as const).every(c => coupDeFermeture({ ...pos, toPlay: c, ko: -1 }, mortes) < 0);
}

/** Résultat compté comme dans les autres parties (terrain et prises), sans komi : il s'expliquera plus tard. */
export function resultat(pos: Position, mortes: readonly number[]) {
  const s = score(pos, 0, 'japanese', new Set(mortes));
  const issue: 'gagne' | 'perdu' | 'egal' = s.black > s.white ? 'gagne' : s.black < s.white ? 'perdu' : 'egal';
  return { issue, toi: s.black, mochi: s.white, ecart: s.margin, terrain: s.territory, owner: s.owner, prises: [0, s.black - s.territory[1], s.white - s.territory[2]] as const };
}

/** Texte de la découverte dans la langue de l'interface, variables `{nom}` remplacées, typographie française. */
export function td(cle: CleDecouverte, vars: Record<string, string | number> = {}): string {
  const en = langue() === 'en';
  const brut = (en ? DECOUVERTE_EN[cle] : DECOUVERTE_FR[cle]) ?? DECOUVERTE_FR[cle];
  const texte = brut.replace(/\{(\w+)\}/g, (tout, nom: string) => (nom in vars ? String(vars[nom]) : tout));
  return en ? texte : fr(texte);
}
