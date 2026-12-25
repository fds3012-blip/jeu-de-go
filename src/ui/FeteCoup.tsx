// Fête d'un coup du joueur (#737), posée sur le goban comme le calque du conseil : un anneau d'or s'ouvre là où une
// pierre vient d'être prise (deux à partir de cinq pierres), et le mot du bon coup monte de la pierre jouée.
// Un halo d'or entoure les pierres dont parle le bon coup (menacées ou sauvées) : le go se montre avant de se dire (P3).
// Purement décoratif (la phrase de Mochi dit la même chose) : muet pour les lecteurs d'écran, il ne capte aucun toucher,
// et l'écran ne le rend pas si les mouvements sont réduits.
import type { CSSProperties } from 'react';
import { C, M, R, viewBoxOf } from './boardArt';
import { fr } from './typo';
import './fete-coup.css';

// Couleurs posées sur le bois, les mêmes en sombre et en clair (comme ConseilMochi.tsx) : l'or seul se perd dans le kaya,
// un trait foncé dessous le détache.
const OR = '#EFB84A', OR_FONCE = '#5C3A00';
/** Décalage entre deux anneaux (ms), et nombre d'anneaux décalés : au-delà, les suivants partent ensemble. */
const DECALAGE = 30, DECALES = 8;

export function FeteCoup({ size, coup, pris, halos, vagues, mot }: { size: number; coup: number; pris: readonly number[]; halos: readonly number[]; vagues: 1 | 2; mot: string | null }) {
  const vb = viewBoxOf(size);
  const X = (p: number) => M + (p % size) * C, Y = (p: number) => M + Math.floor(p / size) * C;
  const pct = (v: number) => `${(((v - vb.min) / vb.span) * 100).toFixed(2)}%`;
  // Sur les deux lignes du haut, le mot passe sous la pierre pour rester sur le goban.
  const dessous = coup < size * 2;
  return (
    <div className="fete-coup" aria-hidden="true" data-pris={pris.length}>
      <svg viewBox={`${vb.min} ${vb.min} ${vb.span} ${vb.span}`} focusable="false" fill="none">
        {halos.length > 0 && <g className="fete-halos">{halos.map(p => (
          <g key={p}>
            <circle cx={X(p)} cy={Y(p)} r={R + 2} stroke={OR_FONCE} strokeWidth={5.4} />
            <circle cx={X(p)} cy={Y(p)} r={R + 2} stroke={OR} strokeWidth={3} />
          </g>
        ))}</g>}
        {Array.from({ length: vagues }, (_, v) => pris.map((p, i) => (
          <g key={`${v}-${p}`} className="fete-anneau" style={{ animationDelay: `${100 + Math.min(i, DECALES) * DECALAGE + v * 180}ms` }}>
            <circle cx={X(p)} cy={Y(p)} r={R} stroke={OR_FONCE} strokeWidth={6} />
            <circle cx={X(p)} cy={Y(p)} r={R} stroke={OR} strokeWidth={3.4} />
          </g>
        )))}
      </svg>
      {mot && <span className={`fete-mot${dessous ? ' dessous' : ''}`} style={{ '--x': pct(X(coup)), top: pct(Y(coup) + (dessous ? 1 : -1) * C * 0.7) } as CSSProperties}>{fr(mot)}</span>}
    </div>
  );
}
