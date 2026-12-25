// Banc de l'issue #745 : la partie de découverte entière, contre des débutants simulés (Noir). Désactivé par défaut.
//   DECOUVERTE_BENCH=1 npx vitest run src/engine/decouverte.bench.test.ts
// Variables : DECOUVERTE_PARTIES (défaut 30 par débutant), DECOUVERTE_GRAINE (défaut 5000), DECOUVERTE_COUPS=1 (écrit les coups).
// Simulations en nombre fixe, sans plafond de temps : les séries sont reproductibles.
import { describe, expect, it } from 'vitest';
import { COUPS_MAX, PIERRES_FERMEE, ajouterCoup, butApres, resultat, toutFerme } from '../app/decouverte';
import { aideMini } from '../content/miniPartie';
import { avanceEstimee } from '../go/estimation';
import { coupDeFermeture } from '../go/frontieres';
import { newPosition, play, type Position } from '../go/rules';
import { deadStones, ownership } from './dead';
import { choixMochi, type ButDecouverte } from './mochiDecouverte';
import { chooseMoveDetail, OPPONENTS } from './simple';
import { rng } from './sim';

const actif = process.env.DECOUVERTE_BENCH === '1';
const PARTIES = Number(process.env.DECOUVERTE_PARTIES ?? 30), GRAINE = Number(process.env.DECOUVERTE_GRAINE ?? 5000);
const SANS_LIMITE = 600_000;
const simuler = (pos: Position, hasard: number, seed: number, ouverture = false) =>
  chooseMoveDetail(pos, { ...OPPONENTS[0], hasard, ouverture }, { komi: 0, seed, timeMs: SANS_LIMITE, playouts: 250 }).move;
const mortes = (pos: Position) => deadStones(pos, { seed: 1, playouts: 200, timeMs: SANS_LIMITE });

/** `vise` : part des coups où le débutant suit le but affiché (prendre, sauver, s'approcher) ; sinon, un coup faible. */
const DEBUTANTS = [
  { nom: 'suit le but 7 fois sur 10', vise: 0.7, hasard: 0.6 },
  { nom: 'suit le but 4 fois sur 10', vise: 0.4, hasard: 0.6 },
  { nom: 'joue faiblement, sans viser', vise: 0, hasard: 0.5 },
  { nom: 'joue presque au hasard', vise: 0, hasard: 0.7 },
];

function partie(d: (typeof DEBUTANTS)[number], graine: number) {
  let pos = newPosition(9), but: ButDecouverte = 'capture', coups = '', n = 1, troisPrises = 0;
  const r = rng(graine + 7);
  for (; n <= COUPS_MAX; n++) {
    const a = r() < d.vise ? aideMini(pos) : null;
    const m = a && (but === 'capture' || a.type === 'capture' || a.type === 'sauve') ? a.p : simuler(pos, d.hasard, graine + n);
    if (m < 0) break;
    pos = play(pos, m) as Position; coups = ajouterCoup(coups, m); but = butApres(but, pos, n);
    if (pos.captures[1] >= 3) troisPrises ||= n;
    const avance = but === 'terrain' ? avanceEstimee(pos, ownership(pos, { seed: 1, playouts: 200, timeMs: SANS_LIMITE, estimation: true }), 0) : 0;
    const c = choixMochi(pos, but, avance, r), w = 'move' in c ? c.move : simuler(pos, c.hasard, graine + n + 500, true);
    pos = play(pos, w) as Position; coups = ajouterCoup(coups, w);
    if (but === 'terrain' && (w < 0 || (pos.board.filter(Boolean).length >= PIERRES_FERMEE && toutFerme(pos, mortes(pos))))) break;
  }
  for (let k = 0, passes = 0; k < 60 && passes < 2; k++) { const f = coupDeFermeture(pos, mortes(pos)); passes = f < 0 ? passes + 1 : 0; pos = play(pos, f) as Position; }
  return { r: resultat(pos, mortes(pos)), coups, n, troisPrises };
}

describe.skipIf(!actif)('banc #745 : partie de découverte contre des débutants simulés', () => {
  for (const d of DEBUTANTS) {
    it(d.nom, async () => {
      const ps: ReturnType<typeof partie>[] = [];
      for (let i = 0; i < PARTIES; i++) { ps.push(partie(d, GRAINE + i * 1000)); await new Promise(f => setTimeout(f, 0)); }
      const median = (xs: number[]) => [...xs].sort((a, b) => a - b)[xs.length >> 1];
      const gagnees = ps.filter(p => p.r.issue === 'gagne').length;
      console.info(JSON.stringify({ debutant: d.nom, parties: PARTIES, gagnees, egales: ps.filter(p => p.r.issue === 'egal').length,
        ecartMedian: median(ps.map(p => p.r.toi - p.r.mochi)), coupsMedian: median(ps.map(p => p.n)), troisPrisesMedian: median(ps.map(p => p.troisPrises || 99)) }));
      if (process.env.DECOUVERTE_COUPS) for (const p of ps) console.info(p.r.issue, p.r.toi, p.r.mochi, p.n, p.coups);
      expect(gagnees).toBeGreaterThan(0);
    }, 1_800_000);
  }
});
