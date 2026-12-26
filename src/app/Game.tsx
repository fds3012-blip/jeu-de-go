import { lazy, Suspense, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { Board } from '../ui/Board';
import { Avatar, Bandeau, BarreActions, BarreAvantage, ChoixMochi, Coach, CompteurIndices, Icone, Interrupteur, ListeCoups } from '../ui/Partie';
import { groupAt, handicapPoints, newPosition, play, type Position } from '../go/rules';
import { playAtari, playCapture, playDefeat, playIllegal, playStone, playSuccess, playVictory } from '../ui/sound';
import { hapticAtari, hapticDefeat, hapticIllegal, hapticStone, hapticSuccess, hapticVictory } from '../ui/haptics';
import { handicapDe, score, type Rules } from '../go/score';
import { toLabel } from '../go/coords';
import { analyseConseil, bestMove, bestMoveExplique, estimateTerritoire, forceInitiale, niveauGuide, PERIODE_GUIDEE, proposeComptage, reglerForce, moteurDeLaPartie, type Opponent } from '../engine';
import { EVENTS, secondsSinceOpen, track, trackOnce } from '../data/analytics';
import { compterEtape } from '../data/compteurs';
import { gagnerXp, sourceXpPartie, type SourceXp } from './xp';
import { useSupabase } from '../data/client';
import { fr } from '../ui/typo';
import { nombre as virgule, t as tr } from '../content/i18n/secondaires';
import { readLocal, useProfil } from './hooks';
import { SERIE_KEY, numeroDuJour, type Serie } from './goDuJour';
import { avancementDuJour } from './jalonsSerie';
import { PARTIES_KEY, type Parties } from './home';
import { palier } from '../engine/indulgence';
import { OPPONENTS, prechargerApresPartie, prechargerPourAdversaire, preloadKataGo } from '../engine';
import { DELAI_PRECHARGEMENT_MS } from '../engine/katago/prechargement';
import { usePreparationIA } from './progressionKataGo';
import { usePreferences, useStored } from './settings';
import { carteTerritoire, conseilPasser, passerEnEvidence, coupsJoues, descriptionIndices, descriptionQuiMene, DUREE_QUI_MENE, indicesRestants, INDICES_PAR_PARTIE, libelleAvantage, libelleCoup, messageAtari, messageIndice, metEnAtari, nouveauxAtari, partNoir, phraseQuiMene, QUI_MENE_PAR_PARTIE, quiMeneDisponible, quiMeneRestants } from './partie';
import { messageComptage, modeComptage } from './partie';
import { avanceBarre, avertirAvantPasse, frontieresAuPasse, frontieresVisibles, passerDiscret, toutEntoure, type AlerteFrontieres } from './partie';
import '../ui/comptage.css';
import '../ui/paysage.css';
import { BoutonAide } from '../ui/BoutonAide';
import { choisirReplique, DUREE_REPLIQUE, type Situation } from './repliques';
import { FinPartie } from '../ui/FinPartie';
import type { Ouvre } from '../ui/AdversaireOuvert';
import { SerieDuJour } from '../ui/SerieDuJour';
import { ProposerInstallation } from '../ui/ProposerInstallation';
import { InviterApp } from '../ui/PartagerApp';
import { doitProposer, etatInstallation, noterVictoire, plateformeCourante } from './installation';
import { ProposerRappel } from '../ui/ProposerRappel';
import { RecitScore } from '../ui/RecitScore';
import { mouvementsReduits } from '../ui/defilement';
import { conseil as conseilMochi, phraseConseil, type ModeleConseil } from '../engine/conseil';
import { conseilsRestants, proprietesDemande, proprietesNote } from './conseilMochi';
import { BulleConseil, CalqueConseil } from '../ui/ConseilMochi';
import { score as scoreAffiche } from '../ui/score';
import { recitScore } from './score';
import { Portrait, PortraitMochi, type Humeur } from '../ui/Portrait';

/** Durée d'une réaction du portrait de l'adversaire (content, surpris), en millisecondes. */
const DUREE_HUMEUR = 1500;
/** #466 : coups de la partie (les deux camps) pendant lesquels Mochi dit « Touche encore » sur la pierre fantôme. */
const COUPS_AIDE_FANTOME = 6;
import { battuAccorde } from '../ui/sceaux';
import { BILAN_KEY, type StatsPartie } from './bilan';
import { Revue } from './Revue';
import { positionsDepuisSgf, resultatSgf, REVUE_KEY, sgfDepuisHistorique, type PartieGardee } from './revue';
import { delaiReponse, messageContinue } from './rythme';
import { comptageDeSecours, coupDeSecours } from './secoursOrdi';
// Coach Mochi (#470) : moments clés vérifiés par src/go/coach.ts, 3 bulles au plus par partie.
import { calqueCoach, choisirMoment, etatCoachInitial, noterMoment, phraseCoach, proprietesBulle, type MomentCoach } from './coach';
import type { ReglageCoach } from './settings';
// Prises graduées et bons coups fêtés (#737) : faits prouvés par src/go/bonCoup.ts.
import { bonCoupAFeter, motBonCoup, phraseBonCoup, type BonCoup } from './bonCoup';
import { FeteCoup } from '../ui/FeteCoup';
import { hapticPrise, palierPrise } from '../ui/palierPrise';
import { BulleCoach } from '../ui/BulleCoach';

// #760 : la carte « Ton plus beau coup » arrive avec l'écran de fin ; hors ligne sans son module, la fin s'affiche sans elle.
const BeauCoup = lazy(() => import('../ui/BeauCoup').then(m => ({ default: m.BeauCoup }), () => ({ default: () => null })));

// Textes de l'écran passés par `tr` (#167) : français d'origine dans src/content/i18n/fr.ts.
const REFUS = { occupe: null, ko: 'partie.refus.ko', suicide: 'partie.refus.suicide', 'hors-plateau': null } as const;
const camp = (c: number) => tr(c === 1 ? 'camp.noir' : 'camp.blanc');
/** Vrai une fois que Mochi a expliqué le mot « atari » (on ne l'explique qu'une fois). */
const ATARI_KEY = 'go.atari-explique.v1';
/** Vrai une fois que le récit du score a expliqué le mot « komi » (#78). */
const KOMI_KEY = 'go.komi-explique.v1';

// Sans `opponent` : partie à deux sur le même appareil. Avec : le joueur a Noir, l'ordi joue Blanc.
// `onResult` est appelé une fois à la fin de chaque partie (abandon ou score validé) avec le vainqueur (0 : égalité)
// et ce qu'on sait de la partie (captures, atari subis…), pour le bilan et la leçon de Mochi.
// `fin` complète l'écran de fin (src/ui/FinPartie.tsx) : bilan, leçon de Mochi et action principale choisis par l'écran parent.
interface Props {
  size: number; komi: number; confirmTouch: boolean; onExit: () => void; opponent?: Opponent; intro?: ReactNode;
  /** « Analyser une autre partie » (#286) : ouvre l'import SGF du Profil, depuis la revue. */
  onImporter?: () => void;
  /** #640 : nom du « ‹ » quand la partie est posée hors de Jouer (« Retour ») ; sinon « Retour à l'accueil ». */
  retour?: string;
  onResult?: (winner: 0 | 1 | 2, stats: StatsPartie) => void;
  /**
   * #559 : une nouvelle partie commence sur le même écran (« Rejouer » de l'écran de fin, « Rejouer d'ici » de la revue).
   * L'écran parent redevient un exercice : aucune fête (XP, niveau) ne se pose sur le plateau avant la fin de celle-ci.
   */
  onRestart?: () => void;
  fin?: { bilan: ReactNode; mochi: ReactNode; action: ReactNode; onAccueil: () => void; ouvre?: Ouvre };
  /** Réglage « Célébrations » : carillon, vibration et confettis après une victoire ; prises graduées et bons coups (#737). */
  celebrer?: boolean;
  /** Komi vu par l'ordi pour choisir ses coups ; par défaut `komi`. Sert au paramètre de test `?komi=` (voir bilan.ts). */
  aiKomi?: number;
  /** Portrait de l'adversaire (44 px), par exemple son sceau. Par défaut : une pierre blanche. */
  portrait?: ReactNode;
  /** Aide de Mochi en partie (contre l'ordi) : alerte d'atari et liberté montrée. Voir aideActive (partie.ts). */
  aide?: boolean;
  /** Barre d'avantage contre l'ordi ; cachée pendant la toute première partie (#160, voir equilibrage.ts). */
  avantage?: boolean;
  /** L'ordi passe quand tu passes, frontières fermées (#185, 3 premières parties, voir equilibrage.ts). */ accommodant?: boolean;
  /** Tes victoires contre cet adversaire (#744, #758 : Pomme et Caillou s'ajustent aux premières, voir `palier`). */ victoires?: number;
  /**
   * Partie guidée (#79) : l'ordi est Mochi, dont la force part du cran `depart` et se règle tous les 10 coups
   * (src/engine/guidee.ts). `onCran` reçoit chaque nouveau cran, pour que la partie suivante reparte de là.
   */
  guidee?: { depart: number; onCran?: (cran: number) => void };
  /** Réglages du menu « Plus » de la barre d'actions (partie-ecran-v3) : confirmation au doigt et sons, sans quitter la partie. */
  reglages?: { son: boolean; modifier: (patch: { confirmTouch?: boolean; sound?: boolean; coach?: ReglageCoach }) => void };
  /**
   * Coach Mochi (#470) : actif dans cette partie (voir coachActif, settings.ts). Absent : pas de coach (partie à deux,
   * partie guidée), ni d'interrupteur dans le menu « Plus ».
   */
  coach?: boolean;
  /** Comptage sûr (#486, 3 premières parties terminées) : contre l'ordi, Mochi marque seul les pierres mortes sûres. */
  comptageSur?: boolean;
  /**
   * #528 : réglages avancés de la partie. `regles` : règle de comptage (japonaise par défaut) ; `handicap` : 2 à 9 pierres
   * noires posées aux points habituels (`handicapPoints`), Blanc commence. Absents : la partie d'avant #528.
   */
  regles?: Rules;
  handicap?: number;
  /** #528 : partie interrompue à reprendre (SGF gardé par `garder`) ; ignorée si elle ne se relit pas. */
  reprise?: string;
  /** #528 : appelée à chaque coup avec la partie en cours (au moins un coup du joueur), puis `null` quand elle finit ou qu'on la quitte. */
  garder?: (partie: { sgf: string; coups: number } | null) => void;
}

export function Game({ size, komi, confirmTouch, onExit, opponent: ai, intro, onResult, onRestart, fin, aiKomi = komi, portrait, celebrer = true, aide = true, avantage = true, accommodant = false, victoires, guidee, onImporter, retour, reglages, coach, comptageSur = false, regles = 'japanese', handicap = 0, reprise: partieReprise, garder }: Props) {
  // #365 : coordonnées et marque du dernier coup, selon les Réglages.
  const prefs = usePreferences();
  // #528 : position de départ, pierres de handicap comprises (Blanc commence alors).
  const depart = () => newPosition(size, handicap >= 2 ? handicapPoints(size, handicap) : []);
  // #528 : partie interrompue reprise là où elle s'était arrêtée (même plateau, au moins un coup), sinon une partie neuve.
  const [repriseLue] = useState<Position[] | null>(() => {
    if (!partieReprise) return null;
    try { const { positions } = positionsDepuisSgf(partieReprise); return positions[0].size === size && positions.length > 1 ? positions : null; } catch { return null; }
  });
  const [history, setHistory] = useState<Position[]>(() => repriseLue ?? [depart()]);
  const [phase, setPhase] = useState<'play' | 'score' | 'end'>('play');
  const [dead, setDead] = useState<Set<number>>(new Set());
  // #486 : fixé au début de la partie (le compteur de parties finies change à la fin de celle-ci).
  const [sur] = useState(() => !!ai && comptageSur);
  // #751 : Mochi a fini la partie dans sa tête pour trancher un groupe incertain : il le dit.
  const [finiParMochi, setFiniParMochi] = useState(false);
  // #602 : « prisonniers » s'écrit sous les couvercles pendant la toute première partie seulement (aucune partie finie).
  const [premierePartie] = useState(() => readLocal<Parties>(PARTIES_KEY, { n: 0 }).n === 0);
  // #U7 : le rang (« 20 kyu ») ne dit rien avant une première victoire ; il vient quand l'échelle devient un enjeu.
  const [rangMontre] = useState(() => Object.values(readLocal<Record<string, { v?: number }>>(BILAN_KEY, {})).some(b => (b?.v ?? 0) > 0));
  const [fantome, setFantome] = useState(-1);
  const [msg, setMsg] = useState(() => repriseLue ? tr('partie.reprise.encours') : messageDebut());
  /** Phrase du début de partie : avec un handicap, Blanc commence, et on le dit (#528). */
  function messageDebut(): string {
    if (handicap >= 2) return ai ? tr('partie.debut.handicap', { nom: ai.nom, n: handicap }) : tr('partie.debut.deuxHandicap', { n: handicap });
    return ai ? tr('partie.debut.ordi', { nom: ai.nom }) : tr('partie.debut.deux');
  }
  // « Abandonner » armé (#audit-wig, point 3) : valable pour l'état courant de l'historique seulement, sans minuterie.
  // Un coup joué le désarme ; l'état est annoncé par une zone polie permanente (voir plus bas).
  const [resignArmAt, setResignArmAt] = useState<number | null>(null);
  const [resigned, setResigned] = useState<0 | 1 | 2>(0);
  const [thinking, setThinking] = useState(false);
  // #584 : « L'IA n'a pas pu se charger » déjà dit dans cette partie.
  const sansIADit = useRef(false);
  const [finding, setFinding] = useState(false);
  const [shake, setShake] = useState<{ p: number; n: number } | null>(null); // coup interdit : la pierre fantôme tremble
  const [replique, setReplique] = useState<{ texte: string; n: number } | null>(null);
  // Humeur du portrait de l'adversaire dans l'en-tête (issue #102) : elle réagit aux prises, puis revient à neutre.
  const [humeur, setHumeur] = useState<{ h: Humeur; n: number }>({ h: 'neutre', n: 0 });
  // Estimation d'avantage, rattachée à la position estimée (une estimation d'une autre position est ignorée).
  const [estimation, setEstimation] = useState<{ pos: Position; lead: number } | null>(null);
  const [estimationKo, setEstimationKo] = useState(false);
  // Partie guidée (#79) : force de Mochi, réglée tous les 10 coups selon l'écart estimé ; dernier coup réglé.
  const force = useRef(forceInitiale(guidee?.depart));
  const regleA = useRef(0);
  // Libertés à montrer (atari) et zone d'indice : valables pour un seul état de l'historique.
  const [atari, setAtari] = useState<{ len: number; libs: number[] } | null>(null);
  const [indice, setIndice] = useState<{ len: number; p: number } | null>(null);
  // Conseil de Mochi (#80) : une phrase et la zone montrée par un calque, pour un seul état de l'historique ;
  // `note` : réponse « utile / pas utile » (une seule par conseil). Conseils donnés dans la partie (limite gratuite préparée).
  const [conseilVu, setConseilVu] = useState<{ len: number; zone: number[]; point: number | null; modele: ModeleConseil; phrase: string; note: 'utile' | 'pas-utile' | null } | null>(null);
  const [conseilCalcul, setConseilCalcul] = useState(false);
  const [conseilsUtilises, setConseilsUtilises] = useState(0);
  // Coach Mochi (#470) : ce qu'il a déjà dit dans la partie, et la bulle valable pour un seul état de l'historique.
  const coachEtat = useRef(etatCoachInitial());
  const [coachVu, setCoachVu] = useState<{ len: number; moment: MomentCoach; phrase: string } | null>(null);
  const coachRef = useRef(coach);
  coachRef.current = coach;
  const [cherche, setCherche] = useState(false);
  // Indices donnés dans cette partie : limités à 3 contre l'ordi (#35), illimités à deux.
  const [indicesUtilises, setIndicesUtilises] = useState(0);
  // Conseil de Mochi (#80) : calculé sur l'appareil par src/engine/conseil.ts, avec l'analyse de KataGo s'il est prêt
  // (propriété, meilleurs coups, zone qui basculerait), sinon avec les règles seules. Aucun modèle de langage.
  function conseiller() {
    if (!myTurn || conseilCalcul) return;
    if (conseilsRestants(conseilsUtilises) <= 0) { setConseilVu(null); setMsg(tr('conseil.limite')); return; }
    const len = history.length, p = pos, t0 = performance.now();
    setConseilCalcul(true);
    setMsg(tr('conseil.cherche'));
    const finir = (a: Awaited<ReturnType<typeof analyseConseil>>) => {
      setConseilCalcul(false);
      if (posAffichee.current !== p) return;
      const c = conseilMochi(p, a ?? {});
      track(EVENTS.conseilDemande, proprietesDemande(c?.modele ?? null, { taille: size, adversaire: ai?.id ?? 'deux', coup: len, katago: !!a, ms: performance.now() - t0 }));
      setConseilsUtilises(u => u + 1);
      if (!c) { setConseilVu(null); setMsg(tr('conseil.aucun')); return; }
      const phrase = phraseConseil(c, size);
      setConseilVu({ len, zone: c.zone, point: c.point, modele: c.modele, phrase, note: null });
      setMsg(phrase);
    };
    analyseConseil(p, komiMoteur).then(finir, () => finir(null));
  }
  function noterConseil(utile: boolean) {
    if (!conseilVu || conseilVu.note) return;
    track(EVENTS.conseilNote, proprietesNote(conseilVu.modele, utile, { taille: size, adversaire: ai?.id ?? 'deux' }));
    setConseilVu({ ...conseilVu, note: utile ? 'utile' : 'pas-utile' });
  }
  // « Qui mène ? » (#94) : carte des territoires et phrase, valables pour un seul état de l'historique, 3 s au plus.
  const [quiMene, setQuiMene] = useState<{ len: number; owner: Int8Array; phrase: string; n: number } | null>(null);
  const [quiMeneCalcul, setQuiMeneCalcul] = useState(false);
  const [quiMeneUtilises, setQuiMeneUtilises] = useState(0);
  const [atariExplique, setAtariExplique] = useStored<boolean>(ATARI_KEY, false);
  const [komiExplique, setKomiExplique] = useStored<boolean>(KOMI_KEY, false);
  // Récit du score (#78) : raconté une fois après « Valider le score », avant l'écran de fin.
  const [recitFini, setRecitFini] = useState(true);
  // Comptage automatique contre l'ordi (#117) : score validé sans passer par la phase manuelle, résultat différé
  // jusqu'à la fin du récit pour que « Corriger les pierres mortes » reste possible.
  const [autoCompte, setAutoCompte] = useState<'non' | 'calcule' | 'oui'>('non');
  const resultatDiffere = useRef<(() => void) | null>(null);
  // Vrai si la partie a été reprise avec « Rejouer d'ici » (revue) : elle ne rapporte pas d'XP (#233, P5).
  const reprise = useRef(false);
  const supabase = useSupabase(); // chargé à la demande (#401)
  const profil = useProfil(ai ? supabase ?? null : null);
  const token = useRef(0); // invalide les réponses de l'ordi devenues caduques (annulation, sortie)
  const scoreToken = useRef(0); // idem pour les pierres mortes proposées
  // Ce que le dernier coup du joueur demande à la réponse de l'ordi (#187) : une pause pour fêter sa capture,
  // une réponse plus rapide quand l'ordi doit sauver un groupe en atari.
  const aRepondre = useRef<{ capture: boolean; forcee: boolean }>({ capture: false, forcee: false });
  // Coup du joueur fêté (#187, #737) : longueur d'historique et pierres prises, pour le « +N » et la phrase de Mochi ;
  // `pris` et `bon` pour la fête posée sur le goban.
  const [fete, setFete] = useState<{ len: number; n: number; coup: number; pris: number[]; bon: BonCoup | null } | null>(null);
  const dernierBon = useRef<number | null>(null); // longueur d'historique au dernier bon coup fêté (#737)
  const atarisSubis = useRef(0); // tes groupes mis en atari par l'ordi (leçon de Mochi en fin de partie)
  // Revue de la partie terminée (issue #34) : ouverte ou non (le nombre est gardé pour compatibilité), et SGF de la partie.
  const [relecture, setRelecture] = useState<number | null>(null);
  const [sgf, setSgf] = useState<string | null>(null);
  const pos = history[history.length - 1];
  // #528 : handicap de la partie (lu sur sa position de départ, reprise comprise) et komi vu par les moteurs : en règle
  // chinoise, la compensation du handicap s'y ajoute (KataGo compte de la même façon, voir compensationHandicap).
  const hcp = handicapDe(history[0]);
  const { komi: komiMoteur, rules: reglesIa } = moteurDeLaPartie(komi, regles, hcp);
  const aiKomiMoteur = moteurDeLaPartie(aiKomi, regles, hcp).komi;
  // Longueur d'historique avant le premier coup du joueur : 2 quand l'ordi joue Blanc et commence (handicap).
  const debutJoueur = ai && history[0].toPlay === 2 ? 2 : 1;
  // Position affichée, lue par les réponses asynchrones (conseil de Mochi) : une réponse d'une autre position est ignorée.
  const posAffichee = useRef(pos);
  posAffichee.current = pos;
  const [conseilPasserA, setConseilPasserA] = useState<number | null>(null); // #120 : longueur d'historique au conseil « passer »
  const [frontieres, setFrontieres] = useState<AlerteFrontieres | null>(null); // #159 : frontières ouvertes montrées au passe
  const [avertiPasse, setAvertiPasse] = useState<number | null>(null); // #235 : longueur d'historique quand Mochi a prévenu avant un passe
  // #268 : le bouton retour a demandé « Tu quittes la partie ? » (partie en cours, au moins un coup joué).
  const [demandeQuitter, setDemandeQuitter] = useState(false);
  const retourRef = useRef<HTMLButtonElement>(null);
  const sc = useMemo(() => score(pos, komi, regles, dead, hcp), [pos, komi, dead, regles, hcp]);
  const aiTurn = !!ai && phase === 'play' && pos.toPlay === 2;
  const myTurn = !ai || (pos.toPlay === 1 && !thinking);
  const coups = useMemo(() => coupsJoues(history).map((m, i) => libelleCoup(i + 1, m, size)), [history, size]);

  function repliquer(s: Situation) {
    if (!ai) return;
    setReplique(r => ({ texte: choisirReplique(ai.id, s, r?.texte), n: (r?.n ?? 0) + 1 }));
  }
  // #519 : écran de partie ouvert sur un appareil neuf (compteur anonyme, une fois) : entre « premier écran » et « pierre ».
  useEffect(() => { compterEtape('partie_ouverte'); }, []);
  // La réplique s'efface au bout de 3 s.
  useEffect(() => {
    if (humeur.h === 'neutre') return;
    const t = window.setTimeout(() => setHumeur(x => (x.n === humeur.n ? { h: 'neutre', n: x.n } : x)), DUREE_HUMEUR);
    return () => window.clearTimeout(t);
  }, [humeur]);
  const reagir = (h: Humeur) => setHumeur(x => ({ h, n: x.n + 1 }));
  useEffect(() => {
    if (!replique) return;
    const t = window.setTimeout(() => setReplique(r => (r?.n === replique.n ? null : r)), DUREE_REPLIQUE);
    return () => window.clearTimeout(t);
  }, [replique]);

  /** Message d'atari quand le coup qui vient d'être joué met en atari un groupe de `c`. */
  function alerteAtari(avant: Position, apres: Position, c: 1 | 2, len: number): string | null {
    const g = nouveauxAtari(avant.board, apres.board, size, c);
    if (!g.length) return null;
    // Contre l'ordi, l'alerte est l'aide de Mochi (#35) : active contre Pomme et Caillou, réglable dans le Profil.
    if (ai && !aide) return null;
    setAtari({ len, libs: g.map(a => a.liberte) });
    if (ai) {
      const premiere = !atariExplique;
      if (premiere) setAtariExplique(true);
      return messageAtari(premiere);
    }
    return tr(c === 1 ? 'partie.atari.noir' : 'partie.atari.blanc');
  }

  // Tour de l'ordi : on demande un coup au moteur (dans un Web Worker), puis on le joue.
  useEffect(() => {
    if (!ai || !aiTurn) return;
    const jeton = token; // même objet ref ; alias pour la fonction de nettoyage
    const t = ++jeton.current, t0 = Date.now();
    setThinking(true);
    // Pomme « respire » (#187) : délai variable, plus long après ta capture ; court dans les tests de bout en bout.
    const cible = delaiReponse({ hasard: Math.random(), ...aRepondre.current, e2e: !!import.meta.env.VITE_E2E });
    // Passes du joueur (Noir) depuis le début : en partie accommodante, l'ordi passe dès la deuxième (#235).
    const passesJoueur = history.filter((h, i) => i > 0 && h.lastMove === -1 && h.toPlay === 2).length;
    // #474 : moteur en échec (exception, Worker tombé) : coup de secours, la partie ne reste jamais bloquée.
    bestMoveExplique(pos, guidee ? niveauGuide(force.current.cran) : ai.id, { komi: aiKomiMoteur, accommodant, passesJoueur, ...(guidee ? {} : palier(ai.id, victoires)), ...(reglesIa ? { rules: reglesIa } : {}) })
      .catch((e: unknown) => coupDeSecours(pos, e)).then(async ({ move: m, raison, ...coup }) => {
      const wait = cible - (Date.now() - t0);
      if (wait > 0) await new Promise(r => setTimeout(r, wait));
      if (t !== token.current) return;
      setThinking(false);
      const r = play(pos, m);
      if (typeof r === 'string') return;
      setHistory(h => [...h, r]);
      if (m === -1) {
        repliquer('passe');
        if (pos.lastMove === -1) enterScore(r, tr('partie.ordiPasseAussi', { nom: ai.nom }));
        else { const c = conseilPasser(ai.nom, aide); if (c) setConseilPasserA(history.length + 1); setMsg(c ?? tr('partie.ordiPasse', { nom: ai.nom })); }
      } else {
        const cap = r.captures[2] - pos.captures[2];
        playStone(m, size, true);
        if (cap) { playCapture(cap); repliquer('capture'); reagir('content'); }
        if (metEnAtari(r, m)) { playAtari(); hapticAtari(); }
        const alerte = cap ? null : alerteAtari(pos, r, 1, history.length + 1);
        if (alerte) atarisSubis.current++;
        // #584 : KataGo n'a pas pu démarrer : ce coup vient du moteur simple, et on le dit (une fois par partie).
        if ('sansIA' in coup && coup.sansIA && !sansIADit.current) {
          sansIADit.current = true;
          setMsg(tr('partie.sansIA', { nom: ai.nom, point: toLabel(m, size) }));
          return;
        }
        // Pomme joue après ta passe (#185) : Mochi dit pourquoi, en une phrase (#187).
        const continue_ = pos.lastMove === -1 && raison ? messageContinue(ai.nom, raison) : null;
        const ouvertesVues = frontieresVisibles(frontieres, history.length + 1, r.board, size, true);
        const rappel = ` ${tr(ouvertesVues ? 'partie.frontieres' : 'partie.aToi')}`;
        // Coach (#470) : seulement quand Mochi n'a rien d'autre à dire (pas de prise, d'alerte, de passe ni de frontières).
        const parleCoach = coachRef.current && !cap && !alerte && !continue_ && !ouvertesVues;
        const moment = parleCoach && history.length >= 2
          ? choisirMoment({ avantToi: history[history.length - 2], apresToi: pos, apresIa: r, moi: 1, len: history.length + 1, debut: accommodant }, coachEtat.current) : null;
        if (moment) {
          coachEtat.current = noterMoment(coachEtat.current, moment, history.length + 1);
          const phrase = phraseCoach(moment, size);
          setCoachVu({ len: history.length + 1, moment, phrase });
          setMsg(phrase);
          track(EVENTS.coachBulle, proprietesBulle(moment, { numero: moment.type === 'prise-possible' ? coachEtat.current.prises : coachEtat.current.bulles, coup: history.length, taille: size, adversaire: ai.id }));
          return;
        }
        setMsg(cap ? tr('partie.ordiCapture', { nom: ai.nom, n: cap, point: toLabel(m, size) }) : alerte ?? continue_ ?? `${tr('partie.ordiJoue', { nom: ai.nom, point: toLabel(m, size) })}${rappel}`);
      }
    });
    return () => { jeton.current++; setThinking(false); };
  }, [ai, aiTurn, pos, aiKomi, size]); // eslint-disable-line react-hooks/exhaustive-deps

  // Barre d'avantage (contre l'ordi) : estimation dans un Worker après chaque coup, sans bloquer l'interface.
  useEffect(() => {
    if (!ai || phase !== 'play') return;
    let alive = true;
    estimateTerritoire(pos, komiMoteur, { kataGo: pos.toPlay === 1, rules: regles }).then(e => {
      if (!alive) return;
      // Tout est entouré : « Passer » s'allume et Mochi le dit, à la place de « À toi. » seulement (une prise ou un atari passe avant).
      if (e && aide && pos.toPlay === 1 && pos.lastMove !== null && pos.lastMove >= 0 && toutEntoure(pos, e.own)) {
        const joue = tr('partie.ordiJoue', { nom: ai.nom, point: toLabel(pos.lastMove, size) });
        setConseilPasserA(history.length);
        setMsg(m => (m === `${joue} ${tr('partie.aToi')}` ? `${joue} ${tr('partie.passer.fini')}` : m));
      }
      if (e) setEstimation({ pos, lead: e.lead });
      else setEstimationKo(true);
      // Partie guidée : tous les 10 coups, l'écart estimé règle la force de Mochi (Blanc : son avance est -lead).
      // Première estimation reçue 10 coups après le réglage précédent : une estimation annulée ne saute pas un réglage.
      const coups = history.length - 1;
      if (guidee && e && coups - regleA.current >= PERIODE_GUIDEE) {
        regleA.current = coups;
        const r = reglerForce(-e.lead, force.current);
        force.current = r.force;
        guidee.onCran?.(r.force.cran);
        if (r.annonce) { const phrase = tr(r.annonce === 'plus-doux' ? 'guidee.plusDoux' : 'guidee.plusFort'); setMsg(m => `${m} ${phrase}`); }
      }
    }, () => { if (alive) setEstimationKo(true); });
    return () => { alive = false; };
  }, [ai, pos, komi, phase]); // eslint-disable-line react-hooks/exhaustive-deps

  // Deux passes : le moteur marque les pierres mortes (grisées). Contre l'ordi, si rien n'est incertain, on va droit
  // au récit du score (#117) ; sinon, et toujours à deux, le joueur corrige d'une touche avant « Valider le score ».
  function enterScore(p: Position, fin: string) {
    const t = ++scoreToken.current;
    setPhase('score'); setDead(new Set()); setFinding(true); setMsg(tr('partie.chercheMortes', { fin }));
    // #474 : comptage en échec : rien de proposé, le joueur marque les pierres mortes (jamais « Je cherche… » sans fin).
    proposeComptage(p, komiMoteur, { sur }).catch((e: unknown) => comptageDeSecours(e)).then(r => {
      const { dead: d, incertains } = r;
      if (t !== scoreToken.current) return;
      setFinding(false); setDead(new Set(d)); setFiniParMochi('finis' in r && !!r.finis);
      if (!('secours' in r) && modeComptage(!!ai, incertains) === 'auto') setAutoCompte('calcule');
      else track(EVENTS.comptageManuel, { mode: ai ? 'ordi' : 'deux', adversaire: ai?.id, taille: size, mortes: d.length, incertains: incertains.length, premieres: sur, prouves: 'prouves' in r ? r.prouves ?? 0 : 0 });
      // Recette du 02/10 au soir : aussi en comptage manuel, où « Je cherche les pierres mortes… » restait affiché
      // pendant que le joueur devait vérifier les pierres grisées puis valider.
      setMsg(messageComptage(fin, d.length, incertains.length > 0));
    });
  }
  // Validation automatique au rendu suivant, quand `dead`, le score et l'historique sont à jour.
  useEffect(() => { if (autoCompte === 'calcule' && phase === 'score') { setAutoCompte('oui'); finish(sc.winner, false, true); } }, [autoCompte]); // eslint-disable-line react-hooks/exhaustive-deps
  function corriger() {
    resultatDiffere.current = null; xpEnAttente.current = null;
    setAutoCompte('non'); setRecitFini(true); setPhase('score'); setMsg(`${tr('partie.mortes.explication')} ${tr('partie.mortes.toucher')}`);
  }
  function resume() { setFrontieres(null); scoreToken.current++; setFinding(false); setPhase('play'); setDead(new Set()); setAutoCompte('non'); resultatDiffere.current = null; }

  function onPlay(p: number) {
    if (phase === 'score') {
      if (!pos.board[p]) return;
      const g = groupAt(pos.board, size, p), next = new Set(dead), isDead = dead.has(p);
      for (const s of g.stones) isDead ? next.delete(s) : next.add(s);
      setDead(next);
      return;
    }
    if (phase !== 'play' || !myTurn) return;
    const r = play(pos, p);
    if (typeof r !== 'string') setDemandeQuitter(false);
    if (typeof r === 'string') {
      const refus = REFUS[r];
      if (refus) { setMsg(tr(refus)); playIllegal(); hapticIllegal(); setShake(s => ({ p, n: (s?.n ?? 0) + 1 })); }
      return;
    }
    const cap = r.captures[pos.toPlay] - pos.captures[pos.toPlay];
    playStone(p, size); hapticStone();
    const len = history.length + 1;
    const bon = celebrer ? bonCoupAFeter(pos, r, len, dernierBon.current) : null;
    if (bon) {
      dernierBon.current = len;
      track(EVENTS.bonCoup, { type: bon.type, coup: history.length, taille: size, adversaire: ai?.id ?? 'deux' });
    }
    if (cap) { playCapture(cap, celebrer); hapticPrise(celebrer ? cap : 1); }
    else if (bon) { playSuccess(); hapticSuccess(); }
    const enAtari = metEnAtari(r, p);
    // Ton atari sur l'ordi sonne aussi (#187) ; la vibration reste réservée à l'atari à deux (et à l'atari subi).
    // Un bon coup fêté a déjà son son et sa vibration.
    if (enAtari && !bon) playAtari();
    if (!ai && enAtari && !bon) hapticAtari();
    if (ai) aRepondre.current = { capture: cap > 0 || !!bon, forcee: enAtari };
    const pris = cap ? [...pos.board.keys()].filter(q => pos.board[q] && !r.board[q]) : [];
    setFete(cap || bon ? { len, n: cap, coup: p, pris, bon } : null);
    setHistory([...history, r]);
    // Premier coup du joueur (#528 : après le premier coup de l'ordi quand il commence, avec un handicap).
    const premierCoup = history.length === debutJoueur;
    if (premierCoup) track(EVENTS.partieCommencee, { mode: ai ? 'ordi' : 'deux', adversaire: ai?.id, taille: size, regles, handicap: hcp });
    if (premierCoup) {
      // Le compteur anonyme `premiere_pierre` part du plateau (src/app/premierePierre.ts, #519), où que soit la pierre.
      trackOnce(EVENTS.premierePierre, { secondes: secondsSinceOpen(), lieu: 'partie', mode: ai ? 'ordi' : 'deux', adversaire: ai?.id, taille: size });
    }
    if (ai) {
      if (cap) { repliquer('captureSubie'); reagir('surpris'); }
      else if (enAtari) repliquer('atariSubi');
      setMsg(bon ? phraseBonCoup(bon, ai.nom) : cap ? tr('partie.tuCaptures', { n: cap }) : tr('partie.tuJoues', { point: toLabel(p, size) }));
    } else {
      const alerte = cap ? null : alerteAtari(pos, r, r.toPlay, history.length + 1);
      setMsg(cap ? tr('partie.campCapture', { camp: camp(pos.toPlay), n: cap }) : alerte ?? tr('partie.campJoue', { camp: camp(r.toPlay), point: toLabel(p, size) }));
    }
  }
  /** Tu passes. Partie pas finie (#235) : Mochi prévient d'abord ; « Passer » (ici ou dans sa bulle) confirme. */
  function pass() {
    if (!myTurn) return;
    setDemandeQuitter(false);
    // Mochi vient de conseiller de passer : ni avertissement ni frontières à fermer, il se contredirait.
    const conseille = conseilPasserA === history.length;
    const avertir = !conseille && avertiPasse !== history.length && avertirAvantPasse({ contreOrdi: !!ai, aide, premieresParties: accommodant, adversairePasse: pos.lastMove === -1, board: pos.board, size });
    if (avertir) {
      setAvertiPasse(history.length);
      const ouverts = frontieresAuPasse(true, pos.board, size);
      setFrontieres(ouverts.length ? { len: history.length, points: ouverts } : null);
      setMsg(tr('partie.passe.avertir'));
      return;
    }
    setAvertiPasse(null);
    const r = play(pos, -1) as Position;
    aRepondre.current = { capture: false, forcee: false }; setFete(null);
    setHistory([...history, r]);
    const ouverts = conseille || pos.lastMove === -1 ? [] : frontieresAuPasse(aide, pos.board, size);
    if (pos.lastMove === -1) enterScore(r, tr('partie.deuxPasses'));
    else if (ouverts.length) { setFrontieres({ len: history.length + 1, points: ouverts }); setMsg(tr('partie.frontieres')); if (ai) repliquer('passeJoueur'); }
    else if (ai) { repliquer('passeJoueur'); setMsg(tr('partie.tuPasses', { nom: ai.nom })); }
    else setMsg(tr('partie.campPasse', { camp: camp(pos.toPlay), autre: camp(r.toPlay) }));
  }
  function continuerAJouer() { setAvertiPasse(null); setMsg(tr('partie.passe.continue')); }
  // Indice : le moteur cherche un bon coup (niveau Caillou, dans son Worker) et on entoure la zone où il se trouve.
  const restants = ai ? indicesRestants(indicesUtilises) : INDICES_PAR_PARTIE;
  function hint() {
    if (!myTurn || cherche || restants <= 0) return;
    const len = history.length;
    setCherche(true);
    setMsg(tr('partie.indice.cherche'));
    bestMove(pos, 'caillou', { komi: komiMoteur, ...(reglesIa ? { rules: reglesIa } : {}) }).then(m => {
      setCherche(false);
      if (len !== history.length) return;
      if (m < 0) { setMsg(tr('partie.indice.aucun')); return; }
      setIndice({ len, p: m });
      // Seul un indice montré compte ; le dernier, Mochi annonce qu'il n'y en a plus.
      if (ai) setIndicesUtilises(u => u + 1);
      setMsg(ai ? messageIndice(indicesRestants(indicesUtilises + 1)) : messageIndice(1));
    }, () => { setCherche(false); setMsg(tr('partie.indice.erreur')); });
  }
  // Coach (#470) : coupé depuis sa bulle ou depuis le menu « Plus » (réglage gardé), rallumé depuis le menu.
  function basculerCoach(actif: boolean, depuis: 'bulle' | 'partie') {
    reglages?.modifier({ coach: actif ? 'oui' : 'non' });
    track(actif ? EVENTS.coachActive : EVENTS.coachCoupe, { depuis, bulles: coachEtat.current.bulles });
    if (!actif && coachVu) { setCoachVu(null); setMsg(tr('coach.coupe')); }
  }
  // « Qui mène ? » (#94) : l'estimation tourne dans un Worker (KataGo s'il est prêt, sinon le moteur simple).
  // Contre l'ordi : 3 fois par partie et seulement si l'aide de Mochi est active. À deux : illimité.
  const avecQuiMene = quiMeneDisponible(!!ai, aide);
  const quiMeneReste = ai ? quiMeneRestants(quiMeneUtilises) : QUI_MENE_PAR_PARTIE;
  const quiMeneVisible = quiMene && quiMene.len === history.length && phase === 'play' ? quiMene : null;
  function quiMeneToucher() {
    // Un nouveau toucher masque la carte (sans rien décompter).
    if (quiMeneVisible) { setQuiMene(null); return; }
    if (quiMeneCalcul || quiMeneReste <= 0) return;
    const len = history.length;
    setQuiMeneCalcul(true);
    // KataGo cherche peut-être le coup de l'ordi : on ne le ralentit pas pendant son tour.
    estimateTerritoire(pos, komiMoteur, { kataGo: !thinking, rules: regles }).then(e => {
      setQuiMeneCalcul(false);
      if (len !== history.length) return;
      if (!e) { setMsg(tr('partie.quiMene.erreur')); return; }
      setQuiMene(q => ({ len, owner: carteTerritoire(e.own), phrase: phraseQuiMene(e.lead, e.engine), n: (q?.n ?? 0) + 1 }));
      if (ai) setQuiMeneUtilises(u => u + 1);
    }, () => { setQuiMeneCalcul(false); setMsg(tr('partie.quiMene.erreur')); });
  }
  // La carte s'efface au bout de 3 s, ou au prochain toucher n'importe où (sauf sur le bouton, qui la masque lui-même).
  const quiMeneN = quiMeneVisible?.n;
  useEffect(() => {
    if (quiMeneN == null) return;
    const masquer = () => setQuiMene(q => (q?.n === quiMeneN ? null : q));
    const t = window.setTimeout(masquer, DUREE_QUI_MENE);
    const toucher = (e: PointerEvent) => { if (!(e.target instanceof Element && e.target.closest('[data-action="qui-mene"]'))) masquer(); };
    document.addEventListener('pointerdown', toucher, true);
    return () => { window.clearTimeout(t); document.removeEventListener('pointerdown', toucher, true); };
  }, [quiMeneN]);
  // Contre l'ordi, on revient juste avant ton dernier coup : ton coup et la réponse de l'ordi sont repris.
  let undoTo = history.length - 1;
  if (ai) { undoTo = -1; for (let i = history.length - 1; i > 0; i--) if (history[i].toPlay === 2) { undoTo = i; break; } }
  function undo() {
    if (undoTo < 1) return;
    token.current++;
    setThinking(false);
    setHistory(history.slice(0, undoTo)); resume(); setMsg(tr(ai ? 'partie.annule.ordi' : 'partie.annule.deux'));
  }
  function finish(winner: 1 | 2, abandon: boolean, differe = false) {
    const egalite = !abandon && sc.margin === 0;
    setPhase('end'); setRelecture(null); setRecitFini(abandon);
    // La partie est gardée en SGF sur ce téléphone, pour la revue (Supabase viendra plus tard).
    // Résultat exact (RE) : la revue connaît l'écart, komi compris (#187).
    const texte = sgfDepuisHistorique(history, komi, { noir: ai ? tr('camp.toi') : tr('camp.noir'), blanc: ai?.nom ?? tr('camp.blanc'), resultat: resultatSgf(egalite ? 0 : winner, abandon, sc.margin) }, regles);
    setSgf(texte);
    try { localStorage.setItem(REVUE_KEY, JSON.stringify({ sgf: texte, adversaire: ai?.id, date: new Date().toISOString() } satisfies PartieGardee)); } catch { /* stockage indisponible */ }
    const resultat = () => onResult?.(egalite ? 0 : winner, {
      coups: history.length - 1, capturesMoi: pos.captures[1], capturesAdv: pos.captures[2], atarisSubis: atarisSubis.current,
      abandon, marge: abandon ? 0 : sc.margin, komi, pierres: pos.board.reduce((n, c) => n + (c ? 1 : 0), 0),
      ...(abandon ? {} : { territoire: sc.territory[1] }),
    });
    resultatDiffere.current = differe ? resultat : null;
    if (!differe) resultat();
    // Célébration (réglage « Célébrations ») : carillon et vibration ; les confettis sont sur l'écran de fin.
    // Après un comptage, elle attend la fin du récit du score (le résultat n'est pas gâché d'avance).
    if (abandon) celebrerVictoire(winner, egalite);
  }
  function celebrerVictoire(winner: 1 | 2, egalite: boolean) {
    if (celebrer && !egalite && (!ai || winner === 1)) { playVictory(); hapticVictory(); }
    else if (ai && !egalite && winner === 2) { playDefeat(); hapticDefeat(); }
  }
  function finRecit() {
    if (recitFini) return;
    setRecitFini(true);
    resultatDiffere.current?.(); resultatDiffere.current = null;
    if (!komiExplique) setKomiExplique(true);
    celebrerVictoire(sc.winner, sc.margin === 0);
  }
  const resignArm = resignArmAt === history.length && phase === 'play';
  function resign() {
    if (!resignArm) { setResignArmAt(history.length); return; }
    token.current++;
    const loser = ai ? 1 : pos.toPlay;
    setResigned(loser); finish((3 - loser) as 1 | 2, true);
  }
  /** « Rejouer d'ici » (revue) : la partie reprend, contre le même adversaire, depuis la position choisie. */
  function rejouer(h: Position[]) {
    coachEtat.current = etatCoachInitial(); setCoachVu(null); dernierBon.current = null; setFete(null);
    token.current++; atarisSubis.current = 0; setIndicesUtilises(0); setQuiMeneUtilises(0); setQuiMene(null); setConseilsUtilises(0); setConseilVu(null);
    reprise.current = h.length > 1;
    setHistory(h); resume(); setResigned(0); setThinking(false); setRelecture(null); setSgf(null);
    onRestart?.();
    setMsg(tr(h.length > 1 ? (ai ? 'partie.reprise.ordi' : 'partie.reprise.deux') : ai ? 'partie.nouvelle.ordi' : 'partie.nouvelle.deux'));
  }
  function restart() {
    coachEtat.current = etatCoachInitial(); setCoachVu(null); dernierBon.current = null; setFete(null);
    token.current++; atarisSubis.current = 0; setIndicesUtilises(0); setQuiMeneUtilises(0); setQuiMene(null); setConseilsUtilises(0); setConseilVu(null);
    reprise.current = false;
    setHistory([depart()]); resume(); setResigned(0); setThinking(false); setRelecture(null);
    onRestart?.();
    setMsg(handicap >= 2 ? messageDebut() : tr(ai ? 'partie.nouvelle.ordi' : 'partie.nouvelle.deux'));
  }

  const name = (c: 1 | 2) => (ai ? (c === 1 ? tr('camp.toi') : ai.nom) : camp(c));
  // #268 : quitter une partie en cours (au moins un coup, pas finie) la perd ; Mochi demande d'abord, avec la bulle du passe.
  // Sans coup joué, ou partie finie (l'écran de fin a son propre retour), on sort tout de suite.
  const quitterDemandeConfirmation = phase !== 'end' && history.length > debutJoueur;
  const retourAccueil = <button ref={retourRef} type="button" className="retour" onClick={() => (quitterDemandeConfirmation ? setDemandeQuitter(true) : onExit())} aria-label={retour ?? tr(guidee ? 'partie.retourApprendre' : 'partie.retourAccueil')}>‹</button>;
  // En relecture, on montre la position `q` et « ‹ » ramène au bilan.
  const bandeau = (c: 1 | 2, q: Position = pos, retour: ReactNode = retourAccueil, actif = phase === 'play' && q.toPlay === c, gain: { n: number; k: number } | null = null) => {
    let sousTitre: string;
    if (c === 2) sousTitre = ai ? (rangMontre ? ai.rang : '') : tr('partie.komi', { komi: virgule(komi) });
    // Contre l'IA, la cote de jeu n'apparaît pas : ces parties ne la font pas bouger (décision de Florian, #417).
    // #528 : avec un handicap, Noir ne joue pas en premier : le bandeau dit ses pierres d'avance.
    else if (hcp) sousTitre = ai ? `${camp(1)} · ${tr('partie.handicapCourt', { n: hcp })}` : tr('partie.handicapCourt', { n: hcp });
    else sousTitre = ai ? camp(1) : tr('partie.joueEnPremier');
    const initiale = c === 1 && profil?.pseudo ? profil.pseudo[0] : undefined;
    return (
      <Bandeau nom={name(c)} sousTitre={sousTitre} actif={actif} captures={q.captures[c]} pierresPrises={c === 1 ? 'blanc' : 'noir'}
        // Partie guidée (#79) : l'adversaire est Mochi, pas l'adversaire de l'échelle dont il emprunte la force (recette du soir, S1).
        portrait={c === 2 && ai && guidee ? <PortraitMochi taille={44} decoratif />
          : c === 2 && ai ? <Portrait id={ai.id} taille={44} humeur={humeur.h} decoratif signature={false} />
          : c === 2 && portrait ? portrait : <Avatar couleur={c} initiale={initiale} />}
        replique={c === 2 ? replique : null} avant={c === 2 ? retour : undefined} gain={gain} legende={premierePartie} />
    );
  };

  // Mesure : une partie terminée (score validé ou abandon). Ajout isolé pour faciliter les fusions.
  useEffect(() => { if (phase === 'end') track(EVENTS.partieTerminee, { mode: ai ? 'ordi' : 'deux', adversaire: ai?.id, taille: size, coups: history.length - 1, fin: resigned ? 'abandon' : 'score', gagnant: (resigned ? 3 - resigned : sc.winner) === 1 ? 'noir' : 'blanc' }); }, [phase]); // eslint-disable-line react-hooks/exhaustive-deps
  // #528 : la partie en cours est gardée à chaque coup (dès le premier coup du joueur), puis oubliée quand elle finit.
  useEffect(() => {
    if (!garder) return;
    if (phase === 'end') { garder(null); return; }
    if (history.length <= debutJoueur) return;
    garder({ sgf: sgfDepuisHistorique(history, komi, {}, regles), coups: history.length - 1 });
  }, [history, phase]); // eslint-disable-line react-hooks/exhaustive-deps
  // #475 : la revue est la suite la plus probable. Préchargement discret du réseau KataGo, seulement si les règles
  // de src/engine/katago/prechargement.ts le permettent (pas à la première partie, pas en données mobiles). Ajout isolé.
  useEffect(() => { if (phase === 'end') void prechargerApresPartie(readLocal<Parties>(PARTIES_KEY, { n: 0 }).n); }, [phase]);
  // #584 : contre un adversaire qui joue avec KataGo, le chargement commence dès l'ouverture de la partie : le réseau
  // se télécharge (ou se lit du cache) pendant que le joueur choisit son premier coup.
  useEffect(() => { if (ai?.katago) preloadKataGo(); }, [ai?.katago]);
  // #584 : victoire contre l'adversaire qui précède le premier adversaire KataGo : « Affronter Bambou » va suivre. Le
  // réseau se télécharge en fond après le récit du score (jamais en économie de données ni en 2G : prechargement.ts).
  useEffect(() => {
    if (phase !== 'end' || !ai || ai.katago || (resigned ? 3 - resigned : sc.winner) !== 1) return;
    if (!OPPONENTS[OPPONENTS.findIndex(o => o.id === ai.id) + 1]?.katago) return;
    const t = setTimeout(() => void prechargerPourAdversaire(), DELAI_PRECHARGEMENT_MS);
    return () => clearTimeout(t);
  }, [phase]); // eslint-disable-line react-hooks/exhaustive-deps
  // #584 : l'ordi joue avec KataGo, qui démarre encore (téléchargement du réseau) : « L'IA se prépare… 2,1 / 3,8 Mo ».
  const preparation = usePreparationIA(phase === 'play' && thinking && !!ai?.katago);
  // Progression (issue #109) : la partie terminée rapporte de l'XP, une victoire contre l'ordi davantage
  // (au moins 10 coups : un abandon immédiat ne rapporte rien ; une partie reprise depuis la revue, rien : #233, P5).
  // L'XP est acquise dès que le résultat est connu (#233, P4) : si le joueur quitte pendant le récit du score,
  // elle est créditée à la sortie (#233, P4). Sinon elle arrive avec l'écran de fin, après le récit :
  // « +60 XP » ne doit pas dévoiler la victoire (recette du 28/09, R2).
  const xpEnAttente = useRef<SourceXp | null>(null);
  // #U4 : cette partie vient-elle d'allumer la série du jour ? L'écran de fin le dit une fois (pas si une leçon l'avait déjà fait).
  const [serieAllumee, setSerieAllumee] = useState<ReturnType<typeof avancementDuJour>>(null);
  useEffect(() => {
    if (phase !== 'end') { xpEnAttente.current = null; setSerieAllumee(null); return; }
    if (!recitFini) {
      xpEnAttente.current = sourceXpPartie({ coups: history.length - 1, contreOrdi: !!ai, gagne: (resigned ? 3 - resigned : sc.winner) === 1, reprise: reprise.current, abandon: ai ? resigned === 1 : !!resigned });
      return;
    }
    const s = xpEnAttente.current ?? sourceXpPartie({ coups: history.length - 1, contreOrdi: !!ai, gagne: (resigned ? 3 - resigned : sc.winner) === 1, reprise: reprise.current, abandon: ai ? resigned === 1 : !!resigned });
    xpEnAttente.current = null;
    if (s) {
      const avant = readLocal<Serie | null>(SERIE_KEY, null);
      gagnerXp(s);
      setSerieAllumee(avancementDuJour(avant, readLocal<Serie | null>(SERIE_KEY, null), numeroDuJour(new Date())));
    }
  }, [phase, recitFini]); // eslint-disable-line react-hooks/exhaustive-deps
  // Sortie pendant le récit (écran quitté, app fermée ou rechargée) : le résultat est connu, l'XP est acquise.
  useEffect(() => {
    const crediter = () => { const s = xpEnAttente.current; xpEnAttente.current = null; if (s) gagnerXp(s); };
    window.addEventListener('pagehide', crediter);
    return () => { window.removeEventListener('pagehide', crediter); crediter(); };
  }, []);

  // Première partie contre l'ordi menée jusqu'au score ou à l'abandon : une seule fois par appareil (trackOnce, #35).
  useEffect(() => {
    if (phase !== 'end' || !ai) return;
    trackOnce(EVENTS.premierePartieTerminee, { adversaire: ai.id, taille: size, coups: history.length - 1, fin: resigned ? 'abandon' : 'score', indices: indicesUtilises, secondes: secondsSinceOpen() });
    compterEtape('premiere_partie_finie');
  }, [phase]); // eslint-disable-line react-hooks/exhaustive-deps

  // Proposer d'installer l'app (#178) : après la toute première victoire contre l'ordi sur cet appareil, jamais pendant la partie.
  // Le repère n'est lu qu'une fois par fin de partie (le double effet du mode strict ne doit pas le consommer).
  const [premiereVictoire, setPremiereVictoire] = useState(false);
  const victoireLue = useRef(false);
  useEffect(() => {
    if (phase !== 'end') { victoireLue.current = false; setPremiereVictoire(false); return; }
    if (victoireLue.current) return;
    victoireLue.current = true;
    const gagneOrdi = !!ai && (resigned ? 3 - resigned : sc.winner) === 1 && (!!resigned || sc.margin !== 0);
    if (gagneOrdi && noterVictoire()) setPremiereVictoire(true);
  }, [phase]); // eslint-disable-line react-hooks/exhaustive-deps

  if (phase === 'end' && relecture !== null && sgf) {
    // Revue de la partie (issue #34) : erreurs, courbe d'avantage, « Rejouer d'ici ».
    return <Revue sgf={sgf} joueur={ai ? 1 : null} adversaire={ai?.nom} onRetour={() => setRelecture(null)} onRejouer={rejouer} confirmTouch={confirmTouch} onImporter={onImporter} />;
  }

  if (phase === 'end') {
    const abandon = !!resigned;
    const winner = resigned ? (3 - resigned) as 1 | 2 : sc.winner;
    const egalite = !abandon && sc.margin === 0;
    const gagne = !egalite && (!ai || winner === 1);
    const titre = egalite ? tr('fin.egalite') : ai ? tr(winner === 1 ? 'fin.victoire' : 'fin.defaite') : tr('fin.gagne', { nom: name(winner) });
    const plateau = `${size} × ${size}`;
    const n = history.length - 1;
    if (!abandon && !recitFini) {
      const recit = recitScore(pos, komi, regles, dead, hcp);
      const immediat = !celebrer || mouvementsReduits();
      const ownerDelai = immediat ? undefined : new Map(recit.territoire.map(q => [q.p, q.delai]));
      const recitEl = (
        <RecitScore recit={recit} immediat={immediat} expliquerKomi={!komiExplique} adversaire={ai?.nom} onFini={finRecit}
          fond={<Board size={size} board={pos.board} marks={{ owner: sc.owner, ownerDelai, dead, last: prefs.dernierCoup ? pos.lastMove : null }} coordonnees={prefs.coordonnees} />} />
      );
      if (autoCompte !== 'oui') return recitEl;
      // Comptage automatique (#117) : Mochi explique les pierres grisées, la correction reste possible.
      return (
        <div className="recit-auto">
          {recitEl}
          <aside className="comptage-auto" aria-label={tr('partie.mortes.aria')}>
            {(dead.size > 0 || finiParMochi) && <p>{fr(tr(finiParMochi ? (dead.size ? 'partie.mortes.fini' : 'partie.mortes.finiSans') : sur ? 'partie.mortes.auto' : 'partie.mortes.explication'))}</p>}
            <button type="button" className="lien lien-discret" onClick={corriger}>{tr('partie.mortes.corriger')}</button>
          </aside>
        </div>
      );
    }
    const bilanDeux = fr(tr('fin.bilanDeux', { n, plateau, noir: pos.captures[1], blanc: pos.captures[2] }));
    return (
      <FinPartie
        fond={<Board size={size} board={pos.board} marks={{ owner: abandon ? undefined : sc.owner, dead, last: prefs.dernierCoup ? pos.lastMove : null }} coordonnees={prefs.coordonnees} />}
        sceau={ai && guidee ? <PortraitMochi taille={108} decoratif humeur={gagne ? 'fier' : 'content'} />
          : ai ? <Portrait id={ai.id} taille={108} decoratif humeur={gagne ? 'surpris' : 'content'} /> : <span className={`fin-pierre ${winner === 1 ? 'b' : 'w'}`} aria-hidden="true" />}
        // Partie guidée : elle ne compte pas dans le bilan, personne n'est « battu ».
        tampon={ai && gagne && !guidee ? battuAccorde(ai.id).toUpperCase() : null}
        titre={titre}
        marge={abandon || egalite ? null : sc.margin}
        texteMarge={v => tr('fin.marge', { n: v, v: virgule(v), plateau })}
        sousTitre={abandon ? tr('fin.parAbandon') : tr('fin.komiCompris', { plateau })}
        serie={serieAllumee && <SerieDuJour jours={serieAllumee.jours} jalon={serieAllumee.jalon} celebrer={celebrer && !gagne} />}
        bilan={fin ? fin.bilan : bilanDeux}
        mochi={fin?.mochi}
        beauCoup={ai && <Suspense fallback={null}><BeauCoup histoire={history} depuis={egalite ? 'egalite' : gagne ? 'victoire' : 'defaite'} /></Suspense>}
        ouvre={fin?.ouvre}
        action={fin?.action ?? <button type="button" className="cta" onClick={restart}>{tr('fin.rejouer')}</button>}
        onRevoir={n > 0 ? () => setRelecture(1) : undefined}
        onAccueil={fin?.onAccueil ?? onExit}
        // #589 : la partie guidée se lance depuis Apprendre et y ramène.
        libelleRetour={guidee ? tr('nav.apprendre') : undefined}
        confettis={celebrer && gagne}
        // Une seule proposition par écran : l'installation après la première victoire, sinon le rappel quotidien (#36).
        apres={<>
          {premiereVictoire && gagne ? <ProposerInstallation moment="premiere_victoire" /> : null}
          <ProposerRappel partieFinie={!!ai}
            autreCarte={premiereVictoire && gagne && doitProposer({ plateforme: plateformeCourante(), etat: etatInstallation(), moment: 'premiere_victoire', enPartie: false })} />
          {/* #521 : après une victoire contre l'ordi (pas la partie guidée), l'invitation à partager l'app, en dernier dans
              la file : jamais avec une autre proposition (installation, rappel), jamais avant la 2e partie finie, au plus
              une fois par semaine (src/app/partageApp.ts). */}
          {ai && gagne && !guidee ? <InviterApp depuis="victoire" file /> : null}
        </>}
      />
    );
  }

  const lead = ai ? avanceBarre(phase, estimation?.lead ?? null, sc) : null;
  const libs = atari && atari.len === history.length && phase === 'play' ? atari.libs : undefined;
  const zone = indice && indice.len === history.length && phase === 'play' ? indice.p : undefined;
  const conseilVisible = conseilVu && conseilVu.len === history.length && phase === 'play' ? conseilVu : null;
  // Bulle du coach (#470) : pour la position où elle est née, jamais pendant que l'IA réfléchit.
  const coachVisible = coach && coachVu && coachVu.len === history.length && phase === 'play' && !thinking && msg === coachVu.phrase ? coachVu : null;
  const calque = coachVisible && !conseilVisible ? calqueCoach(coachVisible.moment, pos) : null;
  // Ta capture reste affichée pendant que Pomme réfléchit (#187) : le « Bravo » ne s'efface qu'à sa réponse.
  const feteVisible = fete && fete.len === history.length && phase === 'play' ? fete : null;
  // #737 : anneaux et mot sur le goban. Le mot du bon coup d'abord, sinon « Belle prise ! » à partir de cinq pierres.
  const surGoban = celebrer && feteVisible && !mouvementsReduits() ? feteVisible : null;
  const grandePrise = !!surGoban && palierPrise(surGoban.n) === 2;
  const pense = phase === 'play' && thinking && !!ai && !feteVisible;
  // #466 : premier toucher au doigt pendant les premiers coups : Mochi dit qu'il faut toucher encore (la pierre fantôme
  // n'est pas une pierre refusée). Plus loin dans la partie, le geste est connu : la phrase du coup reste.
  const aideFantome = fantome >= 0 && phase === 'play' && myTurn && !pense && history.length - 1 < COUPS_AIDE_FANTOME;
  const messageCoach = pense && ai ? (preparation ? ('recu' in preparation ? tr('partie.iaPrepare', preparation) : tr('partie.iaPrepareSans')) : tr('partie.reflechit', { nom: ai.nom })) : aideFantome ? tr('partie.toucheEncore', { point: toLabel(fantome, size) }) : msg;
  const quitter = demandeQuitter && quitterDemandeConfirmation;
  const avertissementPasse = phase === 'play' && myTurn && avertiPasse === history.length && !quitter;
  // #487 (P10) : « Passer » sans fond plein tant que la partie n'est pas mûre (src/app/partie.ts, passerDiscret).
  const passerMisEnEvidence = passerEnEvidence(aide && !!ai, myTurn, pos.lastMove === -1, conseilPasserA, history.length);
  // Calcul léger (un parcours du plateau), après les retours anticipés : pas de hook ici.
  const passerSecondaire = phase === 'play' && passerDiscret({ board: pos.board, size, adversairePasse: pos.lastMove === -1, evidence: passerMisEnEvidence });
  const montrerIntro = intro && history.length <= debutJoueur && phase === 'play' && !avertissementPasse && !quitter && !aideFantome;

  return (
    <div className="partie">
      {/* #461 : un titre pour situer l'écran (navigation par titres du lecteur d'écran) ; l'écran le montre déjà par le bandeau. */}
      <h2 className="sr-only">{ai ? tr('partie.titreAria', { nom: name(2) }) : tr('partie.titreAriaDeux')}</h2>
      {bandeau(2)}
      {/* #362 : « ? » au bout du ruban des coups, sans quitter la partie ; pendant le comptage, il ouvre « Compter ». */}
      <ListeCoups coups={coups} apres={<BoutonAide depuis="partie" fiche={phase === 'score' ? 'compter' : 'regles'} className="ruban-aide" />} />
      {ai && avantage && (!estimationKo || phase === 'score') && <BarreAvantage libelle={lead === null ? '' : libelleAvantage(lead)} part={lead === null ? 0.5 : partNoir(lead, size)} titre={phase === 'score' ? tr('partie.scoreCompte') : undefined} />}
      <div className="partie-plateau">
        <Board lieu="partie" size={size} board={pos.board} toPlay={pos.toPlay} interactive={phase === 'score' || myTurn} stonesTappable={phase === 'score'} confirmTouch={confirmTouch}
          coordonnees={prefs.coordonnees} marks={{ last: prefs.dernierCoup ? pos.lastMove : null, owner: phase === 'score' ? sc.owner : quiMeneVisible?.owner, ownerFondu: !!quiMeneVisible, dead, libs, zone, ouverts: phase === 'play' ? frontieresVisibles(frontieres, history.length, pos.board, size, !!ai) : undefined }} onPlay={onPlay} onFantome={setFantome} shake={shake} versCouvercles noms={ai ? { 2: ai.nom } : undefined} />
        {conseilVisible && <CalqueConseil size={size} zone={conseilVisible.zone} point={conseilVisible.point} board={pos.board} eviter={conseilVisible.modele === 'coup-a-eviter'} />}
        {calque && <CalqueConseil size={size} zone={calque.zone} point={calque.point} board={pos.board} />}
        {surGoban && <FeteCoup key={surGoban.len} size={size} coup={surGoban.coup} pris={surGoban.pris} halos={surGoban.bon?.pierres ?? []} vagues={grandePrise ? 2 : 1}
          mot={surGoban.bon ? motBonCoup(surGoban.bon) : grandePrise ? tr('bonCoup.mot.prise') : null} />}
        {quiMeneVisible && <p key={quiMeneVisible.n} className="qui-mene-phrase" aria-hidden="true">{fr(quiMeneVisible.phrase)}</p>}
        {/* Zones d'annonce permanentes (audit web, points 3 et 4) : seul leur texte change, pour être lues à coup sûr. */}
        <p className="sr-only" role="status" data-annonce="qui-mene">{quiMeneVisible ? fr(quiMeneVisible.phrase) : ''}</p>
        <p className="sr-only" aria-live="polite" data-annonce="abandon">{resignArm ? `${tr('partie.action.abandonner')} : ${fr(tr('partie.action.confirmer'))}` : ''}</p>
      </div>
      {bandeau(1, pos, retourAccueil, phase === 'play' && pos.toPlay === 1, ai && feteVisible?.n && !mouvementsReduits() ? { n: feteVisible.n, k: feteVisible.len } : null)}
      {/* Zone de Mochi de hauteur fixe (#187), posée juste sous ton bandeau (v3 : plus de trou entre « Toi » et la bulle) :
          la bulle d'intro garde sa place après le premier coup, le plateau ne bouge pas. */}
      <div className="partie-mochi">
        {intro && phase === 'play' && <div className="coach-intro" aria-hidden={!montrerIntro || undefined} data-cache={!montrerIntro || undefined}>{intro}</div>}
        {!montrerIntro && !avertissementPasse && !quitter && conseilVisible && !pense && messageCoach === conseilVisible.phrase
          && <BulleConseil phrase={conseilVisible.phrase} cle={conseilVisible.len} note={conseilVisible.note} onNote={noterConseil} />}
        {!montrerIntro && !avertissementPasse && !quitter && coachVisible && !pense
          && <BulleCoach phrase={coachVisible.phrase} cle={coachVisible.len} onCouper={() => basculerCoach(false, 'bulle')} />}
        {!montrerIntro && !avertissementPasse && !quitter && !(coachVisible && !pense) && !(conseilVisible && !pense && messageCoach === conseilVisible.phrase) && <Coach cle={messageCoach} attente={pense}
          humeur={pense ? 'pensif' : feteVisible || humeur.h === 'surpris' ? 'content' : 'neutre'}>{fr(messageCoach)}</Coach>}
        {/* Avant un passe trop tôt (#235) : la bulle et ses deux choix montent au-dessus de ton bandeau, rien ne bouge. */}
        {avertissementPasse && (
          <ChoixMochi nom="passe" question={fr(messageCoach)} aria={tr('partie.passe.aria')}
            agir={{ label: tr('partie.passe.confirmer'), onClick: pass }} rester={{ label: tr('partie.passe.continuer'), onClick: continuerAJouer }} />
        )}
        {/* Quitter une partie en cours (#268) : même bulle ; « Jouer encore » (principal) prend le focus, rien n'est perdu. */}
        {quitter && (
          <ChoixMochi nom="quitter" focus question={fr(tr('partie.quitter.avertir'))} aria={tr('partie.quitter.aria')}
            agir={{ label: tr('partie.quitter.confirmer'), onClick: () => { garder?.(null); onExit(); } }} rester={{ label: tr('partie.quitter.continuer'), onClick: () => { setDemandeQuitter(false); retourRef.current?.focus(); } }} />
        )}
      </div>
      <div className="partie-souffle" aria-hidden="true" />
      {phase === 'play' ? (
        // v3 : au plus trois aides visibles (indice, conseil, qui mène), « Passer » en bouton plein, et le menu « Plus »
        // (annuler, abandonner, réglages) : la barre tient en 320 px avec des libellés lisibles.
        <BarreActions label={tr('partie.actions')} actions={[
          { label: tr(cherche ? 'partie.action.indiceCours' : 'partie.action.indice'), icone: ai ? <CompteurIndices restants={restants}><Icone nom="indice" /></CompteurIndices> : <Icone nom="indice" />,
            onClick: hint, disabled: !myTurn || cherche || restants <= 0, description: ai ? descriptionIndices(restants) : undefined },
          ...(ai && aide ? [{ label: tr('partie.action.conseil'), action: 'conseil', icone: <PortraitMochi humeur="neutre" taille={26} decoratif />,
            onClick: conseiller, disabled: !myTurn || conseilCalcul }] : []),
          ...(avecQuiMene ? [{ label: fr(tr('partie.action.quiMene')), action: 'qui-mene',
            icone: ai ? <CompteurIndices restants={quiMeneReste}><Icone nom="quimene" /></CompteurIndices> : <Icone nom="quimene" />,
            onClick: quiMeneToucher, disabled: !quiMeneVisible && (quiMeneCalcul || quiMeneReste <= 0),
            description: ai ? descriptionQuiMene(quiMeneReste) : undefined }] : []),
          { label: tr('partie.action.passer'), icone: <Icone nom="passer" />, onClick: pass, disabled: !myTurn, groupe: 'decision', principale: true,
            evidence: passerMisEnEvidence, discret: passerSecondaire, pulse: celebrer && !mouvementsReduits() },
        ]} menu={{
          label: tr('partie.action.plus'),
          actions: [
            { label: tr('partie.action.annuler'), action: 'annuler', icone: <Icone nom="annuler" />, onClick: undo, disabled: undoTo < 1 },
            { label: resignArm ? fr(tr('partie.action.confirmer')) : tr('partie.action.abandonner'), action: 'abandonner', icone: <Icone nom="abandonner" />, onClick: resign, danger: resignArm, reste: true },
          ],
          reglages: reglages ? <>
            <Interrupteur label={tr('profil.confirmer')} actif={confirmTouch} onChange={v => reglages.modifier({ confirmTouch: v })} />
            <Interrupteur label={tr('profil.sons')} actif={reglages.son} onChange={v => reglages.modifier({ sound: v })} />
            {coach !== undefined && <Interrupteur label={tr('coach.reglage')} actif={coach} onChange={v => basculerCoach(v, 'partie')} />}
          </> : undefined,
        }} />
      ) : (
        <>
          <p className="comptage">{fr(tr(dead.size ? 'partie.comptage' : 'partie.comptageSansMortes', { noir: name(1), pn: scoreAffiche(sc.black), blanc: name(2), pb: scoreAffiche(sc.white) }))}</p>
          <div className="barre-comptage" role="toolbar" aria-label={tr('partie.comptageAria')}>
            <button className="btn" onClick={() => { resume(); setMsg(tr('partie.reprend')); }}>{tr('partie.reprendre')}</button>
            <button className="btn primary" onClick={() => finish(sc.winner, false)} disabled={finding}>{tr('partie.valider')}</button>
          </div>
        </>
      )}
    </div>
  );
}
