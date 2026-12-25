// Plus beau coup de la partie (#760) : celui que la fin de partie rejoue. Des faits, pas un jugement : pierres prises,
// groupe sauvé, double atari (src/go/bonCoup.ts). Sans fait à montrer, rien. `choisir` et `imagesDuRejeu`
// viennent de l'usine (tâche 12 : SPEC, test, code écrit par un modèle gratuit), relus et typés ici.
import { bonCoup } from '../go/bonCoup';
import type { Color, Position } from '../go/rules';

/** Ce qu'un coup du joueur a fait. `perduesApres` : pierres que l'adversaire prend au coup suivant. */
export interface Faits { coup: number; prises: number; perduesApres: number; sauvees: number; groupesMenaces: number }
export type GenreBeauCoup = 'capture' | 'capture-save' | 'save' | 'double';
export interface BeauCoup { coup: number; genre: GenreBeauCoup; n: number }
export interface ImageRejeu { position: number; a: number }

/**
 * Coup le plus fort : 3 points par pierre prise (moins celles perdues au coup suivant), 2 par pierre sauvée, 2 par groupe
 * menacé. À égalité, le dernier joué. Rien au-dessus de zéro : null.
 */
export function choisir(faits: readonly Faits[]): BeauCoup | null {
  let beau: BeauCoup | null = null, meilleure = 0;
  for (const { coup, prises, perduesApres, sauvees, groupesMenaces } of faits) {
    const note = 3 * (prises - perduesApres) + 2 * sauvees + 2 * groupesMenaces;
    if (note <= 0 || note < meilleure) continue;
    meilleure = note;
    if (prises > 0) beau = { coup, genre: sauvees > 0 ? 'capture-save' : 'capture', n: prises };
    else if (groupesMenaces > 0) beau = { coup, genre: 'double', n: groupesMenaces };
    else beau = { coup, genre: 'save', n: sauvees };
  }
  return beau;
}

/** Rejeu de 2,5 s : trois positions avant le coup, le coup, puis la réponse une seconde plus tard (`a` : millisecondes). */
export function imagesDuRejeu(coup: number, total: number): ImageRejeu[] {
  if (!Number.isInteger(coup) || !Number.isInteger(total) || coup < 1 || coup > total) throw new RangeError('coup');
  const debut = Math.max(0, coup - 3), images: ImageRejeu[] = [];
  for (let position = debut; position <= Math.min(total, coup + 1); position++) {
    images.push({ position, a: 500 * (position - debut) + (position > coup ? 500 : 0) });
  }
  return images;
}

/** Plus beau coup de `joueur` dans l'historique des positions (`histoire[i]` : après i coups), ou null. */
export function plusBeauCoup(histoire: readonly Position[], joueur: Color = 1): BeauCoup | null {
  const autre = (3 - joueur) as Color, faits: Faits[] = [];
  for (let i = 1; i < histoire.length; i++) {
    const avant = histoire[i - 1], apres = histoire[i], suite = histoire[i + 1];
    if (avant.toPlay !== joueur || apres.lastMove === null || apres.lastMove < 0) continue;
    const bon = bonCoup(avant, apres);
    faits.push({
      coup: i,
      prises: apres.captures[joueur] - avant.captures[joueur],
      perduesApres: suite ? suite.captures[autre] - apres.captures[autre] : 0,
      sauvees: bon && bon.type !== 'double-atari' ? bon.pierres.length : 0,
      groupesMenaces: bon?.type === 'double-atari' ? bon.groupes : 0,
    });
  }
  return choisir(faits);
}
