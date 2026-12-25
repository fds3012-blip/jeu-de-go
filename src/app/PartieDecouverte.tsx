// Partie de découverte (#524), libre depuis #745 : une vraie partie 9 × 9 contre Mochi. Le joueur joue où il veut ; chaque
// règle s'explique une seule fois, quand elle arrive sur le plateau (src/app/decouverte.ts). Mochi s'adapte à lui
// (src/engine/mochiDecouverte.ts), et finit les frontières puis compte à sa place, sans pierre morte à toucher.
//
// Même grammaire que le lecteur de leçon (Lecon.tsx) : la barre (quitter, but en cours, avancement), le plateau, Mochi qui
// parle juste dessous, puis une seule action au plus. Après une hésitation, Mochi entoure un endroit où regarder.
//
// Composant autonome, chargé à la demande avec ses styles (src/app/ecrans.ts) : rien dans le chargement initial.
// `onFin` : la partie est finie (l'appelant propose la suite). `onQuitter` : le joueur sort avant la fin.
import { useEffect, useMemo, useRef, useState } from 'react';
import type { CleDecouverte } from '../content/decouverte.fr';
import { Board, type BoardMarks } from '../ui/Board';
import { PortraitMochi, type HumeurMochi } from '../ui/Portrait';
import { Marque, Retour } from '../ui/Lecteur';
import { useTitreFocus } from '../ui/titreFocus';
import { Confettis } from '../ui/Confettis';
import { XpEnLigne } from '../ui/PastilleXp';
import { useExercice } from '../ui/celebrations';
import { bestMove, estimateLead, proposeComptage } from '../engine';
import { opponent } from '../engine/adversaires';
import { choixMochi, coupDoux, type ButDecouverte } from '../engine/mochiDecouverte';
import { coupDeFermeture, frontieresOuvertes } from '../go/frontieres';
import { newPosition, play, type Position } from '../go/rules';
import { prefersReducedMotion, readLocal, writeLocal } from './hooks';
import { settingsCourants } from './settings';
import { gagnerXp } from './xp';
import {
  CAPTURES, COUPS_MAX, DECOUVERTE_KEY, HESITATION_MS, NOTIONS, PIERRES_FERMEE, PIERRES_FINIR, TAILLE,
  aideLibre, ajouterCoup, butApres, dansSonTerrain, lireAvancement, momentDe, pointsActuels, rejouer, resultat, td, terrains, toutFerme,
  type Moment, type Notion,
} from './decouverte';
import { captureError, EVENTS, track } from '../data/analytics';
import { playCapture, playFail, playStone, playSuccess, playVictory } from '../ui/sound';
import { hapticFail, hapticIllegal, hapticStone, hapticSuccess, hapticVictory } from '../ui/haptics';
import '../ui/lecon.css';
import '../ui/decouverte.css';

/** Pause entre la pierre du joueur et la réponse de Mochi. */
const REPONSE_MS = 650;
/** Pause entre deux coups quand Mochi finit les frontières, et nombre de coups au plus. */
const FINITION_MS = 220;
const FINITION_MAX = 60;
/** Le temps de lire une règle nouvelle avant qu'une aide la remplace. */
const LECTURE_MS = 6000;

type Parole = Moment & { ton: 'neutre' | 'juste' | 'revoir'; n: number };
type Resultat = ReturnType<typeof resultat>;
type Phase = { quoi: 'jeu' } | { quoi: 'finition' } | { quoi: 'compte'; mortes: number[]; r: Resultat } | { quoi: 'fini'; r: Resultat; xp: boolean };

const pause = (ms: number) => new Promise(r => window.setTimeout(r, ms));
const nbPierres = (pos: Position) => pos.board.reduce((n, v) => n + (v ? 1 : 0), 0);
const mortesDe = (pos: Position, sur = false) => proposeComptage(pos, 0, { sur }).then(c => c.dead, (e: unknown) => {
  captureError(e, { categorie: 'rendu', origine: 'comptage' });
  return [] as number[];
});

/** Le coup de Mochi : doux tout de suite, ou demandé au moteur simple avec la part de hasard qui suit l'écart. */
async function coupMochi(pos: Position, but: ButDecouverte): Promise<number> {
  const pomme = opponent('pomme');
  try {
    // Tests de bout en bout (build VITE_E2E) : coups écrits d'avance, lus par `bestMove` (src/engine/index.ts).
    if (import.meta.env.VITE_E2E && (window as unknown as { __coupsOrdi?: number[] }).__coupsOrdi?.length) return await bestMove(pos, pomme);
    const avance = but === 'terrain' ? (await estimateLead(pos, 0, { kataGo: false }))?.lead ?? 0 : 0;
    const choix = choixMochi(pos, but, avance, Math.random);
    return 'move' in choix ? choix.move : await bestMove(pos, { ...pomme, hasard: choix.hasard }, { komi: 0 });
  } catch (e) {
    captureError(e, { categorie: 'rendu', origine: 'ordi' });
    return coupDoux(pos, Math.random);
  }
}

export function PartieDecouverte({ onFin, onQuitter }: { onFin: () => void; onQuitter: () => void }) {
  // « Rejouer » repart d'un écran neuf : la partie gardée vient d'être effacée.
  const [partie, setPartie] = useState(0);
  return <Partie key={partie} onFin={onFin} onQuitter={onQuitter} onRejouer={() => { setPartie(n => n + 1); window.scrollTo({ top: 0 }); }} />;
}

function Partie({ onFin, onQuitter, onRejouer }: { onFin: () => void; onQuitter: () => void; onRejouer: () => void }) {
  const [depart] = useState(() => {
    const a = lireAvancement(readLocal<unknown>(DECOUVERTE_KEY, null));
    return { ...a, ...(rejouer(a.coups) ?? { pos: newPosition(TAILLE), but: 'capture' as const, coupsNoirs: 0 }) };
  });
  const [jeu, setJeu] = useState({ pos: depart.pos, but: depart.but, coupsNoirs: depart.coupsNoirs, coups: depart.coups });
  const [phase, setPhase] = useState<Phase>({ quoi: 'jeu' });
  const vues = useRef<Notion[]>(depart.vues);
  const [parole, setParole] = useState<Parole>({ cle: depart.coups ? 'ecran.reprise' : 'poser', ton: 'neutre', n: 0 });
  const [aide, setAide] = useState<number | null>(null);
  const [refus, setRefus] = useState<{ p: number; n: number } | null>(null);
  /** Mochi propose de compter : tout est fermé, il passe, ou la partie est longue. */
  const [compter, setCompter] = useState(false);
  const [reduit] = useState(prefersReducedMotion);
  const [reglages] = useState(settingsCourants);
  const vivant = useRef(true);
  /** La phrase dite sur le coup du joueur reste pendant la réponse de Mochi (une prise, un nouveau but). */
  const garder = useRef(false);
  // Comme une leçon (#236) : toute la partie, écran de fin compris, est un exercice.
  useExercice(true);
  const titre = useTitreFocus();
  const { pos, but, coupsNoirs, coups } = jeu;

  /** Une règle est notée comme expliquée, et mesurée, la première fois seulement. */
  function noter(notion: Notion | undefined, reprise = false) {
    if (!notion || (!reprise && vues.current.includes(notion))) return;
    if (!reprise) vues.current = [...vues.current, notion];
    track(EVENTS.decouverteEtape, { index: NOTIONS.indexOf(notion) + 1, concept: notion, reprise });
  }
  function dire(m: Moment, ton: Parole['ton'] = 'neutre', tenir = false) {
    garder.current = tenir;
    noter(m.notion);
    // Le même but redit au tour suivant : la bulle ne bouge pas, et un lecteur d'écran ne la relit pas.
    setParole(p => ({ ...m, ton, n: p.cle === m.cle && m.cle.startsWith('but.') && p.vars?.n === m.vars?.n ? p.n : p.n + 1 }));
  }

  useEffect(() => {
    vivant.current = true;
    const derniere = depart.vues.at(-1);
    if (depart.coups && derniere) noter(derniere, true); else noter('poser');
    return () => { vivant.current = false; };
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    if (phase.quoi !== 'jeu' || !coups) return;
    writeLocal(DECOUVERTE_KEY, { ...lireAvancement(readLocal<unknown>(DECOUVERTE_KEY, null)), coups, vues: vues.current });
  }, [coups, parole.n]); // eslint-disable-line react-hooks/exhaustive-deps

  function onPlay(p: number) {
    if (phase.quoi !== 'jeu' || pos.toPlay !== 1) return;
    const r = play(pos, p);
    if (typeof r === 'string') {
      if (r === 'ko' || r === 'suicide') {
        playFail(); hapticIllegal();
        setRefus(s => ({ p, n: (s?.n ?? 0) + 1 }));
        dire({ cle: r, notion: r }, 'revoir');
      }
      return;
    }
    playStone(p, TAILLE); hapticStone();
    setAide(null); setRefus(null); garder.current = false;
    const gain = r.captures[1] - pos.captures[1], n = coupsNoirs + 1, suite = butApres(but, r, n);
    if (gain > 0) { playCapture(gain); playSuccess(); hapticSuccess(); }
    if (suite !== but) dire({ cle: r.captures[1] >= CAPTURES ? 'terrain' : 'terrain.sans', notion: 'terrain' }, gain > 0 ? 'juste' : 'neutre', true);
    else if (gain > 0) {
      const premiere = !vues.current.includes('capture');
      dire({ cle: gain > 1 && !premiere ? 'capture.plusieurs' : premiere ? 'capture' : 'capture.encore', notion: premiere ? 'capture' : undefined, vars: { n: gain } }, 'juste', true);
    } else if (but === 'terrain' && !vues.current.includes('dedans') && dansSonTerrain(pos, r, p)) dire({ cle: 'dedans', notion: 'dedans' }, 'neutre', true);
    setJeu({ pos: r, but: suite, coupsNoirs: n, coups: ajouterCoup(coups, p) });
  }

  // La réponse de Mochi, après une courte pause (presque aucune en mouvements réduits).
  useEffect(() => {
    if (phase.quoi !== 'jeu' || pos.toPlay !== 2) return;
    let annule = false;
    void Promise.all([coupMochi(pos, but), pause(reduit ? 120 : REPONSE_MS)]).then(async ([m]) => {
      if (annule) return;
      const joue = play(pos, m), r = typeof joue === 'string' ? play(pos, -1) as Position : joue, passe = r.lastMove === -1;
      if (!passe) playStone(r.lastMove!, TAILLE, true);
      const perdues = r.captures[2] - pos.captures[2];
      if (perdues > 0) { playCapture(perdues); hapticFail(); }
      setJeu(j => ({ ...j, pos: r, coups: ajouterCoup(coups, passe ? -1 : m) }));
      const moment = momentDe(pos, r, but, vues.current);
      // Une règle qui vient d'être dite reste à l'écran, sauf si une pierre du joueur est prise ou menacée.
      const urgent = moment.cle.startsWith('danger') || moment.cle.startsWith('perdue');
      if (!garder.current || urgent) dire(moment, perdues > 0 ? 'revoir' : 'neutre');
      if (but !== 'terrain' || compter) return;
      const long = coupsNoirs >= COUPS_MAX;
      const ferme = passe || (nbPierres(r) >= PIERRES_FERMEE && toutFerme(r, await mortesDe(r)));
      if (!vivant.current || !(ferme || long)) return;
      setCompter(true); setAide(null);
      dire(ferme ? { cle: 'fin', notion: 'fin' } : { cle: 'fin.longue' }, 'neutre', true);
    });
    return () => { annule = true; };
  }, [pos, phase.quoi]); // eslint-disable-line react-hooks/exhaustive-deps

  // Hésitation : un endroit où regarder, jamais le point. Inutile si le point vert est déjà montré.
  const montre = /^(atari|danger)/.test(parole.cle);
  const attend = phase.quoi === 'jeu' && pos.toPlay === 1 && !compter && aide === null && !montre;
  useEffect(() => {
    if (!attend) return;
    const t = window.setTimeout(montrerAide, HESITATION_MS + (parole.notion || garder.current ? LECTURE_MS : 0));
    return () => window.clearTimeout(t);
  }, [attend, parole.n]); // eslint-disable-line react-hooks/exhaustive-deps
  function montrerAide() {
    const a = aideLibre(pos, but);
    if (!a) return;
    setAide(a.zone); dire({ cle: a.cle });
  }

  /** Mochi ferme les frontières pour les deux, un coup chacun, puis compte. Le joueur ne marque aucune pierre morte. */
  async function finir() {
    setPhase({ quoi: 'finition' }); setAide(null); setRefus(null);
    dire({ cle: 'compte.finir' });
    let q = pos;
    for (let k = 0, passes = 0, mortes: number[] = []; k < FINITION_MAX && passes < 2; k++) {
      if (k % 4 === 0) mortes = await mortesDe(q);
      if (!vivant.current) return;
      const m = coupDeFermeture(q, mortes);
      q = play(q, m) as Position;
      passes = m < 0 ? passes + 1 : 0;
      if (m < 0) continue;
      const vu = q;
      setJeu(j => ({ ...j, pos: vu })); playStone(m, TAILLE, q.toPlay === 1);
      if (!reduit) await pause(FINITION_MS);
    }
    const mortes = await mortesDe(q, true);
    if (vivant.current) setPhase({ quoi: 'compte', mortes, r: resultat(q, mortes) });
  }
  function terminer(r: Resultat) {
    const deja = lireAvancement(readLocal<unknown>(DECOUVERTE_KEY, null)).fini;
    writeLocal(DECOUVERTE_KEY, { coups: '', vues: [], fini: true });
    track(EVENTS.decouverteFinie, { premiere: !deja, issue: r.issue, coups: coupsNoirs, captures: pos.captures[1] });
    // XP comme une leçon (docs/game-design/economie.md), une seule fois par appareil, victoire ou non.
    if (!deja) gagnerXp('lecon');
    setPhase({ quoi: 'fini', r, xp: !deja });
    window.scrollTo({ top: 0 });
  }
  function quitter() {
    const concept = vues.current.at(-1) ?? 'poser';
    track(EVENTS.decouverteQuittee, { concept, index: NOTIONS.indexOf(concept) + 1 });
    onQuitter();
  }

  const zones = useMemo(() => terrains(pos), [pos]);
  if (phase.quoi === 'fini') return <FinDecouverte r={phase.r} xp={phase.xp} celebrer={reglages.celebrations} reduit={reduit} onFin={onFin} onRejouer={onRejouer} />;

  // ---------- Ce que montre le plateau ----------
  const compte = phase.quoi === 'compte' ? phase : null, aToi = phase.quoi === 'jeu' && pos.toPlay === 1;
  const marks: BoardMarks = { last: compte ? null : pos.lastMove };
  if (compte) { marks.owner = compte.r.owner; marks.ownerFondu = !reduit; marks.dead = new Set(compte.mortes); }
  else if (but === 'terrain') marks.owner = zones.owner;
  if (aToi) {
    marks.libs = parole.libs; marks.targets = parole.cibles; marks.zone = aide ?? undefined; marks.mistake = refus?.p;
    if (parole.ouverts) marks.ouverts = frontieresOuvertes(pos.board, TAILLE);
  }

  // ---------- Ce que dit Mochi ----------
  const texte = compte
    ? [compte.mortes.length > 0 && td('compte.mortes'), td('compte.detail', { t1: compte.r.terrain[1], p1: compte.r.prises[1], toi: compte.r.toi, t2: compte.r.terrain[2], p2: compte.r.prises[2], mochi: compte.r.mochi })].filter(Boolean).join(' ')
    : td(parole.cle, parole.vars);
  const ton = compte ? 'neutre' : parole.ton;
  const humeur: HumeurMochi = ton === 'revoir' ? 'pensif' : ton === 'juste' ? 'content' : compte ? 'fier' : 'neutre';

  const { toi, mochi } = compte ? compte.r : pointsActuels(pos), prises = Math.min(CAPTURES, pos.captures[1]);
  const finissable = but === 'terrain' && nbPierres(pos) >= PIERRES_FINIR;
  return (
    <div className="lecteur lecteur-lecon decouverte" data-moment={ton === 'revoir' ? 'revoir' : ton === 'juste' ? 'juste' : 'consigne'}
      data-phase={phase.quoi} data-but={but} data-parole={parole.cle} data-tour={aToi ? 'toi' : 'mochi'}>
      <div className="lecteur-tete">
        <Retour label={td('ecran.quitter')} onClick={quitter} />
        <div className="lecteur-nom lecteur-nom-lecon">
          {but === 'capture' ? (
            <div className="decouverte-progres" role="progressbar" aria-label={td('ecran.but.capture')} aria-valuemin={0} aria-valuemax={CAPTURES} aria-valuenow={prises}
              aria-valuetext={td('ecran.prises', { n: prises, total: CAPTURES })}>
              <span className="decouverte-barre" aria-hidden="true"><i style={{ width: `${(prises / CAPTURES) * 100}%` }} /></span>
              <small data-testid="decouverte-score">{td('ecran.prises', { n: prises, total: CAPTURES })}</small>
            </div>
          ) : (
            <div className="decouverte-progres"><small data-testid="decouverte-score">{td('ecran.points', { toi, mochi })}</small></div>
          )}
          <h2 className="lecteur-titre" ref={titre} tabIndex={-1}><span>{td(phase.quoi === 'jeu' ? `ecran.but.${but}` as CleDecouverte : 'ecran.but.compte')}</span></h2>
        </div>
      </div>

      <div className="lecteur-plateau">
        <div className="plateau-cadre">
          <Board lieu="lecon" size={TAILLE} board={pos.board} interactive={aToi} confirmTouch={reglages.confirmTouch} onPlay={onPlay} marks={marks}
            shake={refus} versCouvercles noms={{ 2: 'Mochi' }} />
        </div>
      </div>

      <div className="mochi-zone">
        <PortraitMochi humeur={humeur} decoratif className="mochi-portrait" />
        <div key={compte ? 'compte' : parole.n} role="status" aria-live="polite"
          className={['bubble', 'mochi-bulle', ton !== 'neutre' && `verdict verdict-${ton}`].filter(Boolean).join(' ')}>
          {ton !== 'neutre' && <Marque juste={ton === 'juste'} taille={26} />}
          <p>{texte}</p>
        </div>
      </div>

      <div className="lecon-actions">
        {compte ? <button type="button" className="cta" data-action="continuer" onClick={() => terminer(compte.r)}>{td('ecran.continuer')}</button>
          : phase.quoi === 'jeu' && compter ? <button type="button" className="cta" data-action="compter" disabled={!aToi} onClick={() => void finir()}>{td('ecran.compter')}</button>
          : aToi && finissable ? <button type="button" className="lien" data-action="finir" onClick={() => void finir()}>{td('ecran.finir')}</button>
          : aToi && aide === null && !montre ? <button type="button" className="lien" data-action="pouce" onClick={montrerAide}>{td('ecran.pouce')}</button>
          : null}
      </div>
    </div>
  );
}

/** Fin : le vrai résultat, l'XP si elle vient d'être gagnée, et la suite. Après une défaite, l'action principale est la revanche. */
function FinDecouverte({ r, xp, celebrer, reduit, onFin, onRejouer }: { r: Resultat; xp: boolean; celebrer: boolean; reduit: boolean; onFin: () => void; onRejouer: () => void }) {
  const titre = useRef<HTMLHeadingElement>(null);
  const portrait = useRef<HTMLDivElement>(null);
  const [gerbe, setGerbe] = useState<null | { x: number; y: number }>(null);
  const gagne = r.issue === 'gagne';
  useEffect(() => {
    titre.current?.focus({ preventScroll: true });
    if (!celebrer) return;
    if (!gagne) { playSuccess(); return; }
    playVictory(); hapticVictory();
    if (reduit) return;
    const b = portrait.current?.getBoundingClientRect();
    setGerbe(b ? { x: b.left + b.width / 2, y: b.top + b.height / 2 } : { x: window.innerWidth / 2, y: window.innerHeight * 0.3 });
  }, []); // eslint-disable-line react-hooks/exhaustive-deps
  const suite = { texte: td('ecran.continuer'), agir: onFin }, encore = { texte: td('ecran.rejouer'), agir: onRejouer };
  const [principale, seconde] = gagne ? [suite, encore] : [encore, suite];
  return (
    <div className="lecteur fin-lecon fin-decouverte" data-testid="fin-decouverte" data-issue={r.issue}>
      <div className="fin-sceau" ref={portrait}><PortraitMochi humeur={gagne ? 'fier' : 'content'} taille={96} decoratif /></div>
      <h2 className="fin-titre" ref={titre} tabIndex={-1}>{td(`fin.${r.issue}`)}</h2>
      <p className="fin-acquis">{td(`fin.${r.issue}.texte`, { toi: r.toi, mochi: r.mochi })}</p>
      {xp && <div className="fin-gain"><XpEnLigne anime={celebrer} /></div>}
      <div className="fin-actions">
        <button type="button" className="cta" onClick={principale.agir}>{principale.texte}</button>
        <button type="button" className="lien" onClick={seconde.agir}>{seconde.texte}</button>
      </div>
      {gerbe && <Confettis origine={gerbe} onFin={() => setGerbe(null)} />}
    </div>
  );
}
