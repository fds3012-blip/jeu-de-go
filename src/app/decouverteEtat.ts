// Partie de découverte (#524, libre depuis #745) : la partie légère que l'accueil et Apprendre lisent (clé locale, partie
// finie ou en cours), sans l'écran ni ses textes (docs/architecture/chargement-initial.md, #513).

/** Clé locale : coups de la partie en cours, règles déjà expliquées, partie finie (politique de confidentialité, section 3.1). */
export const DECOUVERTE_KEY = 'go.decouverte.v1';

/** État montré sur la carte d'Apprendre : jamais commencée, en cours (reprise), ou déjà menée au bout. */
export type EtatDecouverte = 'nouvelle' | 'encours' | 'finie';

/** Un ancien avancement ({ etape }, scénario d'avant #745) n'a pas de coups à reprendre : la partie est à commencer. */
export function etatDecouverte(brut: unknown): EtatDecouverte {
  if (!brut || typeof brut !== 'object') return 'nouvelle';
  const { coups, fini } = brut as { coups?: unknown; fini?: unknown };
  if (fini === true) return 'finie';
  return typeof coups === 'string' && coups.length > 0 ? 'encours' : 'nouvelle';
}
