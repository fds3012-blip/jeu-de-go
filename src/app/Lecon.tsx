// Lecteur de leçon et fin de leçon (issues #40, #54, #101, #198, #200 ; recette du 30/09, R2 : lecteur v3).
// L'écran se lit de haut en bas : les points d'étapes, le plateau, puis Mochi qui parle (consigne, bravo, erreur douce)
// et une seule action en relief quand il y en a une. Le chemin des leçons, lui, est dans Learn.tsx.
import { useEffect, useMemo, useRef, useState } from 'react';
import { LESSONS, chapitreDe, explicationRefus, type Lesson } from '../content/lessons';
import { acquis } from '../content/acquis';
import { Board, type BoardMarks } from '../ui/Board';
import { C, M, vueDe, type FenetrePlateau } from '../ui/boardArt';
import { LIGNES_CONFORT, fenetreDe, lignesVisibles } from '../content/cadreLecon';
import { CASE_MS, TEMPS_MS, imageDuGeste, imagesDemo, type DemoImage } from '../content/demo';
import { PortraitMochi } from '../ui/Portrait';
import { SceauLecon } from '../ui/SceauLecon';
import { Confettis } from '../ui/Confettis';
import { Etapes, Marque, Retour } from '../ui/Lecteur';
import { useTitreFocus } from '../ui/titreFocus';
import { NiveauAtteint } from '../ui/Niveau';
import { XpEnLigne } from '../ui/PastilleXp';
import { InviterApp } from '../ui/PartagerApp';
import { fr } from '../ui/typo';
import { fromRows } from '../go/position';
import { play, type Position } from '../go/rules';
import { fromLabel, toLabel } from '../go/coords';
import { score } from '../go/score';
import { prefersReducedMotion, readLocal, writeLocal } from './hooks';
import { playFail, playStone, playSuccess, playVictory } from '../ui/sound';
import { hapticFail, hapticStone, hapticSuccess, hapticVictory } from '../ui/haptics';
import { EVENTS, track } from '../data/analytics';
import { gagnerXp } from './xp';
import { validerDefi } from './defiAppareil';
import { SERIE_KEY, numeroDuJour, type Serie } from './goDuJour';
import { avancementDuJour } from './jalonsSerie';
import { SerieDuJour } from '../ui/SerieDuJour';
import { actionsFin, etapes, finDeChapitre, finDeLecon, titreCourt, type ActionFin, type Progression } from './apprendre';
import { GUIDE_KEY, doitGuider, humeurMochi, pointsGuide, type Moment } from './lecon';
import { t } from '../content/i18n/secondaires';
import { lireFile, retirerFete, useExercice } from '../ui/celebrations';
import { niveauEnAttente } from '../ui/fileFetes';
import { BoutonAide } from '../ui/BoutonAide';
import { ficheDeLecon } from './ouvrirAide';
import '../ui/lecon.css';

/** Fond du compteur de libertés, posé sur le bois comme les autres marques jade. */
const JADE_COMPTEUR = '#3CC48E';

function lineOf(p: number, n: number) { const x = p % n, y = Math.floor(p / n); return Math.min(x, y, n - 1 - x, n - 1 - y); }

interface PlayerProps {
  /** Leçon à jouer : l'accueil ne connaît que son résumé (#16, src/content/leconsResume.ts), le lecteur prend la leçon complète. */
  lesson: Pick<Lesson, 'id'>;
  start: number;
  confirmTouch: boolean;
  /** Progression de toutes les leçons, pour la rangée de pierres de la fin de leçon. */
  progress?: Progression;
  /** Réglage « Célébrations » : faux coupe le carillon et les confettis de la dernière leçon. */
  celebrer?: boolean;
  onProgress: (steps: number) => void;
  onExit: () => void;
  /** #640 : libellé de la sortie quand la leçon est posée hors d'Apprendre (« Retour ») ; sinon « Retour à Apprendre ». */
  retour?: string;
  /** Ouvre la leçon suivante ; absent pour la dernière. */
  onNext?: () => void;
  /** Fin de leçon (#200) : série de 3 problèmes du thème de la leçon (`themes` : leurs noms) ; absente si la leçon n'a pas de thème. */
  pratique?: { themes: string[]; ouvrir: () => void };
  /** Fin de chapitre (#200) : lance une partie contre le premier adversaire. */
  jouer?: { nom: string; lancer: () => void };
  /** Leçon complète hors du catalogue (#454 : leçon d'essai des grands plateaux, derrière un paramètre de test). */
  lecon?: Lesson;
  /**
   * #523 : parcours hors du chemin (introduction des règles). Ni mesure de leçon, ni XP, ni défi du jour, ni écran de fin
   * de leçon : `onFin` reçoit le nombre d'écrans passés par « Je sais ». `onEtape` : écran affiché (index depuis 0).
   * `passer` : libellé du lien « Je sais », qui passe l'écran (rappel express) ; absent, aucun écran ne se passe.
   * `mots` (#710) : le mot du go de chaque écran, en étiquette au-dessus de Mochi.
   */
  parcours?: { retour: string; terminer: string; passer?: { libelle: string; aria: string }; mots?: string[]; onEtape: (i: number) => void; onFin: (passees: number) => void };
}

export function LessonPlayer({ lesson: { id: leconId }, start, confirmTouch, progress = {}, celebrer = true, onProgress, onExit, retour, onNext, pratique, jouer, lecon, parcours }: PlayerProps) {
  const lesson = lecon ?? LESSONS.find(l => l.id === leconId)!;
  const [idx, setIdx] = useState(Math.min(start, lesson.steps.length - 1));
  const [answer, setAnswer] = useState<{ ok: boolean; p?: number; after?: Position; choice?: number; n: number } | null>(null);
  /** Choix faux déjà touchés au quiz (#198) : ils restent marqués, les autres restent touchables. */
  const [faux, setFaux] = useState<number[]>([]);
  const [fini, setFini] = useState(false);
  // #U4 : cette leçon vient-elle d'allumer la série du jour ? La fin de leçon le dit une fois.
  const [serieAllumee, setSerieAllumee] = useState<ReturnType<typeof avancementDuJour>>(null);
  // #236 (N2) : la leçon entière, écran de fin compris, est un exercice : l'XP se lit sur l'écran de fin,
  // la fête de niveau attend qu'on le quitte (FinLecon lui donne alors son écran à lui).
  useExercice(true);
  const titre = useTitreFocus();
  const step = lesson.steps[idx];
  const { pos, marked } = useMemo(() => fromRows(step.rows), [step]);
  // #454 : 9, 13 ou 19 lignes (celles de la position), et la zone montrée si l'étape est cadrée.
  const n = pos.size;
  const fen = useMemo(() => fenetreDe(step.cadre, n), [step, n]);
  // Intersections plus petites que sur le 9 × 9 entier : la seconde touche de confirmation est toujours demandée.
  const confirmer = confirmTouch || lignesVisibles(n, fen) > LIGNES_CONFORT;
  const owner = useMemo(() => (step.kind === 'quiz' && step.terr ? score(pos, 0, 'japanese').owner : undefined), [step, pos]);
  const derniere = idx === lesson.steps.length - 1;
  // Démonstration (#101) : un temps toutes les 600 ms ; mouvements réduits : l'état final d'emblée.
  const images = useMemo(() => (step.kind === 'info' && step.demo ? imagesDemo(step.rows, step.demo, step.avant) : null), [step]);
  // Geste (#198) : la démonstration s'arrête sur l'image `pause` jusqu'à ce que l'élève pose la pierre ou touche le point.
  const geste = step.kind === 'info' && step.demo ? step.geste : undefined;
  const pause = useMemo(() => (step.kind === 'info' && step.demo && step.geste ? imageDuGeste(step.rows, step.demo, step.avant, step.geste) : -1), [step]);
  const [gesteFait, setGesteFait] = useState(false);
  const [rate, setRate] = useState<{ p: number; n: number } | null>(null);
  /** #774 : première touche à côté du point vert ; la pierre fantôme s'efface, la croix et Mochi répondent. */
  const [aCote, setACote] = useState(false);
  /** Point du geste réussi (#710) : un anneau de jade s'ouvre dessus, comme sur une bonne réponse. */
  const [gesteJuste, setGesteJuste] = useState<{ p: number; n: number } | null>(null);
  const aFaire = !!geste && !gesteFait;
  // #710 : `apres` : la démonstration se joue en entier avant de demander le geste (expliquer, puis faire).
  const apres = !!geste && 'touche' in geste && !!geste.apres;
  const gesteA = useRef(0);
  const [reduit] = useState(prefersReducedMotion);
  const fin = images ? images.length - 1 : 0;
  const limite = images ? (aFaire && !apres ? pause : fin) : 0;
  const [temps, setTemps] = useState(() => (reduit ? limite : 0));
  const demoFinie = !images || temps >= fin;
  // Le geste se demande quand il peut se faire : tout de suite, ou une fois la démonstration finie (`apres`).
  const attente = aFaire && (!apres || demoFinie);
  useEffect(() => { setTemps(reduit ? limite : 0); }, [images, reduit]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    if (!images || temps >= limite) return;
    const m = window.setTimeout(() => {
      const suivant = images[temps + 1];
      if (suivant.derniere != null && suivant.derniere !== images[temps].derniere) { playStone(suivant.derniere, n); }
      setTemps(temps + 1);
    }, TEMPS_MS);
    return () => window.clearTimeout(m);
  }, [images, temps, limite, n]);

  // #523 : écran affiché d'un parcours hors du chemin (introduction des règles), mesuré par son propre événement.
  const passees = useRef(0);
  useEffect(() => { parcours?.onEtape(idx); }, [idx]); // eslint-disable-line react-hooks/exhaustive-deps
  // Événement d'entonnoir (#198) : leçons terminées ÷ leçons commencées. Pas pour un parcours hors du chemin.
  useEffect(() => {
    if (parcours) return;
    track(EVENTS.leconCommencee, { lecon: lesson.id, rang: LESSONS.indexOf(lesson) + 1, etape: Math.min(start, lesson.steps.length - 1) + 1 });
  }, [lesson.id]); // eslint-disable-line react-hooks/exhaustive-deps

  // Guidage (R2) : la toute première étape interactive, un halo discret sur le point à toucher, une seule fois par appareil.
  const guide = useMemo(() => pointsGuide(step, attente, n), [step, attente, n]);
  // Étape guidée : la première qui a un point à montrer ; la clé est posée dès qu'elle s'affiche, les suivantes n'ont rien.
  const [guidee, setGuidee] = useState(-1);
  useEffect(() => {
    if (guidee === -1 && doitGuider(readLocal<string | null>(GUIDE_KEY, null), guide)) { setGuidee(idx); writeLocal(GUIDE_KEY, '1'); }
  }, [guidee, guide, idx]);
  const halo = guidee === idx && !answer && !rate ? guide : [];

  function next() {
    onProgress(idx + 1);
    if (derniere && parcours) { parcours.onFin(passees.current); return; }
    if (derniere) {
      track(EVENTS.leconTerminee, { lecon: lesson.id, rang: LESSONS.indexOf(lesson) + 1 });
      const avant = readLocal<Serie | null>(SERIE_KEY, null);
      const { serie } = validerDefi('lecon'); // #199 : une leçon terminée est le défi du jour (série de l'appareil, SERIE_UN_DEFI)
      setSerieAllumee(avancementDuJour(avant, serie, numeroDuJour(new Date())));
      if ((progress[lesson.id] ?? 0) < lesson.steps.length) gagnerXp('lecon'); // une seule fois par leçon
      setFini(true);
    } else { setIdx(idx + 1); setAnswer(null); setFaux([]); setGesteFait(false); setRate(null); setGesteJuste(null); setACote(false); }
    window.scrollTo({ top: 0 });
  }
  function repondre(ok: boolean, extra: { p?: number; after?: Position; choice?: number }) {
    if (ok) { playSuccess(); hapticSuccess(); } else { playFail(); hapticFail(); }
    setAnswer(a => ({ ok, ...extra, n: (a?.n ?? 0) + 1 }));
  }
  /** Geste de la démonstration : juste, la suite se joue ; faux, le point se marque et l'élève rejoue tout de suite. */
  function onGeste(p: number) {
    if (!geste || !images) return;
    const bons = 'pose' in geste ? [geste.pose] : geste.touche;
    if (!bons.map(a => fromLabel(a, n)).includes(p)) {
      playFail(); hapticFail();
      setRate(r => ({ p, n: (r?.n ?? 0) + 1 }));
      return;
    }
    gesteA.current = Date.now();
    setRate(null);
    setGesteFait(true);
    setGesteJuste(j => ({ p, n: (j?.n ?? 0) + 1 }));
    if ('pose' in geste) { playStone(p, n); hapticStone(); } else if (step.kind === 'info' && step.fait) { playSuccess(); hapticSuccess(); } else hapticStone();
    if (!apres) setTemps(reduit ? images.length - 1 : 'pose' in geste ? pause + 1 : pause);
  }
  function onPlay(p: number) {
    if (attente) { onGeste(p); return; }
    if (answer?.ok) return;
    // Question « touche » : on désigne un point, sans poser de pierre.
    if (step.kind === 'touche') { hapticStone(); repondre(step.accept.map(a => fromLabel(a, n)).includes(p), { p }); return; }
    if (step.kind !== 'move') return;
    const r = play(pos, p);
    // Coup interdit (suicide, ko) : silencieux, sauf si l'étape l'explique (#523 : « en A1, ta pierre n'aurait aucune liberté »).
    if (typeof r === 'string') { if (step.refus?.some(x => x.points.includes(toLabel(p, n)))) repondre(false, { p }); return; }
    const ok = step.accept === 'line3' ? lineOf(p, n) >= 2
      : step.accept === 'terrB' ? score(pos, 0, 'japanese').owner[p] === 1
      : step.accept.map(a => fromLabel(a, n)).includes(p);
    playStone(p, n); hapticStone();
    repondre(ok, { p, after: ok ? r : undefined });
  }

  if (fini) {
    return <FinLecon lesson={lesson} progress={{ ...progress, [lesson.id]: lesson.steps.length }} celebrer={celebrer} serie={serieAllumee} onNext={onNext} onExit={onExit} retour={retour} pratique={pratique} jouer={jouer} />;
  }

  const img = images ? images[Math.min(temps, images.length - 1)] : null;
  const board = img ? img.board : answer?.ok && answer.after ? answer.after.board : pos.board;
  // #710 : le point de progression s'allume dès le geste réussi (écrans qui disent `fait`), pas à l'écran suivant.
  const gesteReussi = gesteFait && step.kind === 'info' && !!step.fait;
  const faites = idx + (answer?.ok || gesteReussi ? 1 : 0);
  // En attente du geste « pose » : seul le point à jouer est vert (le compteur de libertés reste).
  const vert = attente && geste && 'pose' in geste ? [fromLabel(geste.pose, n)] : null;
  const libelleCta = derniere ? parcours?.terminer ?? t('lecon.terminer') : t('apprendre.continuer');
  // #710, #713 : « touche le point » ne pose pas de pierre : sur un plateau lisible (9 lignes au plus, `LIGNES_CONFORT`), une seule
  // touche répond, sans pierre fantôme ni seconde touche (la pose d'une pierre, elle, se confirme comme en partie). Introduction
  // et leçons. Sur un grand plateau, les points sont petits : la seconde touche reste demandée.
  const toucheSeule = lignesVisibles(n, fen) <= LIGNES_CONFORT && (step.kind === 'touche' || (attente && !!geste && 'touche' in geste));
  // #774 : le point à jouer est montré en vert (geste « pose », ou coup dont les points verts sont la réponse). Toucher ailleurs
  // répond dès la première touche : sans cela, un débutant voyait une pierre pâle au mauvais endroit, sans un mot.
  const montres = vert ?? (step.kind === 'move' && Array.isArray(step.accept) && step.libs?.join() === step.accept.join() ? step.accept.map(a => fromLabel(a, n)) : null);
  const cta = <button className={parcours ? 'cta cta-appel' : 'cta'} onClick={next}>{libelleCta}</button>;
  const marks: BoardMarks = img
    ? { libs: vert ?? [...img.libs, ...img.yeux], targets: img.atari, mistake: attente && rate ? rate.p : img.interdit, last: img.derniere ?? null, ...territoire(img.terr, reduit, n),
        note: img.compteur ? { p: img.compteur.p, fond: JADE_COMPTEUR, texte: '#0B2A1D', symbole: String(img.compteur.n), libelle: t('lecon.libertes', { n: img.compteur.n }), cle: `${idx}-${temps}` } : undefined }
    : { libs: step.kind === 'info' || step.kind === 'move' ? (step.libs ?? (step.kind === 'move' ? step.aide : undefined))?.map(l => fromLabel(l, n)) : undefined, targets: marked, owner,
        ok: answer?.ok ? answer.p : undefined, mistake: answer && !answer.ok ? answer.p : undefined, last: answer?.ok ? answer.p : null };

  // Ce que Mochi dit, et avec quelle tête. Le geste raté et l'erreur se corrigent sur le plateau, sans bouton.
  const quizFaux = step.kind === 'quiz' && !!answer && !answer.ok;
  const demande = attente && !!geste && 'touche' in geste ? geste.demande : undefined;
  const moment: Moment = attente && rate ? 'revoir' : answer ? (answer.ok ? 'juste' : 'revoir') : gesteReussi ? 'juste' : 'consigne';
  const cle = attente && rate ? `geste-${rate.n}` : answer ? `reponse-${answer.n}` : gesteReussi ? `fait-${idx}` : demande ? `demande-${idx}` : `consigne-${idx}`;
  // La bulle décrit l'écran tel qu'il est (#710) : la consigne, puis la demande, puis ce qui vient de se passer.
  let parole: string;
  if (attente && rate && geste) parole = 'pose' in geste ? t('lecon.poseVert') : geste.no;
  else if (answer && step.kind !== 'info') {
    parole = answer.ok ? step.ok
      : t('lecon.essaieEncore', { no: step.kind === 'move' && answer.p != null ? explicationRefus(step, toLabel(answer.p, n)) : step.no });
  } else if (gesteReussi && step.kind === 'info') parole = step.fait!;
  else parole = demande ?? step.text;
  // Les verdicts d'un coup ou d'un point touché gardent leur nom de feuille (`verdict`) : les parcours e2e les lisent.
  const verdict = (!!answer && step.kind !== 'info' && !quizFaux) || gesteReussi;
  const juste = answer ? answer.ok : true;
  const classeBulle = ['bubble', 'mochi-bulle', verdict && `verdict verdict-${juste ? 'juste' : 'revoir'}`, quizFaux && 'choix-aide'].filter(Boolean).join(' ');
  // L'action principale, quand il y en a une : après une démonstration vue (geste fait), ou une bonne réponse.
  const action = step.kind === 'info' && !aFaire ? cta : answer?.ok && step.kind !== 'info' ? cta : null;
  // #710 : dans un parcours, la bulle dit où toucher ensuite, et le bouton le montre (anneau pulsé, pas en mouvements réduits).
  const suite = !!parcours && !!action;

  return (
    <div className="lecteur lecteur-lecon" data-moment={moment}>
      <div className="lecteur-tete">
        <Retour label={parcours?.retour ?? retour ?? t('lecon.retourChemin')} onClick={onExit} />
        {/* Passe design #509 (point 9) : même grammaire que l'en-tête d'un problème, la ligne fine (les points d'étapes)
            au-dessus du titre, qui garde ainsi toute la largeur et l'encre du texte. */}
        <div className="lecteur-nom lecteur-nom-lecon">
          <Etapes total={lesson.steps.length} faites={faites} />
          <h2 className="lecteur-titre" ref={titre} tabIndex={-1}><span>{fr(lesson.title)}</span></h2>
        </div>
        {/* #362 : « ? » ouvre l'aide sur le mot que la leçon enseigne, sans quitter la leçon. */}
        <BoutonAide depuis="lecon" {...ficheDeLecon(lesson.id)} />
      </div>
      {/* Zone souple : le plateau prend la place qui reste entre la barre et Mochi (iPhone SE compris). */}
      <div className={`lecteur-plateau${img?.atari.length ? ' demo-atari' : ''}`} data-demo={images ? (attente ? 'geste' : demoFinie ? 'finie' : 'en-cours') : undefined}
        onClick={images && !demoFinie && temps < limite ? () => { if (Date.now() - gesteA.current > 400) setTemps(limite); } : undefined}>
        <div className="plateau-cadre" data-a-cote={aCote || undefined}>
          <Board lieu="lecon" size={n} fenetre={fen} board={board} interactive={attente || ((step.kind === 'move' || step.kind === 'touche') && !answer?.ok)} confirmTouch={confirmer && !toucheSeule}
            onFantome={montres ? p => { const ailleurs = p >= 0 && !montres.includes(p); setACote(ailleurs); if (ailleurs) onPlay(p); } : undefined}
            toucher={step.kind === 'touche' || (attente && !!geste && 'touche' in geste)} stonesTappable={attente && !!geste && 'touche' in geste} onPlay={onPlay} marks={marks} />
          <Halos guide={halo} juste={answer?.ok && answer.p != null ? { p: answer.p, n: answer.n } : gesteJuste} reduit={reduit} size={n} fenetre={fen} />
        </div>
      </div>
      {img?.terr && <Compteur cle={`${idx}-${temps}`} n={img.terr.points.length} reduit={reduit} />}
      {/* #710 : le mot du go de l'écran, au-dessus de Mochi (introduction des règles). */}
      {parcours?.mots?.[idx] && <p className="notion" data-testid="notion"><span>{t('intro.motDuGo')}</span><b>{parcours.mots[idx]}</b></p>}

      <div className="mochi-zone">
        <PortraitMochi humeur={humeurMochi(moment)} decoratif className="mochi-portrait" />
        <div key={cle} className={classeBulle} role="status" aria-live="polite">
          {verdict && !gesteReussi && <Marque juste={juste} taille={26} />}
          {quizFaux && <Marque juste={false} taille={26} />}
          {suite ? (
            <div className="bulle-corps">
              <p>{fr(parole)}</p>
              <span className="bulle-suite" data-testid="bulle-suite">{t('intro.suite', { bouton: libelleCta })}</span>
            </div>
          ) : <p>{fr(parole)}</p>}
        </div>
      </div>

      {step.kind === 'quiz' && (
        <div className={`choix${step.choices.some(c => /\p{L}/u.test(c)) ? ' choix-mots' : ''}`} role="group" aria-label={t('lecon.taReponse')}>
          {step.choices.map((c, i) => (
            <button key={c} disabled={answer?.ok && answer.choice !== i} aria-disabled={faux.includes(i) || undefined}
              className={answer?.ok && answer.choice === i ? 'choix-juste' : faux.includes(i) ? 'choix-faux' : undefined}
              onClick={() => {
                if (answer?.ok || faux.includes(i)) return;
                if (i !== step.answer) setFaux(f => [...f, i]);
                repondre(i === step.answer, { choice: i });
              }}>{c}</button>
          ))}
        </div>
      )}

      <div className="lecon-actions">
        {action}
        {/* #523 (rappel express) : « Je sais » passe l'écran, tant qu'il n'est pas réussi. */}
        {parcours?.passer && !action && (
          <button type="button" className="lien" data-testid="je-sais" aria-label={parcours.passer.aria}
            onClick={() => { passees.current += 1; next(); }}>{parcours.passer.libelle}</button>
        )}
        {images && images.length > 1 && !attente && (
          <button className="lien revoir" disabled={!demoFinie} onClick={() => setTemps(0)}>{t('apprendre.revoir')}</button>
        )}
      </div>
    </div>
  );
}

/**
 * Calque posé sur le plateau (même viewBox que Board.tsx, comme le conseil de Mochi) : le halo de guidage de la
 * première étape interactive, et l'anneau de jade qui s'ouvre autour d'une bonne réponse. Muet, sans toucher.
 */
function Halos({ guide, juste, reduit, size, fenetre }: { guide: number[]; juste: { p: number; n: number } | null; reduit: boolean; size: number; fenetre: FenetrePlateau | null }) {
  if (!guide.length && (!juste || reduit)) return null;
  const vb = vueDe(size, fenetre);
  const cx = (p: number) => M + (p % size) * C, cy = (p: number) => M + Math.floor(p / size) * C;
  return (
    <svg className="halos" viewBox={`${vb.x} ${vb.y} ${vb.span} ${vb.span}`} aria-hidden="true" focusable="false" data-guide={guide.length ? guide.map(p => toLabel(p, size)).join(' ') : undefined}>
      {guide.map(p => <circle key={p} className="halo-guide" cx={cx(p)} cy={cy(p)} r={C * 0.7} />)}
      {juste && !reduit && <circle key={juste.n} className="halo-juste" cx={cx(juste.p)} cy={cy(juste.p)} r={C * 0.62} />}
    </svg>
  );
}

/** Territoire d'une démonstration : les carrés se colorent case par case (`ownerDelai`), ou d'emblée en mouvements réduits. */
function territoire(terr: DemoImage['terr'], reduit: boolean, size: number): Pick<BoardMarks, 'owner' | 'ownerDelai'> {
  if (!terr) return {};
  const owner = new Int8Array(size * size);
  for (const p of terr.points) owner[p] = terr.couleur;
  return { owner, ownerDelai: reduit ? undefined : new Map(terr.points.map((p, i) => [p, i * CASE_MS])) };
}

/** Compteur qui suit les cases coloriées : 1, 2, 3… jusqu'à `n`, au rythme des carrés. */
function Compteur({ n, reduit, cle }: { n: number; reduit: boolean; cle: string }) {
  const [k, setK] = useState(reduit ? n : 0);
  useEffect(() => {
    if (reduit) { setK(n); return; }
    setK(0);
    const m = window.setInterval(() => setK(v => { if (v + 1 >= n) window.clearInterval(m); return Math.min(n, v + 1); }), CASE_MS);
    return () => window.clearInterval(m);
  }, [n, reduit, cle]);
  return <p className="demo-compteur" aria-live="off" data-compteur={k}><b>{k}</b> {t('lecon.point', { n: k })}</p>;
}

/**
 * Instant où la pierre de la leçon touche le goban (ms), calé sur l'animation CSS `pose` (délai 320 ms + 140 ms).
 * Le claquement part à ce moment-là ; avec les mouvements réduits, tout est déjà posé et il part tout de suite.
 */
export const POSE_MS = 460;

/**
 * Fin de leçon : le sceau de la leçon s'imprime, la pierre se pose sur la rangée du chemin (avec son claquement),
 * l'XP gagnée se lit sur place, puis une seule action en relief ; le lien de la leçon suivante la nomme.
 * Célébration modeste ; carillon et confettis seulement pour la dernière leçon.
 */
function FinLecon({ lesson, progress, celebrer, serie, onNext, onExit, retour, pratique, jouer }: {
  lesson: Lesson; progress: Progression; celebrer: boolean; serie: ReturnType<typeof avancementDuJour>; onNext?: () => void; onExit: () => void; retour?: string;
  pratique?: PlayerProps['pratique']; jouer?: PlayerProps['jouer'];
}) {
  // #228 : tout se compte dans le chapitre de la leçon. Un chapitre en cours d'écriture ne se ferme pas encore.
  const chap = chapitreDe(lesson.id), lecons = chap.lecons;
  const liste = etapes(lecons, progress);
  const derniere = chap.complet && finDeLecon(lecons, lesson.id).derniere;
  // Fin de chapitre (#200) : dernière leçon terminée, ou toutes les leçons du chapitre faites.
  const chapitre = chap.complet && finDeChapitre(lecons, progress, lesson.id);
  // Hors fin de chapitre, « Leçon terminée » (la dernière leçon d'un chapitre en cours d'écriture aussi).
  const titre = chapitre ? finDeLecon(lecons, lecons[lecons.length - 1].id).titre : finDeLecon([], lesson.id).titre;
  const { principale, liens } = actionsFin({ chapitre, pratique: !!pratique, suivante: !!onNext, jouer: !!jouer });
  // Le niveau franchi pendant la leçon a son écran à lui (#236), entre la fin de leçon et l'action choisie.
  const [niveau, setNiveau] = useState<{ n: number; libelle: string; agir: () => void } | null>(null);
  const puis = (libelle: string, agir: () => void) => () => {
    const n = niveauEnAttente(lireFile());
    if (n === null) { agir(); return; }
    retirerFete('niveau');
    setNiveau({ n, libelle, agir });
  };
  // La leçon suivante du chapitre, nommée sur son lien (L14).
  const suivante = LESSONS[LESSONS.indexOf(lesson) + 1];
  const bouton = (a: ActionFin, classe: 'cta' | 'lien') => {
    const props = { className: classe, 'data-action': a };
    if (a === 'jouer' && jouer) { const l = t('lecon.jouerContre', { nom: jouer.nom }); return <button key={a} {...props} onClick={puis(l, jouer.lancer)}>{l}</button>; }
    if (a === 'pratique' && pratique) {
      const l = fr(t('lecon.pratique'));
      return <button key={a} {...props} onClick={puis(l, pratique.ouvrir)} aria-label={fr(t('lecon.pratiqueAria', { themes: pratique.themes.join(', ') }))}>{l}</button>;
    }
    // Recette du 02/10 au soir (L14) : le lien dit lui-même où il mène ; plus de « Prochain pas » qui le répétait.
    if (a === 'suivante' && onNext) {
      const l = suivante ? t('lecon.suivanteTitre', { titre: titreCourt(suivante.title) }) : t('lecon.suivante');
      return <button key={a} {...props} onClick={puis(l, onNext)}>{fr(l)}</button>;
    }
    const l = retour ?? t('lecon.retourChemin');
    return <button key={a} {...props} onClick={puis(l, onExit)}>{l}</button>;
  };
  const [reduit] = useState(prefersReducedMotion);
  const fete = derniere && celebrer;
  const sceau = useRef<HTMLDivElement>(null);
  const titreRef = useRef<HTMLHeadingElement>(null);
  const [gerbe, setGerbe] = useState<null | { x: number; y: number }>(null);
  useEffect(() => {
    titreRef.current?.focus({ preventScroll: true });
    // Minuteries annulées si on quitte l'écran avant la fin : rien ne claque après coup.
    const minuteries: number[] = [];
    const apres = (ms: number, f: () => void) => { minuteries.push(window.setTimeout(f, reduit ? 0 : ms)); };
    const i = LESSONS.findIndex(l => l.id === lesson.id);
    apres(POSE_MS, () => { playStone(Math.max(0, i) + 1, 9); hapticStone(); });
    if (fete) {
      apres(POSE_MS + 120, () => { playVictory(); hapticVictory(); });
      if (!reduit) apres(POSE_MS, () => {
        const r = sceau.current?.getBoundingClientRect();
        setGerbe(r ? { x: r.left + r.width / 2, y: r.top + r.height / 2 } : { x: window.innerWidth / 2, y: window.innerHeight * 0.3 });
      });
    }
    return () => minuteries.forEach(m => window.clearTimeout(m));
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  if (niveau) return <NiveauAtteint niveau={niveau.n} celebrer={celebrer} action={niveau.libelle} onAction={niveau.agir} />;

  return (
    <div className={`lecteur fin-lecon${derniere ? ' fin-chapitre' : ''}`}>
      <div className="fin-sceau" ref={sceau}><SceauLecon id={lesson.id} taille={96} /></div>
      <ol className="fin-gue" aria-hidden="true">
        {liste.map(e => (
          <li key={e.lecon.id} className={`${e.etat === 'faite' ? 'faite' : ''}${e.lecon.id === lesson.id ? ' juste-posee' : ''}${e.etat === 'encours' ? ' prochaine' : ''}`}><i /></li>
        ))}
      </ol>
      <h2 className="fin-titre" ref={titreRef} tabIndex={-1}>{titre}</h2>
      <p className="fin-acquis">{fr(acquis(lesson.id))}{chapitre && chap.fin && <> {fr(chap.fin)}</>}</p>
      <div className="fin-gain"><XpEnLigne anime={celebrer} /></div>
      {serie && <SerieDuJour jours={serie.jours} jalon={serie.jalon} celebrer={celebrer && !fete} />}
      <div className="fin-actions">
        {bouton(principale, 'cta')}
        {liens.map(a => bouton(a, 'lien'))}
      </div>
      {/* #521 : invitation discrète à partager l'app, sous les actions (règle : src/app/partageApp.ts). */}
      <InviterApp depuis="lecon" />
      {gerbe && <Confettis origine={gerbe} onFin={() => setGerbe(null)} />}
    </div>
  );
}
