// Go du jour, version « Débutant » ou « Pour tous » (#743) : laquelle proposer. Logique pure, sans React.
// Branchement sur l'appareil : defiAppareil.ts. Les problèmes de chaque version : goDuJour.ts.
import { nettoyerCote } from './coteEtat';
import { lireReponse } from './connaitGo';
import type { Version } from './goDuJour';

/** Choix du joueur et version réussie aujourd'hui, sur l'appareil : `{ choix?, fait?: [numéro, version] }`. */
export const VERSION_KEY = 'go.go-du-jour.version.v1';

/**
 * Cote à partir de laquelle « Pour tous » est proposé d'office (HYPOTHÈSE, à régler sur la réussite mesurée). Le Go du
 * jour commun est coté 800 en médiane : à 700, le modèle de coteJoueur.ts prévoit un peu plus d'une réussite sur trois.
 */
export const SEUIL_TOUS = 700;

const estVersion = (v: unknown): v is Version => v === 'debutant' || v === 'tous';

/**
 * Dans l'ordre : la version réussie aujourd'hui (« Fait » montre le problème fait), le choix du joueur, puis son niveau.
 * Sans aucun problème noté, seul « Je sais jouer » donne « Pour tous » : dans le doute, le plus facile.
 */
export function choisirVersion(o: { numero: number; fait: boolean; garde: unknown; cote: unknown; connaitGo: unknown }): Version {
  const g = (o.garde && typeof o.garde === 'object' ? o.garde : {}) as { choix?: unknown; fait?: unknown };
  // Fait sans version gardée : c'était avant #743, donc le problème commun.
  if (o.fait) return Array.isArray(g.fait) && g.fait[0] === o.numero && estVersion(g.fait[1]) ? g.fait[1] : 'tous';
  if (estVersion(g.choix)) return g.choix;
  const { cote, essais } = nettoyerCote(o.cote);
  return cote >= SEUIL_TOUS || (essais === 0 && lireReponse(o.connaitGo) === 'sait') ? 'tous' : 'debutant';
}
