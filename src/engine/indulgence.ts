// Pomme s'ajuste au joueur pendant la partie (#744) : dès qu'elle mène ou presque, elle lâche du lest ; sinon, elle joue comme d'habitude.
// Elle ne se renforce jamais : un joueur qui la domine retrouve la Pomme de l'échelle. L'avance vient des simulations
// qu'elle vient de faire pour choisir son coup, donc le réglage a lieu à chaque coup, sans attente ni calcul de plus.
// Mesures : docs/game-design/pomme-indulgente.md.
import { groupAt, neighbors, play, type Position } from '../go/rules';

/**
 * Pomme s'ajuste au joueur pendant la partie jusqu'à sa 3e victoire contre elle. Sans
 * limite, un joueur de sa force gagnerait presque toujours (39 / 40 au banc) : la victoire ne voudrait plus rien dire.
 * Ici et pas dans equilibrage.ts : ce module arrive avec la partie, pas avec l'accueil.
 */
export const VICTOIRES_POMME_INDULGENTE = 3;
export const pommeIndulgente = (id: string, victoires = 0) => id === 'pomme' && victoires < VICTOIRES_POMME_INDULGENTE;

/** Réglages du moteur simple propres à une partie (sous-ensemble de `EngineOptions`). */
export interface Palier { indulgent?: boolean; retenue?: number; playouts?: number; hasard?: number; prisesDAbord?: boolean }

/**
 * Caillou monte d'un palier à chaque victoire contre lui, puis joue à pleine force (#758). Sans ça, un joueur simulé qui
 * bat Pomme 3 fois sur 4 ne le bat jamais. Un seul réglage change d'un palier à l'autre : l'avance à partir de laquelle il
 * lâche du lest, comme Pomme (`retenue`, en points de plus). Mesures : docs/game-design/paliers-caillou.md.
 */
export const RETENUES_CAILLOU: readonly number[] = [0, 10, 20, 30];
/** Bambou (#765) : même règle ; à retenue égale, il reste plus dur que Caillou. Sans elle, ce même joueur perd tout le plateau à chaque partie. */
export const RETENUES_BAMBOU: readonly number[] = [5, 10, 20, 30];

/** Réglages de l'adversaire selon tes victoires contre lui. Vide : sa force de l'échelle. */
export function palier(id: string, victoires = 0): Palier {
  if (id === 'caillou') {
    return victoires < RETENUES_CAILLOU.length ? { indulgent: true, retenue: RETENUES_CAILLOU[victoires], playouts: 250, hasard: 0.3, prisesDAbord: true } : {};
  }
  if (id === 'bambou') return victoires < RETENUES_BAMBOU.length ? { indulgent: true, retenue: RETENUES_BAMBOU[victoires] } : {};
  return pommeIndulgente(id, victoires) ? { indulgent: true } : {};
}

/**
 * Avance de Pomme (en points, komi compris, moyenne des simulations) à partir de laquelle elle devient douce. Négative :
 * elle se calme un peu avant de passer devant, sinon le débutant perd encore plus d'une partie sur deux de justesse.
 */
export const AVANCE_DOUCE = -5;
/** Avance à partir de laquelle elle joue chez elle : elle consolide ce qu'elle a déjà, et te laisse le reste. */
export const AVANCE_CASANIERE = 3;
/** Part des simulations où un point doit finir à Pomme pour qu'elle le considère comme chez elle. */
export const CHEZ_ELLE = 0.5;

export type Humeur = 'normale' | 'douce' | 'casaniere';

export function humeur(avance: number): Humeur {
  return avance >= AVANCE_CASANIERE ? 'casaniere' : avance >= AVANCE_DOUCE ? 'douce' : 'normale';
}

/** Vrai si le coup ne prend rien, ne met aucun groupe du joueur en atari et ne sauve aucun groupe de Pomme. */
export function coupPaisible(pos: Position, m: number): boolean {
  const r = play(pos, m);
  if (typeof r === 'string') return false;
  const c = pos.toPlay;
  if (r.captures[c] > pos.captures[c]) return false;
  for (const q of neighbors(pos.size)[m]) {
    if (pos.board[q] === c && groupAt(pos.board, pos.size, q).liberties.size === 1) return false;
    if (pos.board[q] === 3 - c && groupAt(r.board, pos.size, q).liberties.size === 1) return false;
  }
  return true;
}

/**
 * Coups parmi lesquels Pomme tire au hasard quand elle mène, ou `null` si elle doit jouer comme d'habitude.
 * `coups` : ses coups plausibles (jamais dans ses yeux, jamais en auto-atari). `chezElle(p)` : part des simulations où
 * `p` finit à elle, de -1 (au joueur) à 1. Aucun coup paisible : elle joue comme d'habitude.
 */
export function coupsIndulgents(pos: Position, coups: readonly number[], avance: number, chezElle: (p: number) => number): number[] | null {
  const h = humeur(avance);
  if (h === 'normale') return null;
  const paisibles = coups.filter(m => coupPaisible(pos, m));
  const maison = h === 'casaniere' ? paisibles.filter(m => chezElle(m) >= CHEZ_ELLE) : [];
  return maison.length ? maison : paisibles.length ? paisibles : null;
}
