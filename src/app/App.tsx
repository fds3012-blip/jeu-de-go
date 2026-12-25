import { Suspense, lazy, useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState, useSyncExternalStore, type ReactNode } from 'react';
// Écrans chargés à la demande (perf, #323) : seul l'accueil est dans le JS initial.
import { AccordConditions, CreerCompte, DefiArrivee, DefiPartie, DefisEcran, Direct, Game, JouerAvecMochi, LearnHome, Lentes, LessonPlayer, PartieDecouverte, PartiePartagee, Placement, Profil, PseudoObligatoire, Puzzles, SeriePratique, ThemeLecons, VeilleFile, apresPremierEcran } from './ecrans';
import type { Theme } from '../content/themesLecons';
import { DECOUVERTE_KEY, etatDecouverte } from './decouverteEtat';
import { SeanceRevisions, prechargerRevisions } from './ecrans';
import { IntroRegles, prechargerIntro } from './ecrans';
import { ERREURS_KEY, EVENEMENT_REVISIONS, REVISIONS_KEY, compterDus } from './revisionsDues';
// #16 : l'accueil ne lit que l'index léger des leçons ; leur contenu arrive avec les écrans Apprendre et leçon.
import { CHAPITRES, LESSONS } from '../content/leconsResume';
import { LESSONS_KEY, readLocal, writeLocal, useGelsServeur, useJoueursEnLigne, useLessonProgress, useOnline, useProfil, usePseudo, useSerie, useSession } from './hooks';
import { auRetourEnLigne, tenterQuitter } from './quitterFile';
import { COMPTES, chargerSupabase, useSupabase } from '../data/client';
import { coachActif, useSettings, useStored } from './settings';
import { aideActive } from './aideMochi';
import { Bubble } from '../ui/Mochi';
import { Sceau } from '../ui/Sceau';
import { CRAN_DEPART, cranDuNiveau, niveauGuide, OPPONENTS, type OpponentId } from '../engine';
import { reseauEnCache } from '../engine/katago/cacheReseau';
import { bandeauReseau, proposerRepli, REPLI_HORS_LIGNE } from './horsLigne';
import { ConsentModal } from './Confidentialite';
import type { JoueurVu, VueProfil } from './Profil';
import type { DepuisProfil } from './ProfilPublic';
import type { Lesson } from '../content/lessons';
import { langue, t } from '../content/i18n';
import { jamaisJoue, proprietesArrivee } from './arriveePartage';
import { fenetreVisible, useConsentement } from './consentement';
import { accueil, adversaireOuvert, echelle, introBut, INTRO_KEY, OUVERTS_D_OFFICE, PARTIES_KEY, type Parties } from './home';
import { PLACEMENT_KEY, chapitreConseille, coteApresPlacement, leconDeLAccueil, lirePlacement, ouvertsApresPlacement, proposerPlacement, type Placement as ResultatPlacement } from './placement';
import { COTE_KEY } from './coteEtat';
import { Accueil } from './Accueil';
import { etapeDeLancement, modesAccueil, type Depuis, type Lancement, type Mode } from './modes';
import { abonnerPierre, accueilEpure, lireRepere, pierreDejaPosee } from './premierePierre';
import { CONNAIT_GO_KEY, doitDemander, lireReponse, suiteDe, type ChoixGo, type DepuisIntro, type OrigineDecouverte, type VersionIntro } from './connaitGo';
import { QuestionGo } from './QuestionGo';
import { ecrireFaconEnLigne, lireFaconEnLigne } from './enLigne';
import type { FaconEnLigne } from './BasculeEnLigne';
import { EVENTS, secondsSinceOpen, track, trackOnce } from '../data/analytics';
import { compterEtape } from '../data/compteurs';
import { ecouterPremierGeste } from './premierGeste';
import { estArriveeRappel, etatRappel, partieDeNotification } from './rappelEtat';
import { PARAM, PARAM_COURT, PARAM_NIVEAU, SERIE_KEY, numeroDuJour, numeroDuLien, problemeDuJour, versionDuLien, type Serie } from './goDuJour';
import { battu, BILAN_KEY, dejaAffronte, enregistrer, fin, finTropTot, komiDepuisUrl, lireBilan, type Bilan, type Issue, type StatsPartie } from './bilan';
import { fr } from '../ui/typo';
import { Glacon } from '../ui/Glacon';
import { Mochi } from '../ui/Mochi';
import { constaterPerteAppareil, lireRecordAppareil, lireReserveAppareil, noterRecordAppareil, reconcilierAppareil } from './gelAppareil';
import { annoncerPerte, messagePerte } from './serieRecord';
import { VISITE_KEY, etatFlamme, lireVisite, visiter } from './flamme';
import { serieAffichee } from './serieLocale';
import { messageGel } from './gel';
import { goDuJourFaitAppareil, serieGardeeAppareil, versionAppareil } from './defiAppareil';
import { PastilleSerie } from '../ui/PastilleSerie';
import { BarreNav, type Onglet } from '../ui/IconesNav';
import { FeteNiveau } from '../ui/Niveau';
import { annonceKomi, comptageSurActif, equilibrage, KOMI_NORMAL, partiesOrdi, rendrePartieOrdi, type Equilibrage } from './equilibrage';
import { estDefaut, HANDICAP_EXPLIQUE_KEY as HANDICAP_KEY, komiDeLaPartie, lireReglagesPartie, REGLAGES_PARTIE_KEY, type ReglagesPartie } from './reglagesPartie';
import { garderPartieEnCours, lirePartieEnCoursAppareil, oublierPartieEnCours } from './partieEnCours';
import type { Rules } from '../go/score';
import { AnnonceXp } from '../ui/PastilleXp';
import { useExercice } from '../ui/celebrations';
import { ProposerInstallation, usePlateformeInstallation } from '../ui/ProposerInstallation';
import { doitProposer, estMomentRetour, etatInstallation, noterOuverture } from './installation';
import { ANNONCE_DU_JOUR_KEY, appelSecondaire, etatTuile, lireJourAnnonce } from './appelsAccueil';
// #563 : la série de fin de leçon (src/content/themes.ts, redites.ts) arrive quand on la demande ; ici, les thèmes seulement.
import { THEMES, THEMES_DE_LECON } from '../content/themesLecons';
import { cheminDe, lireAdresse, type Adresse } from './adresses';
import type { Puzzle } from '../data/puzzles';
import { compteDe, estAnonyme } from '../data/defiLien';
import { INVITEUR_AU_CHARGEMENT, JETON_AU_CHARGEMENT, ecouterJetonDefi } from './adresseDefi';
import { PARTIE_AU_CHARGEMENT, ecouterJetonPartie } from './adressePartie';
import { deposerCopieEtude } from './copieEtude';
import type { Branchement } from './retourSysteme';
import { ESSAI_KEY, decider, etatCompte, lireEssai, noterFinDePartie, partiesTerminees, type Acces, type EtatCompte, type Raison } from './essai';
import { compteVientDEtreCree, moyenConnexion, noterConnexionPar } from './entonnoir';
import { aRattacher, annoncer, definirRetour, prendreRetour } from './connexionGoogle';
import { incidentRetour } from './fournisseurs';
import { useAFaire } from './useAFaire';
import type { ElementAFaire } from './aFaire';
import { LimiteErreur } from './LimiteErreur';
import { BandeauHorsLigne, InviteMiseAJour } from '../ui/Bandeaux';
import '../ui/defis.css';
import '../ui/robustesse.css';
import { ecouterAide, estRaccourciAide, ficheDeLecon, ouvrirAide, type Ouverture } from './ouvrirAide';
import { bilanAMontrer, etatSemaine } from './semaine';
import { noterReglage } from './reglagesDates';
import { titreEcran, type EcranTitre } from './titreEcran';

// Aide (#362) : feuille chargée au premier « ? » (partie, leçon, problème, Profil) ou à la touche « ? ».
const FeuilleAide = lazy(() => import('../ui/Aide'));
// #538 : hors ligne, sans l'IA, partie demandée contre Bambou ou plus fort : Caillou proposé (feuille chargée à la demande).
const RepliHorsLigne = lazy(() => import('../ui/RepliHorsLigne'));
// #369 : bilan de la semaine passée, sur l'accueil, une fois par semaine ; chargé seulement ce jour-là.
const CarteBilanSemaine = lazy(() => import('../ui/BilanSemaine').then(m => ({ default: m.BilanSemaine })));
// #561 : fête d'un nouveau titre mensuel, chargée à l'ouverture pour un compte complet seulement (hors JS et CSS initiaux).
const FeteTitre = lazy(() => import('../ui/FeteTitre'));

// #433 : problèmes complets chargés à la demande (placement, série de fin de leçon) ; l'accueil lit le Go du jour léger.
const problemesLocaux = () => import('../content/problemesLocaux').then(m => m.PROBLEMES_LOCAUX);
// Problèmes résolus et vus sur l'appareil : mêmes clés que SOLVED_KEY et VUS_KEY de Puzzles.tsx (vérifié par ecrans.test.ts),
// recopiée ici pour que l'accueil n'embarque pas l'écran des problèmes.
const SOLVED_KEY = 'go.problemes.v1';
const VUS_KEY = 'go.problemes.vus.v1';

// Komi : 6,5 (à deux), ou celui de l'équilibrage contre l'ordi (#160 : 0,5 pour les 3 premières parties).
// Paramètre de test `?komi=` : il remplace le komi du comptage (l'ordi, lui, garde celui de l'équilibrage). Il ne sert
// qu'aux tests de bout en bout et n'est lu que dans un build de test (VITE_E2E, voir playwright.config.ts).
const KOMI_TEST = import.meta.env.VITE_E2E && typeof location !== 'undefined' ? komiDepuisUrl(location.search, NaN) : NaN;
const komiCompte = (k: number) => (Number.isNaN(KOMI_TEST) ? k : KOMI_TEST);

// #454 : leçons d'essai des grands plateaux (content/lessons.essai.js), hors du chemin. `?lecon-essai=13` ou `=19` les ouvre,
// seulement dans un build de test ou de développement : en production, ce code et le contenu d'essai disparaissent.
const LECON_ESSAI = (import.meta.env.VITE_E2E || import.meta.env.DEV) && typeof location !== 'undefined' ? new URLSearchParams(location.search).get('lecon-essai') : null;

type Tab = Onglet;

// Go du jour (issue #75) : un lien partagé `?go-du-jour=N` ouvre directement le défi, sans compte.
// Lu une fois au chargement ; le paramètre est ensuite retiré de l'adresse, pour qu'un rechargement ne compte pas
// une deuxième arrivée : `arrivee_par_partage` part donc une seule fois par session.
const LIEN_DU_JOUR = typeof location !== 'undefined' ? numeroDuLien(location.search) : null;
const VERSION_DU_LIEN = LIEN_DU_JOUR !== null ? versionDuLien(location.search) : undefined;
// #285 : l'ami arrivé par le lien n'a jamais joué sur cet appareil. Lu au chargement, avant que le problème n'écrive rien.
const NOUVEAU_PAR_LIEN = LIEN_DU_JOUR !== null
  && jamaisJoue([PARTIES_KEY, LESSONS_KEY, SOLVED_KEY, VUS_KEY, SERIE_KEY, PLACEMENT_KEY].map(k => readLocal<unknown>(k, null)));
let arriveeEnvoyee = false;
function noterArrivee() {
  if (LIEN_DU_JOUR === null || arriveeEnvoyee) return;
  arriveeEnvoyee = true;
  track(EVENTS.arriveeParPartage, proprietesArrivee(LIEN_DU_JOUR, numeroDuJour(new Date()), langue(), NOUVEAU_PAR_LIEN));
  try {
    const url = new URL(location.href);
    url.searchParams.delete(PARAM);
    url.searchParams.delete(PARAM_COURT);
    url.searchParams.delete(PARAM_NIVEAU);
    history.replaceState(history.state, '', url.pathname + url.search + url.hash);
  } catch { /* adresse inchangée : sans conséquence */ }
}

// Rappel quotidien (issue #36) : la notification touchée ouvre `/?rappel=1` (public/sw.js). Lu une fois au chargement :
// `rappel_ouvert` part, le paramètre est retiré, le Go du jour d'aujourd'hui s'ouvre.
const ARRIVEE_RAPPEL = typeof location !== 'undefined' && estArriveeRappel(location.search);
let rappelNote = false;
function noterRappelOuvert() {
  if (!ARRIVEE_RAPPEL || rappelNote) return;
  rappelNote = true;
  const e = etatRappel();
  track(EVENTS.rappelOuvert, { moment_jour: e.actif ? e.moment : null });
  try {
    const url = new URL(location.href);
    url.searchParams.delete('rappel');
    history.replaceState(history.state, '', url.pathname + url.search + url.hash);
  } catch { /* adresse inchangée : sans conséquence */ }
}

// « À toi de jouer » (issue #699) : la notification d'une partie lente touchée ouvre `/?tour=<identifiant de la partie>`
// (public/sw.js). Lu une fois au chargement ; l'effet plus bas ouvre la partie dès que la session est connue.
const ARRIVEE_TOUR = typeof location !== 'undefined' ? partieDeNotification(location.search) : null;

// Défi par lien (issue #81) : `#defi=JETON` ouvre la partie proposée par un ami, sans compte. Le jeton est lu et retiré
// de l'adresse par src/app/adresseDefi.ts, avant la mesure et tout événement (constat E14).
const LIEN_DEFI = JETON_AU_CHARGEMENT;

// Partie partagée (#364) : `#partie=JETON` ouvre la revue en lecture seule, sans compte. Le jeton est lu et retiré de
// l'adresse par src/app/adressePartie.ts. L'ami qui n'a jamais joué sur cet appareil (lu au chargement) a une seule
// action : « Joue ta première partie ».
const NOUVEAU_PAR_PARTIE = PARTIE_AU_CHARGEMENT !== null
  && jamaisJoue([PARTIES_KEY, LESSONS_KEY, SOLVED_KEY, VUS_KEY, SERIE_KEY, PLACEMENT_KEY].map(k => readLocal<unknown>(k, null)));

// « Continuer avec Google / Apple / Facebook » (#354, #411) : au retour (même onglet), la note d'aller-retour dit où
// reprendre (écran « Crée ton compte » et son action, défi ouvert par lien, ou Profil) et ce qui était tenté. Lue puis
// effacée une seule fois. La session elle-même est lue dans l'adresse par Supabase (`detectSessionInUrl`).
const RETOUR_GOOGLE = typeof location !== 'undefined' ? prendreRetour() : null;
// Erreur dans l'adresse seulement si la page revient d'un fournisseur : un lien magique expiré porte aussi `#error=…`.
const ERREUR_GOOGLE = RETOUR_GOOGLE && typeof location !== 'undefined' ? incidentRetour(location.hash, location.search) : null;
if (RETOUR_GOOGLE) {
  const fournisseur = RETOUR_GOOGLE.fournisseur ?? 'google';
  const action = RETOUR_GOOGLE.action ?? 'connexion';
  // Échec : l'écran de compte (ou Mon compte, pour un ajout) le dit. Ajout réussi : Mon compte le confirme.
  if (ERREUR_GOOGLE || action === 'ajout') annoncer({ incident: ERREUR_GOOGLE, fournisseur, action });
  if (ERREUR_GOOGLE) {
    try { history.replaceState(history.state, '', location.pathname); } catch { /* adresse inchangée */ }
  } else if (action !== 'ajout') noterConnexionPar(fournisseur);
}
const RAISONS: readonly Raison[] = ['lecons', 'problemes', 'placement', 'import', 'defi', 'en_ligne', 'serie'];
const ECRAN_COMPTE_AU_RETOUR = RETOUR_GOOGLE?.raison && (RAISONS as readonly string[]).includes(RETOUR_GOOGLE.raison)
  ? { raison: RETOUR_GOOGLE.raison as Raison, reprise: RETOUR_GOOGLE.reprise as Reprise | null } : null;
const DEFI_AU_RETOUR = LIEN_DEFI === null && RETOUR_GOOGLE?.defi ? RETOUR_GOOGLE.defi : null;
// #583 : la case des conditions était cochée avant de partir chez le fournisseur : l'accord est à garder (une fois).
let accordAuRetour = !!RETOUR_GOOGLE?.conditions && !ERREUR_GOOGLE;

// Politique de confidentialité publique (#354) : `/confidentialite` ouvre la page « Conditions et confidentialité »
// (Google la demande pour son écran de consentement). Réécriture vers l'app : vercel.json.
const PAGE_CONFIDENTIALITE = typeof location !== 'undefined' && /^\/confidentialite\/?$/.test(location.pathname);

// #688 (N8) : l'adresse de l'écran (src/app/adresses.ts), lue au chargement : un rechargement ou un lien rouvre le même
// écran. Un lien d'avant (Go du jour, rappel, défi, partie partagée, retour d'un fournisseur, politique) garde la main.
const ADRESSE = typeof location !== 'undefined' && !PAGE_CONFIDENTIALITE && !RETOUR_GOOGLE && LIEN_DU_JOUR === null && !ARRIVEE_RAPPEL
  && LIEN_DEFI === null && PARTIE_AU_CHARGEMENT === null ? lireAdresse(location.pathname, THEMES) : null;
const LECON_DE_L_ADRESSE = ADRESSE?.lecon && LESSONS.some(l => l.id === ADRESSE.lecon) ? ADRESSE.lecon : null;

/** Écran du défi par lien : liste et création, arrivée par le lien (avec le pseudo de qui invite), ou partie. */
type VueDefi = { vue: 'liste' } | { vue: 'arrivee'; jeton: string; inviteur: string | null } | { vue: 'partie'; id: string };

/** Ce que le joueur voulait faire quand l'écran « Crée ton compte » s'est ouvert : repris dès que son compte est complet. */
type Reprise = { quoi: 'ordi'; contre: OpponentId } | { quoi: 'deux' } | { quoi: 'guidee' } | { quoi: 'lecon'; id: string }
  | { quoi: 'defis' } | { quoi: 'placement' } | { quoi: 'importer' } | { quoi: 'problemes' } | { quoi: 'amis' } | { quoi: 'direct' };

/**
 * #640 (N4, A3, A6, A10) : écran posé par-dessus un autre onglet. `onglet` : celui d'où l'on vient (il reste allumé dans
 * la barre du bas) ; `maison` : l'onglet où vit l'écran posé ; `el` : l'écran d'origine, gardé monté et caché, retrouvé
 * tel quel à la sortie (défilement `y` et focus `f` compris) ; `rendre` : ce qu'il faut remettre pour le revoir (écran de compte).
 */
interface Pose { onglet: Tab; maison: Tab; el: ReactNode; y: number; f: Element | null; rendre?: () => void; a?: boolean; t?: string | null }

/** Réglages de la file d'attente du direct (#360, #436). */
interface DemandeDirect { taille: 9 | 13 | 19; cadence: 'rapide' | 'normale' | 'lente'; regles: 'japanese' | 'chinese' }
/**
 * #436 : partie contre l'IA en attendant un humain. Le joueur reste dans la file (`veille`) ; l'IA garde son nom.
 * `contre` : l'IA de l'échelle la plus proche de sa cote ; `depuis` : début de l'attente.
 */
interface Repli { contre: OpponentId; demande: DemandeDirect; depuis: number; veille: boolean }

export function App() {
  const [tab, setTab] = useState<Tab>(ADRESSE ? ADRESSE.onglet : PAGE_CONFIDENTIALITE || (RETOUR_GOOGLE?.profil && !ECRAN_COMPTE_AU_RETOUR && !DEFI_AU_RETOUR) ? 'profil'
    : LIEN_DU_JOUR !== null || ARRIVEE_RAPPEL ? 'problemes' : 'jouer');
  // #640 : écrans posés par-dessus (le dernier en haut) ; l'écran affiché, pour le garder sous le suivant.
  const [poses, setPoses] = useState<Pose[]>([]);
  const ecran = useRef<ReactNode>(null);
  const defiler = useRef<Pose | null>(null);
  // #685 (N3, A8) : défilement laissé par chaque onglet quitté (Apprendre, Problèmes, Profil), retrouvé au retour, et
  // défilement à poser après un changement d'onglet. Ce que `go` lit au moment de l'appel (écrit à chaque rendu).
  const defilements = useRef<Partial<Record<Tab, number>>>({});
  const defilerOnglet = useRef<number | null>(null);
  const vif = useRef<{ tab: Tab; poses: Pose[]; plein: boolean }>({ tab: 'jouer', poses: [], plein: false });
  const [duJourOuvert, setDuJourOuvert] = useState(false);
  // #646 : un problème ou une course ouverts dans Problèmes (plein écran, sans barre du bas).
  const [activitePb, setActivitePb] = useState(false);
  // #646 : Go du jour posé par-dessus l'accueil : sa pose se ferme quand le problème, vu ouvert, se ferme.
  const pbVu = useRef(false);
  if (activitePb) pbVu.current = true;
  // #285 : après le Go du jour ouvert par le lien, une seule action pour qui n'a jamais joué : la leçon 1.
  const [versLecon1, setVersLecon1] = useState(NOUVEAU_PAR_LIEN);
  useEffect(noterArrivee, []);
  useEffect(noterRappelOuvert, []);
  const [settings, set] = useSettings();
  const [playing, setPlaying] = useState<false | 'ordi' | 'deux' | 'guidee'>(false);
  const [adversaire, setAdversaire] = useStored<OpponentId>('go.adversaire.v1', 'pomme');
  const [lessonId, setLessonId] = useState<string | null>(LECON_DE_L_ADRESSE);
  const [leconEssai, setLeconEssai] = useState<Lesson | null>(null);
  // #524 : partie de découverte ouverte (Apprendre, modes de l'accueil), et d'où ; 'intro' (#523) : après l'introduction des règles, sa fin ramène à l'accueil.
  const [decouverte, setDecouverte] = useState<false | OrigineDecouverte>(false);
  // #590 : page d'un thème ouverte depuis « Par thème » d'Apprendre ; leçons et série du thème y ramènent.
  const [themeVu, setThemeVu] = useState<Theme | null>((ADRESSE?.theme as Theme | undefined) ?? null);
  // #652 (A13) : détail « Jouer avec Mochi » ouvert depuis le sommaire d'Apprendre ; la découverte et la guidée y ramènent.
  const [avecMochi, setAvecMochi] = useState(!!ADRESSE?.avecMochi);
  // #685 (N3) : Ouvertures ouvertes depuis le sommaire d'Apprendre ; gardées quand on change d'onglet.
  const [ouverturesVu, setOuverturesVu] = useState(!!ADRESSE?.ouvertures);
  // #688 : problème à ouvrir au chargement (`/problemes/<id>`), une fois ; problème ouvert, pour l'adresse.
  const [pbAOuvrir, setPbAOuvrir] = useState(ADRESSE?.probleme ?? null);
  const [pbOuvert, setPbOuvert] = useState<string | null>(null);
  const surProbleme = useCallback((id: string | null) => { setPbOuvert(id); setPbAOuvrir(null); }, []);
  useEffect(() => {
    if (!(import.meta.env.VITE_E2E || import.meta.env.DEV) || !LECON_ESSAI) return;
    void import('../../content/lessons.essai.js').then(m => {
      const l = (m.LECONS_ESSAI as unknown as Lesson[]).find(x => x.id === `essai-${LECON_ESSAI}`);
      if (l) { setLeconEssai(l); setTab('apprendre'); }
    });
  }, []);
  // Aide ouverte (#362) : la feuille se pose par-dessus l'écran, qui reste monté (partie et leçon intactes).
  const [aide, setAide] = useState<(Ouverture & { n: number }) | null>(null);
  useEffect(() => ecouterAide(o => {
    setAide(a => ({ ...o, n: (a?.n ?? 0) + 1 }));
    track(EVENTS.aideOuverte, { fiche: o.fiche, mot: o.mot ?? null, depuis: o.depuis });
  }), []);
  // Raccourci « ? » (clavier, lecteur d'écran) : l'aide depuis n'importe quel écran, partie comprise ; dans une leçon, sur son mot.
  const aideOuverte = aide !== null;
  useEffect(() => {
    if (aideOuverte) return;
    const f = (e: KeyboardEvent) => {
      if (!estRaccourciAide(e)) return;
      e.preventDefault();
      ouvrirAide({ ...(lessonId ? ficheDeLecon(lessonId) : { fiche: 'regles' }), depuis: 'clavier' });
    };
    window.addEventListener('keydown', f);
    return () => window.removeEventListener('keydown', f);
  }, [aideOuverte, lessonId]);
  // Série de 3 problèmes ouverte depuis la fin d'une leçon (#200), figée à l'ouverture.
  const [serie3, setSerie3] = useState<Puzzle[] | null>(null);
  // Client Supabase chargé à la demande (#401) : undefined pendant le chargement, null sans comptes.
  // `COMPTES` dit, sans attendre le client, si les comptes existent (lien « Défier un ami », essai sans compte).
  const client = useSupabase();
  const supabase = client ?? null;
  const session = useSession(client);
  // Une session anonyme (ouverte pour un défi, #81) compte comme « pas de compte » : ni synchronisation, ni cote, ni série serveur.
  const compteId = compteDe(session);
  // #355, #411 : une session sans compte est passée à un compte existant (code, Google, Apple, Facebook) avec un code de
  // rattachement tiré avant de partir : ses parties et défis passent à ce compte. Module chargé seulement dans ce cas.
  useEffect(() => {
    if (!compteId || !client || !aRattacher()) return;
    // #474 : code gardé jusqu'au succès ; module introuvable (hors ligne) : on réessaiera au prochain chargement.
    void import('../data/rattachement').then(m => m.rattacherCodeGarde(client)).catch(() => null);
  }, [compteId, client]);
  const [defi, setDefi] = useState<VueDefi | null>(LIEN_DEFI !== null ? { vue: 'arrivee', jeton: LIEN_DEFI, inviteur: INVITEUR_AU_CHARGEMENT }
    : DEFI_AU_RETOUR ? { vue: 'arrivee', ...DEFI_AU_RETOUR } : null);
  // #364 : partie partagée ouverte par un lien (jeton), au-dessus de l'accueil ; `null` sinon.
  const [partagee, setPartagee] = useState<string | null>(PARTIE_AU_CHARGEMENT);
  const [nouveauPartagee, setNouveauPartagee] = useState(NOUVEAU_PAR_PARTIE);
  // #449 : copie d'une étude partagée ouverte ; la fenêtre de consentement attend la sortie de l'écran d'étude.
  const [etudeRecue, setEtudeRecue] = useState(false);
  // « Un humain, maintenant » (#360) : partie en direct, du choix au bilan (écran src/app/Direct.tsx).
  const [direct, setDirect] = useState(false);
  // #465 : le direct passe en plein écran seulement pour la partie elle-même (et son bilan) ; le choix et l'attente
  // gardent l'en-tête et la barre du bas, comme les parties lentes. Écrit par l'écran du direct (`onPlein`).
  const [directPlein, setDirectPlein] = useState(false);
  // #436 : partie en direct rejointe depuis la partie contre l'IA (ouverte tout de suite par l'écran du direct).
  const [directRejoint, setDirectRejoint] = useState<{ id: string; demande: DemandeDirect } | null>(null);
  const [repli, setRepli] = useState<Repli | null>(null);
  // #440 : parties lentes classées (écran src/app/Lentes.tsx ; la partie se joue dans l'écran du défi).
  const [lente, setLente] = useState(false);
  const { progress, state: syncState, record } = useLessonProgress(supabase, compteId);
  // Lien de défi ouvert alors que l'app est déjà ouverte (même onglet) : on part vers l'arrivée.
  useEffect(() => ecouterJetonDefi((jeton, inviteur) => {
    setPoses([]); setTab('jouer'); setPlaying(false); setLessonId(null); setEcranCompte(null); setDirect(false); setLente(false); setPartagee(null); setDefi({ vue: 'arrivee', jeton, inviteur }); window.scrollTo({ top: 0 });
  }), []);
  // Lien de partie partagée ouvert alors que l'app est déjà ouverte (#364).
  useEffect(() => ecouterJetonPartie(jeton => {
    setPoses([]); setTab('jouer'); setPlaying(false); setLessonId(null); setEcranCompte(null); setDirect(false); setLente(false); setDefi(null); setNouveauPartagee(false); setPartagee(jeton); window.scrollTo({ top: 0 });
  }), []);
  const done = LESSONS.filter(l => (progress[l.id] ?? 0) >= l.steps.length).length;
  const lesson = LESSONS.find(l => l.id === lessonId);
  const [parties, setParties] = useStored<Parties>(PARTIES_KEY, { n: 0 });
  const [introVue, setIntroVue] = useStored<boolean>(INTRO_KEY, false);
  // Partie guidée (#79) : cran de force où Mochi s'est arrêté ; `null` avant la première partie guidée.
  const [cranGuide, setCranGuide] = useStored<number | null>('go.guidee.v1', null);
  const [departGuide, setDepartGuide] = useState(CRAN_DEPART);
  // Objet stable : l'écran de partie relance le tour de l'ordi quand son adversaire change.
  const mochiGuide = useMemo(() => niveauGuide(departGuide), [departGuide]);
  const [intro, setIntro] = useState(false); // bulle « but du jeu » au-dessus du plateau
  // Équilibrage de la partie contre l'ordi en cours (#160) et son annonce du komi par Mochi.
  const [reglage, setReglage] = useState<Equilibrage & { annonce: string | null }>({ komi: KOMI_NORMAL, avantage: true, annonce: null });
  // #613 : feuille de lancement ouverte (l'ordi, à deux) : taille, adversaire, réglages, puis « Jouer ».
  const [lancement, setLancement] = useState<Lancement | null>(null);
  // #528 : réglages avancés (handicap, komi, comptage) choisis dans la feuille de lancement ; ceux de la partie en cours,
  // et la partie interrompue à reprendre (SGF et taille).
  const [reglagesPartieBrut, setReglagesPartie] = useStored<unknown>(REGLAGES_PARTIE_KEY, null);
  const reglagesPartie = lireReglagesPartie(reglagesPartieBrut);
  const [handicapExplique, setHandicapExplique] = useStored<boolean>(HANDICAP_KEY, false);
  const [partieReglee, setPartieReglee] = useState<{ regles: Rules; handicap: number; reprise?: string; taille?: 9 | 13 | 19 }>({ regles: 'japanese', handicap: 0 });
  const [bilanBrut, setBilan] = useStored<Bilan>(BILAN_KEY, {});
  const bilan = lireBilan(bilanBrut);
  // Un adversaire verrouillé (choisi avant l'arrivée des verrous) laisse place à celui qu'il faut battre d'abord.
  // « Je sais déjà jouer » (#283) : résultat du placement ; il ouvre l'échelle jusqu'à l'adversaire conseillé.
  const [placementBrut, setPlacementBrut] = useStored<unknown>(PLACEMENT_KEY, null);
  const placement = lirePlacement(placementBrut);
  const [enPlacement, setEnPlacement] = useState(false);
  // #469 : séance « Révisions du jour » ouverte, et éléments dus (recomptés après chaque essai et à chaque écran).
  const [seanceRevisions, setSeanceRevisions] = useState(false);
  // #653 : la séance « Rejouer tes erreurs », posée sur Jouer depuis l'accueil, a été vue : sa fin défait la pose.
  if (seanceRevisions) pbVu.current = true;
  const [cleRevisions, setCleRevisions] = useState(0);
  useEffect(() => {
    const f = () => setCleRevisions(n => n + 1);
    window.addEventListener(EVENEMENT_REVISIONS, f);
    return () => window.removeEventListener(EVENEMENT_REVISIONS, f);
  }, []);
  const revisionsDues = useMemo(() => compterDus(readLocal<unknown>(ERREURS_KEY, []), readLocal<unknown>(REVISIONS_KEY, null), new Date()),
    // eslint-disable-next-line react-hooks/exhaustive-deps -- relecture voulue après un essai (événement) et à chaque écran
    [cleRevisions, tab, seanceRevisions]);
  const ouverts = ouvertsApresPlacement(OPPONENTS, placement, OUVERTS_D_OFFICE);
  // #436 : pendant le repli, l'IA proposée par Mochi (la plus proche de la cote), même si l'échelle ne l'a pas encore ouverte.
  const advRepli = repli ? OPPONENTS.find(o => o.id === repli.contre) : undefined;
  const adv = advRepli ?? adversaireOuvert(OPPONENTS, bilan, adversaire, ouverts);
  // #528 : partie interrompue contre l'ordi, relue à chaque retour à l'accueil ; proposée si son adversaire est toujours ouvert.
  const partieEnCours = useMemo(() => {
    const p = lirePartieEnCoursAppareil(OPPONENTS.map(o => o.id));
    return p && adversaireOuvert(OPPONENTS, bilan, p.adversaire, ouverts).id === p.adversaire ? p : null;
  }, [playing, tab]); // eslint-disable-line react-hooks/exhaustive-deps -- relue quand on revient à l'accueil
  const cartes = echelle(OPPONENTS, bilan, ouverts).map(e => ({ id: e.adv.id, nom: e.adv.nom, rang: e.adv.rang, battu: e.battu, ouvert: e.ouvert, requis: e.requis?.nom }));
  const serieServeur = useSerie(supabase, compteId);
  // Série protégée (issue #76) : les jours manqués consomment un gel dès l'ouverture, avant que Problèmes lise la série.
  const [annonceGel, setAnnonceGel] = useState(() => reconcilierAppareil(new Date()));
  // Rien de gagné ne se perd (issue #212) : série perdue constatée juste après les gels, annoncée une fois par Mochi.
  // Retour après une absence (#213) : mesuré au premier passage du jour, gardé toute la journée.
  const [absence] = useState(() => {
    const v = visiter(lireVisite(readLocal<unknown>(VISITE_KEY, null)), numeroDuJour(new Date()));
    writeLocal(VISITE_KEY, v);
    return v.absence;
  });
  const [retourSerie, setRetourSerie] = useState(() => { const p = constaterPerteAppareil(new Date()); return annoncerPerte(p) ? messagePerte(p) : null; });
  // Joueur connecté : les gels du serveur ; sinon ceux de l'appareil (issue #76).
  const gelsServeur = useGelsServeur(supabase, compteId);
  const gels = gelsServeur ?? lireReserveAppareil().gels;
  // Série dès le jour 1, avec ou sans compte (issue #161) : l'appareil sans compte, la plus longue des deux sinon.
  const serie = serieAffichee(compteId ? serieServeur : null, readLocal<Serie | null>(SERIE_KEY, null), numeroDuJour(new Date()));
  // Record : celui de l'appareil, ou la série affichée (celle du serveur si connecté) si elle le dépasse (#212).
  const recordSerie = Math.max(lireRecordAppareil().record, serie);
  useEffect(() => { noterRecordAppareil(serie); }, [serie]);
  const [resultat, setResultat] = useState<null | { issue: Issue; stats: StatsPartie }>(null); // fin de la partie en cours contre l'ordi
  const [partie, setPartie] = useState(0); // change à chaque partie pour repartir d'un plateau vide
  // #236 (N2) : une partie en cours est un exercice ; l'XP et la fête de niveau attendent l'écran de fin.
  const [partieFinie, setPartieFinie] = useState(false);
  useExercice(tab === 'jouer' && !!playing && !partieFinie);
  const numeroJour = numeroDuJour(new Date());
  const duJour = problemeDuJour(numeroJour, versionAppareil(numeroJour));
  const duJourFait = goDuJourFaitAppareil(numeroJour);
  // #309 : « Rejouer » seulement après une partie finie contre cet adversaire.
  // Accueil v3 : un bilan contre l'ordi (appareil d'avant le compteur de parties, ou compteur abîmé) suffit à dire
  // qu'il a déjà joué : pas d'accueil « premier lancement » pour lui.
  // #757 : partie de découverte finie : l'accueil ne propose plus « ta première partie » ni la leçon des libertés, déjà vue.
  const decouverteFinie = etatDecouverte(readLocal<unknown>(DECOUVERTE_KEY, null)) === 'finie';
  const nbParties = Math.max(parties.n, Object.keys(bilan).length > 0 ? 1 : 0);
  /** Découverte finie, aucune vraie partie : un seul prochain pas, la partie contre l'ordi (ni Go du jour ni leçon). */
  const unSeulPas = decouverteFinie && nbParties === 0;
  const home = accueil({ ...parties, n: nbParties }, done, { ...adv, fini: dejaAffronte(bilan, adv.id) }, settings.size, { numero: numeroJour, absence, duJourFait, titreDuJour: duJour?.title, serie }, decouverteFinie);
  // #695 : joueurs en ligne, relus à chaque retour à l'accueil ; inconnu (null) : moins que le seuil, l'ordi reste principal.
  const nbEnLigne = useJoueursEnLigne(COMPTES ? supabase : null, tab === 'jouer' && !playing);
  // #487 : tout premier lancement et aucune pierre posée (partie, leçon, problème, placement) : accueil épuré.
  const reperePierre = useSyncExternalStore(abonnerPierre, lireRepere, () => false);
  const epure = accueilEpure({ nouveau: home.nouveau,
    pierre: !home.nouveau || pierreDejaPosee(reperePierre, [LESSONS_KEY, SOLVED_KEY, VUS_KEY, SERIE_KEY, PLACEMENT_KEY].map(k => readLocal<unknown>(k, null))) });
  // #523 : « Tu connais le go ? », sur l'accueil épuré, tant qu'elle n'a pas de réponse (« Plus tard » : la session seulement).
  const [reponseGoBrute, setReponseGo] = useStored<unknown>(CONNAIT_GO_KEY, null);
  const [plusTardGo, setPlusTardGo] = useState(false);
  const questionGo = doitDemander({ epure, reponse: lireReponse(reponseGoBrute), plusTard: plusTardGo });
  // Introduction des règles ouverte (« Jamais joué », « Un peu », « Revoir les règles »), par-dessus l'onglet courant.
  const [introRegles, setIntroRegles] = useState<{ version: VersionIntro; depuis: DepuisIntro } | null>(null);
  useEffect(() => { if (questionGo) prechargerIntro(); }, [questionGo]);
  // #U5 : la flamme est pleine dès que la série est gardée aujourd'hui, par le Go du jour ou par une leçon, une révision, une partie.
  const gardee = duJourFait || serieGardeeAppareil(numeroJour);
  const flamme = etatFlamme(serie, gardee);
  // #308 : après le placement, la carte « Leçon » suit le chapitre conseillé.
  const leconConseillee = leconDeLAccueil(LESSONS, CHAPITRES, decouverteFinie ? { ...progress, l1: Infinity } : progress, placement);
  // Notifications dans l'app (#367) : ce qui t'attend (défis où c'est ton tour, série, Go du jour, leçon en cours).
  // Calcul chargé après le premier écran (useAFaire.ts). Défis relus à chaque changement d'écran ; pas pendant une
  // partie (l'écran du défi suit déjà la sienne en temps réel). Rien au tout premier lancement, sauf un ami qui attend.
  // Profil (issue #50) : sous-vue ouverte, et fenêtre de consentement fermée avec Échap pendant cette session.
  const [vueProfil, setVueProfil] = useState<VueProfil>(PAGE_CONFIDENTIALITE ? 'conditions'
    : RETOUR_GOOGLE?.profil && !ECRAN_COMPTE_AU_RETOUR && !DEFI_AU_RETOUR ? 'compte' : (ADRESSE?.rubrique as VueProfil | undefined) ?? 'menu');
  // #359 : demandes d'ami reçues (`mes_amis()`), lues avec « À faire » (#584) : pastille du Profil et « À faire ».
  const { defis: aJouerEnLigne, elements: aFaire, pastilles, rappelGoDuJour, recherche: rechercheLente, demandesAmis, relire: relireAFaire } = useAFaire(supabase, session?.user.id,
    `${tab}|${vueProfil}|${defi?.vue ?? ''}|${enPlacement}|${lessonId ?? ''}|${lente}`, !playing && defi?.vue !== 'partie', {
      // #365 : série masquée, pas de « Garde ta série » (le Go du jour reste proposé, calmement).
      premier: home.nouveau, serie: settings.serieVisible ? serie : 0, duJourFait, goDuJour: duJour ? { numero: numeroJour, titre: duJour.title } : null,
      lecons: LESSONS, progres: progress, amis: !!compteId,
    });
  // #440 : défis d'amis d'un côté (tuile « Un ami »), parties lentes de l'autre (« À toi de jouer (N) », point d'or).
  const defisEnAttente = aJouerEnLigne.filter(x => !x.lente);
  const lentesEnAttente = aJouerEnLigne.filter(x => x.lente);
  const defisAJouer = defisEnAttente.length;
  /**
   * #440 : sort de la file lente (annulation, ou « adversaire trouvé » vu). Si une partie attendait, elle est rendue,
   * et `partie_lente_commencee` est mesurée (une fois : la ligne n'existe plus ensuite).
   */
  // #498 : hors ligne, l'annulation échouait en silence (rejet non géré de `import()`) : message, puis nouvel essai au retour.
  const [quitterEchec, setQuitterEchec] = useState<'hors-ligne' | 'erreur' | null>(null);
  const quitterRecherche = useCallback(async (db: NonNullable<typeof supabase>): Promise<string | null> => {
    const r = rechercheLente;
    const q = await tenterQuitter(() => import('../data/lente').then(m => m.quitterFileLente(db)), () => typeof navigator === 'undefined' || navigator.onLine !== false);
    if (q.etat !== 'fait') { setQuitterEchec(q.etat); return null; }
    setQuitterEchec(null);
    relireAFaire();
    if (!q.partieId) return null;
    if (r) track(EVENTS.partieLenteCommencee, { taille: r.taille, delai_jours: r.delai, attente_h: Math.max(0, Math.round((Date.now() - Date.parse(r.depuis)) / 360_000) / 10) });
    return q.partieId;
  }, [rechercheLente, relireAFaire]);
  /** Depuis l'accueil : annule la recherche, ou ouvre la partie trouvée. */
  const quitterDepuisAccueil = useCallback((db: NonNullable<typeof supabase>) => {
    void quitterRecherche(db).then(id => { if (id) { go('jouer'); setDefi({ vue: 'partie', id }); } });
  }, [quitterRecherche]);
  // Hors ligne : l'annulation est refaite d'elle-même au retour de la connexion.
  useEffect(() => {
    const db = supabase;
    if (quitterEchec !== 'hors-ligne' || !db) return;
    return auRetourEnLigne(() => quitterDepuisAccueil(db));
  }, [quitterEchec, supabase, quitterDepuisAccueil]);
  // En quittant la page publique de la politique, l'adresse redevient celle de l'app.
  // #685 : le Profil garde sa sous-vue quand on change d'onglet ; l'adresse suit l'écran affiché.
  const surConditions = tab === 'profil' && vueProfil === 'conditions';
  useEffect(() => {
    if (!surConditions && /^\/confidentialite\/?$/.test(location.pathname)) {
      try { history.replaceState(history.state, '', '/' + location.search); } catch { /* adresse inchangée */ }
    }
  }, [surConditions]);
  // Installation (#214) : proposée sur l'accueil à partir du 2e retour (jour d'ouverture distinct), une seule fois.
  const [ouverture] = useState(() => noterOuverture(numeroDuJour(new Date())));
  // #437 : compteur anonyme du premier écran (quel que soit l'écran : accueil, lien de défi…), au tout premier lancement.
  // Lu au montage : une partie jouée ensuite ne change pas la réponse. L'envoi attend le premier écran.
  const [nouvelAppareil] = useState(() => parties.n === 0 && ouverture.retours === 0);
  useEffect(() => { compterEtape('premier_ecran', { nouveau: nouvelAppareil }); }, [nouvelAppareil]);
  // #519 : premier geste réel (toucher, clic, touche) : dénominateur humain de l'entonnoir, les robots ne touchent rien.
  useEffect(() => ecouterPremierGeste(nouvelAppareil), [nouvelAppareil]);
  // #236 (N4) : un seul appel secondaire sur l'accueil (annonce de Mochi, carte d'installation ou « À faire »).
  const plateforme = usePlateformeInstallation();
  const [etatInstall] = useState(etatInstallation);
  // #365 : « Montrer la série » éteint, la flamme, les gels et les annonces de série disparaissent ; le calcul continue.
  const serieVisible = settings.serieVisible;
  const annonceAccueil = serieVisible && (annonceGel !== null || retourSerie !== null);
  useEffect(() => { if (annonceAccueil) writeLocal(ANNONCE_DU_JOUR_KEY, numeroJour); }, [annonceAccueil, numeroJour]);
  const [jourAnnonce] = useState(() => lireJourAnnonce(readLocal<unknown>(ANNONCE_DU_JOUR_KEY, null)));
  // #369 : bilan de la semaine passée, lu une fois à l'ouverture (la carte le marque vu dès qu'elle s'affiche).
  const [bilanPasse, setBilanPasse] = useState(() => bilanAMontrer(etatSemaine()));
  // #560 : « Profil de {pseudo} » (pile des profils ouverts), dans l'onglet Profil. Jamais sans compte complet.
  const [joueurVu, setJoueurVu] = useState<JoueurVu | null>(null);
  const appel = appelSecondaire({
    jour: numeroJour, parties: parties.n, duJourFait: gardee, annonce: annonceAccueil, jourAnnonce, semaine: bilanPasse !== null,
    installation: estMomentRetour(ouverture) && doitProposer({ plateforme, etat: etatInstall, moment: 'retour', enPartie: false }),
  });
  const [accordIgnore, setAccordIgnore] = useState(false);
  const consent = useConsentement();
  // #343 : compte obligatoire avec pseudo. `clePseudo` relit le profil après le choix du pseudo.
  const [clePseudo, setClePseudo] = useState(0);
  const [pseudoChoisi, setPseudoChoisi] = useState<{ id: string; pseudo: string } | null>(null);
  const profil = useProfil(supabase, clePseudo);
  const pseudoLu = usePseudo(supabase, compteId, clePseudo);
  const pseudo = pseudoChoisi && pseudoChoisi.id === compteId ? pseudoChoisi.pseudo : pseudoLu;
  const etat: EtatCompte = etatCompte(session === undefined ? undefined : session ? { anonyme: estAnonyme(session) } : null, pseudo);
  // Essai sans compte : parties terminées sur l'appareil (bilan d'avant #343 compris).
  const [essaiBrut, setEssai] = useStored<unknown>(ESSAI_KEY, { terminees: 0 });
  const essai = lireEssai(essaiBrut);
  const terminees = partiesTerminees(essai, bilan);
  const [ecranCompte, setEcranCompte] = useState<{ raison: Raison; reprise: Reprise | null } | null>(ECRAN_COMPTE_AU_RETOUR);
  // #583 : preuve de l'accord aux conditions (src/app/preuveConditions.ts, chargé à la demande), vérifiée à chaque
  // ouverture connectée. `demander` : la case est remontrée une fois ; le jeu en ligne reste fermé tant qu'elle ne l'est pas.
  const [accord, setAccord] = useState<string>();
  const [voirAccord, setVoirAccord] = useState<Reprise | true | null>(null);
  useEffect(() => {
    if (!client || !compteId) return;
    let vivant = true;
    const auRetour = accordAuRetour;
    accordAuRetour = false;
    import('./preuveConditions').then(m => m.verifierPreuve(client, compteId, auRetour)).then(e => {
      if (vivant) { setAccord(e); if (e === 'demander') setVoirAccord(true); }
    }, () => {});
    return () => { vivant = false; };
  }, [client, compteId]);

  /**
   * Garde de l'essai (#343) : vrai si le joueur peut faire `a`. Sinon, l'écran « Crée ton compte » s'ouvre, et
   * `reprise` sera faite dès que le compte est complet (e-mail vérifié et pseudo choisi).
   */
  function garde(a: Acces, reprise: Reprise | null = null): boolean {
    if (accord === 'demander' && etat === 'complet' && (a.quoi === 'en_ligne' || a.quoi === 'defi')) { setVoirAccord(reprise ?? true); return false; }
    const d = decider(a, etat, COMPTES);
    if (d.ok) return true;
    if (!COMPTES) return false;
    void chargerSupabase();
    track(EVENTS.essaiLimiteAtteinte, { raison: d.raison, parties: terminees });
    compterEtape('limite_essai');
    setEcranCompte({ raison: d.raison, reprise });
    window.scrollTo({ top: 0 });
    return false;
  }

  /** #604 (A9) : « Créer mon compte » de Problèmes ouvre l'écran de compte, comme partout ; sans comptes, le Profil. */
  function ouvrirCompte() {
    if (!COMPTES) { go('profil'); return; }
    void chargerSupabase();
    setEcranCompte({ raison: 'serie', reprise: null });
    window.scrollTo({ top: 0 });
  }

  /**
   * #640 (N4) : ouvre un écran de l'onglet `maison` par-dessus l'écran affiché, sans changer l'onglet allumé (A3, A10) ;
   * sa sortie y ramène (A6). À appeler avant de poser l'état de l'écran ouvert. Même onglet : rien à faire, sauf pour une
   * activité (`a`, #646 : plein écran) hors d'une autre : l'écran d'origine n'est pas gardé (un seul écran du même onglet
   * à la fois), mais sa sortie le retrouve à la même place, focus sur ce qui l'a ouverte (retrouvé par son texte).
   * Un onglet déjà sous la pile : on y revient d'abord, comme par la barre du bas.
   */
  function par(maison: Tab, rendre?: () => void, a?: boolean) {
    if (maison === tab && !rendre && (!a || activite)) return;
    if (maison !== tab && poses.some(p => p.onglet === maison)) { go(maison); return; }
    const f = document.activeElement, a2 = maison === tab;
    if (!a2) delete defilements.current[maison]; // #685 : l'écran posé ne reprend pas le défilement gardé par sa maison
    pbVu.current = false;
    setPoses([...poses, { onglet: tab, maison, el: a2 ? null : ecran.current, y: window.scrollY, f, t: f?.textContent, rendre, a: a2 }]); setTab(maison);
  }

  /** « Conditions et confidentialité » par-dessus l'écran (compte, accord, consentement) ; « ‹ » y ramène. */
  function ouvrirConditions(rendre?: () => void) {
    par('profil', rendre); setVueProfil('conditions'); window.scrollTo({ top: 0 });
  }

  /** Ouvre une leçon, si l'essai le permet (leçons 1 à 3 sans compte). Hors d'Apprendre, par-dessus l'écran (#640). */
  /** #343 : vrai si la leçon de ce rang (0 = leçon 1) demande un compte (carte de la prochaine leçon, page d'un thème). */
  const compteRequisLecon = (rang: number) => !decider({ quoi: 'lecon', rang }, etat, COMPTES).ok;

  function ouvrirLecon(id: string) {
    const rang = LESSONS.findIndex(l => l.id === id);
    if (!garde({ quoi: 'lecon', rang: rang < 0 ? 0 : rang }, { quoi: 'lecon', id })) return;
    par('apprendre', undefined, true); setLessonId(id); window.scrollTo({ top: 0 });
  }

  /**
   * #524 : partie de découverte, libre comme les premières leçons (aucun compte demandé). Seule porte vers elle, depuis
   * Apprendre (fin de « Les bases », sa maison) et la fin de l'introduction des règles (#523, `apresIntro` : « Jouer avec
   * Mochi », « Partie de découverte avec Mochi »). #647 (F1) : elle a quitté l'accueil. Sa fin ramène là où l'on était.
   */
  function ouvrirDecouverte(apresIntro = false) {
    par(tab, undefined, true); setPlaying(false); setLessonId(null); setSerie3(null); setEnPlacement(false); setSeanceRevisions(false); setIntroRegles(null);
    setDecouverte(apresIntro ? 'intro' : 'chemin'); window.scrollTo({ top: 0 });
  }

  /** #653 : « Rejouer tes erreurs », dans Problèmes ; depuis la tuile de l'accueil, posée par-dessus Jouer (A3). */
  function ouvrirErreurs() {
    par('problemes'); setSeanceRevisions(true); window.scrollTo({ top: 0 });
  }

  function ouvrirPlacement() {
    if (!garde({ quoi: 'placement' }, { quoi: 'placement' })) return;
    track(EVENTS.placementCommence, { refait: placement !== null });
    par('jouer', undefined, true); setEnPlacement(true); setPlaying(false);
    window.scrollTo({ top: 0 });
  }

  /**
   * Leçons conseillées après le placement : la première leçon pas encore faite du chapitre ; la leçon 1 si tout est raté.
   * #640 : la leçon se pose sur le bilan du placement, qu'elle retrouve à la sortie.
   */
  function ouvrirLeconsConseillees(kyu: number | null) {
    const chapitre = CHAPITRES[chapitreConseille(kyu, CHAPITRES.length)];
    const l = kyu === null ? LESSONS[0] : chapitre?.lecons.find(x => (progress[x.id] ?? 0) < x.steps.length) ?? chapitre?.lecons[0];
    if (l) ouvrirLecon(l.id);
  }

  function lancer(mode: 'ordi' | 'deux', contre: OpponentId = adv.id, enAttente: Repli | null = null) {
    // #538 : hors ligne et sans l'IA sur le téléphone, un adversaire KataGo ne pourrait pas jouer à sa force : Caillou proposé.
    if (mode === 'ordi' && !enAttente && proposerRepli({ katago: !!OPPONENTS.find(o => o.id === contre)?.katago, enLigne: online, iaDispo: iaHorsLigne })) {
      setRepliHorsLigne(contre);
      return;
    }
    if (!garde({ quoi: 'partie' }, mode === 'ordi' ? { quoi: 'ordi', contre } : { quoi: 'deux' })) return;
    // #640 : lancée hors de Jouer (fin de leçon, Ta semaine, introduction des règles), la partie revient à son origine.
    par('jouer');
    // #436 : une autre partie que celle du repli met fin à l'attente (la bande rend la place dans la file).
    setRepli(enAttente);
    // Première partie contre l'ordi : Mochi explique le but, une seule fois.
    const montrer = mode === 'ordi' && !introVue;
    setIntro(montrer);
    if (montrer) setIntroVue(true);
    // Le repli ne change pas l'adversaire choisi sur l'échelle.
    if (mode === 'ordi' && !enAttente) setAdversaire(contre);
    const rang = partiesOrdi(parties);
    const e = mode === 'ordi' ? equilibrage(rang) : { komi: KOMI_NORMAL, avantage: true };
    // #528 : réglages avancés (pas pendant le repli du direct). Inchangés, la partie est exactement celle d'avant.
    const rp: ReglagesPartie = enAttente ? lireReglagesPartie(null) : reglagesPartie;
    const handicap = rp.handicap, avecReglages = !estDefaut(rp);
    let annonce: string | null = null;
    if (mode === 'ordi' && !avecReglages) annonce = annonceKomi(rang, komiCompte(e.komi));
    else if (mode === 'ordi' && handicap >= 2) {
      // Mochi explique le mot « handicap » la première fois, puis le rappelle d'une phrase.
      const nom = OPPONENTS.find(o => o.id === contre)?.nom ?? adv.nom;
      annonce = fr(t(handicapExplique ? 'handicap.encore' : 'handicap.premiere', { n: handicap, nom }));
      if (!handicapExplique) setHandicapExplique(true);
    }
    setReglage({ ...e, komi: komiDeLaPartie(rp, e.komi), annonce });
    setPartieReglee({ regles: rp.regles, handicap });
    // Une nouvelle partie contre l'ordi remplace la partie interrompue (une seule partie gardée à la fois).
    if (mode === 'ordi') oublierPartieEnCours();
    setParties({ n: parties.n + 1, dernier: mode === 'ordi' ? contre : parties.dernier, ordi: rang + (mode === 'ordi' ? 1 : 0) });
    setLancement(null);
    setResultat(null);
    setPartieFinie(false);
    setPartie(partie + 1);
    setPlaying(mode);
    window.scrollTo({ top: 0 });
  }

  /**
   * Partie guidée contre Mochi (#79) : hors de l'échelle, sans effet sur le bilan ni sur les parties à komi réduit.
   * Mochi repart du cran de la partie guidée précédente ; la première fois, de la force de l'adversaire choisi.
   * #589 : lancée depuis Apprendre ; la partie se joue dans l'onglet Jouer et sa sortie ramène à Apprendre (#640 : pose).
   */
  function lancerGuidee() {
    if (!garde({ quoi: 'partie' }, { quoi: 'guidee' })) return;
    par('jouer');
    const oppIndex = OPPONENTS.findIndex(o => o.id === adv.id);
    setDepartGuide(typeof cranGuide === 'number' && Number.isFinite(cranGuide) ? cranGuide : cranDuNiveau(Math.max(0, oppIndex)));
    setIntro(false);
    setReglage({ komi: KOMI_NORMAL, avantage: true, accommodant: true, annonce: null });
    setPartieReglee({ regles: 'japanese', handicap: 0 });
    setParties({ ...parties, n: parties.n + 1 });
    setLancement(null);
    setResultat(null);
    setPartieFinie(false);
    setPartie(partie + 1);
    setPlaying('guidee');
    window.scrollTo({ top: 0 });
  }

  /**
   * #528 : reprend la partie interrompue contre l'ordi, avec son adversaire, sa taille, son komi, sa règle et son
   * équilibrage d'origine. Elle a déjà été comptée au lancement : le compteur de parties ne bouge pas.
   */
  function reprendre() {
    const p = partieEnCours;
    if (!p || !garde({ quoi: 'partie' }, { quoi: 'ordi', contre: p.adversaire as OpponentId })) return;
    track(EVENTS.partieReprise, { adversaire: p.adversaire, taille: p.taille, coups: p.coups, handicap: p.handicap, regles: p.regles,
      heures: Math.max(0, Math.round((Date.now() - Date.parse(p.date)) / 360_000) / 10) });
    setRepli(null); setIntro(false);
    setAdversaire(p.adversaire as OpponentId);
    setReglage({ komi: p.aiKomi, avantage: p.avantage, accommodant: p.accommodant, annonce: null });
    setPartieReglee({ regles: p.regles, handicap: p.handicap, reprise: p.sgf, taille: p.taille });
    setLancement(null); setResultat(null); setPartieFinie(false); setPartie(partie + 1); setPlaying('ordi');
    window.scrollTo({ top: 0 });
  }

  /** #523 : ouvre l'introduction des règles (complète ou express), depuis l'accueil, Apprendre ou l'aide. */
  function ouvrirIntro(version: VersionIntro, depuis: DepuisIntro) {
    par(tab, undefined, true); setLessonId(null); setSerie3(null); setIntroRegles({ version, depuis }); window.scrollTo({ top: 0 });
  }

  /** Réponse à « Tu connais le go ? » : gardée sur l'appareil (sauf « Plus tard »), puis l'écran qui lui va. */
  function choisirGo(c: ChoixGo) {
    track(EVENTS.connaitGo, { reponse: c });
    if (c === 'plus_tard') setPlusTardGo(true);
    else {
      setReponseGo(c);
      const suite = suiteDe(c);
      if (suite.ecran === 'intro') { ouvrirIntro(suite.version, 'accueil'); return; }
    }
    // Retour à l'accueil épuré : le focus va à son action principale (le bouton touché vient de disparaître).
    requestAnimationFrame(() => document.querySelector<HTMLElement>('.accueil .cta')?.focus({ preventScroll: true }));
  }

  function onResult(winner: 0 | 1 | 2, stats: StatsPartie) {
    setPartieFinie(true);
    // #358 : la partie (gardée pour la revue par l'écran de partie) rejoint « Mes parties ». Chargé à la demande :
    // l'accueil n'embarque pas la logique de l'historique (#323).
    const mode = playing === 'guidee' ? 'guidee' : playing === 'deux' ? 'deux' : 'ordi';
    // Avec un compte, elle part aussi sur le compte (#358, suite).
    void import('./historique').then(h => { h.garderDerniere(mode); synchroniserParties(); }, () => { /* hors ligne sans le module : rattrapé à la lecture */ });
    // Essai sans compte (#343) : chaque partie menée à son terme compte, sauf sur un plateau presque vide (#251).
    // Recette du 02/10 au soir : la partie trop courte est notée (le compteur fait foi) sans être comptée.
    setEssai(noterFinDePartie(essai, bilan, !finTropTot(stats)));
    if (playing !== 'ordi') return;
    const issue: Issue = winner === 0 ? 'egalite' : winner === 1 ? 'victoire' : 'defaite';
    if (issue !== 'egalite') setBilan(enregistrer(bilan, adv.id, issue === 'victoire'));
    // #251 : une partie finie sur un plateau presque vide ne consomme pas une partie à komi réduit.
    const fin = issue === 'egalite' || stats.abandon ? undefined : issue === 'victoire' ? stats.marge : -stats.marge;
    setParties({ ...(finTropTot(stats) ? rendrePartieOrdi(parties) : parties), fin }); // #757 : l'accueil s'en souvient
    setResultat({ issue, stats });
  }

  let finEcran;
  if (playing === 'guidee') {
    finEcran = {
      bilan: <>{t('guidee.fin')}</>,
      mochi: null,
      action: <button type="button" className="cta" onClick={lancerGuidee}>{t('guidee.rejouer')}</button>,
      onAccueil: () => { setPlaying(false); window.scrollTo({ top: 0 }); }, // #589, #640 : la pose ramène à Apprendre
    };
  }
  if (playing === 'ordi' && resultat) {
    const f = fin(adv, resultat.issue, resultat.stats, bilan, OPPONENTS);

    const lecon = f.lecon ? LESSONS.find(l => l.id === f.lecon) : undefined;
    // #U8 : une première victoire sur cet adversaire qui ouvre le suivant (verrouillé jusque-là) a son écran.
    const prochain = resultat.issue === 'victoire' ? OPPONENTS.find(o => o.id === f.cible && o.id !== adv.id) : undefined;
    const ouvre = prochain && (bilan[adv.id]?.v ?? 0) === 1 && OPPONENTS.indexOf(prochain) >= ouverts
      ? { id: prochain.id, nom: prochain.nom, libelle: f.cta, lancer: () => lancer('ordi', prochain.id) }
      : undefined;
    finEcran = {
      ouvre,
      // Deux phrases, deux lignes : les statistiques, puis le bilan contre cet adversaire (issue #57).
      // #631 : le bilan seulement après une victoire (« Ton bilan contre Pomme : 2 victoires. ») ; sinon, rien.
      bilan: f.bilan && <>{fr(f.bilan.texte)}<b className="or">{f.bilan.gras}</b>.</>,
      mochi: (
        <>
          <p>{fr(f.mochi)}</p>
          {lecon && <button type="button" className="lien" onClick={() => ouvrirLecon(lecon.id)}>{t('fin.ouvrirLecon')}</button>}
        </>
      ),
      // #602 (E11, E13) : contre le même adversaire, son grand portrait est juste au-dessus ; le sceau dans le bouton jade ne
      // reste que pour présenter un nouveau visage (« Défier Caillou » après une victoire).
      action: (
        <button type="button" className="cta" onClick={() => lancer('ordi', f.cible as OpponentId)}>
          {f.cible !== adv.id && <Sceau id={f.cible as OpponentId} taille={30} />}{f.cta}
        </button>
      ),
      onAccueil: () => { setPlaying(false); setResultat(null); setIntro(false); setRepli(null); window.scrollTo({ top: 0 }); },
    };
  }

  // Toucher l'onglet Problèmes déjà actif ramène à sa liste, comme Apprendre ramène au chemin (recette du 28/09, R4).
  const [racineProblemes, setRacineProblemes] = useState(0);
  // Recette du 02/10 au soir : la tuile « Go du jour · À faire » de l'accueil ouvre le problème lui-même, comme un lien
  // partagé ou un rappel, au lieu de la liste (un toucher de moins). Fait, elle mène à l'onglet Problèmes.
  const [duJourDirect, setDuJourDirect] = useState(false);
  const go = (t: Tab) => {
    // Lu au moment de l'appel : `go` peut venir d'un rappel créé lors d'un rendu plus ancien.
    const v = vif.current;
    setDuJourDirect(false);
    setIntroRegles(null); // #523
    if (t === 'problemes' && v.tab === 'problemes') setRacineProblemes(n => n + 1);
    // #685 (N3, A8) : l'onglet quitté garde sa page (thème, Jouer avec Mochi, Ouvertures, sous-vue du Profil, listes de
    // Problèmes) et son défilement, sauf Jouer, une activité et un écran posé. Toucher l'onglet déjà actif ramène à sa
    // racine (Problèmes : par `racineProblemes`).
    const d = defilements.current;
    const neuf = (o: Tab) => {
      delete d[o];
      if (o === 'apprendre') { setThemeVu(null); setAvecMochi(false); setOuverturesVu(false); } // #590, #652
      else if (o === 'profil') setVueProfil('menu');
    };
    if (t === v.tab) neuf(t);
    else if (v.tab !== 'jouer' && v.poses.length === 0 && !v.plein) d[v.tab] = window.scrollY;
    else neuf(v.tab);
    for (const p of v.poses) neuf(p.maison);
    defilerOnglet.current = t !== v.tab ? d[t] ?? 0 : 0;
    delete d[t];
    setPoses([]); setDefi(null); setDirect(false); setLente(false); setRepli(null); setEcranCompte(null); setAnnonceGel(null); setRetourSerie(null); setEnPlacement(false); setTab(t); setPlaying(false); setLessonId(null); setSerie3(null); setPartagee(null);
    setSeanceRevisions(false); // #469
    setDecouverte(false); // #524
  };
  /**
   * #560 : depuis un écran hors du Profil (fin d'une partie en ligne, carte de la semaine), le profil d'un joueur.
   * #640 : posé par-dessus ; « Retour » ramène au bilan ou à l'accueil, l'onglet allumé ne change pas.
   */
  // La pile des profils et le retour sont gérés par le Profil (chargé à la demande) : rien de plus dans le JS initial.
  // Une pile ancienne n'est jamais relue : chaque ouverture hors d'un profil la remplace.
  const voirJoueur = (depuis: DepuisProfil) => etat === 'complet' ? (pseudo: string) => { par('profil'); setJoueurVu({ pseudos: [pseudo], depuis, retour: 'menu' }); setVueProfil('joueur'); } : undefined;

  // Reprise de l'action demandée, dès que le compte est complet ; `compte_cree` quand un compte sans pseudo apparaît.
  const executer = useRef<(r: Reprise) => void>(() => {});
  executer.current = r => {
    if (r.quoi === 'ordi') lancer('ordi', r.contre);
    else if (r.quoi === 'deux') lancer('deux');
    else if (r.quoi === 'guidee') lancerGuidee();
    else if (r.quoi === 'lecon') ouvrirLecon(r.id);
    else if (r.quoi === 'defis') { par('jouer'); setDefi({ vue: 'liste' }); }
    else if (r.quoi === 'placement') ouvrirPlacement();
    else if (r.quoi === 'importer') { par('profil'); setVueProfil('importer'); }
    else if (r.quoi === 'amis') { par('profil'); setVueProfil('amis'); }
    else if (r.quoi === 'direct') ouvrirEnLigne();
    else setTab('problemes');
  };
  const etatAvant = useRef<EtatCompte | null>(null);
  useEffect(() => {
    if (compteVientDEtreCree(etatAvant.current, etat)) {
      track(EVENTS.compteCree, { moyen: moyenConnexion(), origine: ecranCompte?.raison ?? (defi?.vue === 'arrivee' ? 'defi_arrivee' : 'profil') });
      compterEtape('compte_cree');
    }
    etatAvant.current = etat;
    if (etat === 'complet' && ecranCompte) {
      const r = ecranCompte.reprise;
      setEcranCompte(null);
      if (r) executer.current(r);
    }
  }, [etat, ecranCompte, defi]);

  // #354 : où revenir si le joueur part chez Google depuis l'écran affiché.
  useEffect(() => {
    definirRetour({
      raison: ecranCompte?.raison ?? null,
      reprise: ecranCompte?.reprise ?? null,
      defi: defi?.vue === 'arrivee' ? { jeton: defi.jeton, inviteur: defi.inviteur } : null,
      profil: tab === 'profil',
    });
  }, [ecranCompte, defi, tab]);

  /** « Jouer en ligne » (#440) : la façon de jouer mémorisée, « En direct » ou « Partie lente ». */
  function ouvrirEnLigne(f: FaconEnLigne = lireFaconEnLigne()) {
    setTab('jouer'); setPlaying(false); setDefi(null); setDirect(f === 'direct'); setDirectPlein(false); setLente(f === 'lente'); window.scrollTo({ top: 0 });
  }
  /** Bascule « En direct » / « Partie lente » : mémorisée pour la prochaine fois. */
  const changerFacon = (f: FaconEnLigne) => { if (f !== lireFaconEnLigne()) noterReglage('enLigne'); ecrireFaconEnLigne(f); setDirectRejoint(null); ouvrirEnLigne(f); };
  // #440 : la partie trouvée pendant l'absence est ouverte par un autre chemin (« À toi de jouer », la liste) :
  // « Adversaire trouvé » est effacé de l'accueil, et le début de partie mesuré.
  useEffect(() => {
    const db = supabase;
    if (db && rechercheLente?.partieId && defi?.vue === 'partie' && defi.id === rechercheLente.partieId) void quitterRecherche(db);
  }, [supabase, defi, rechercheLente, quitterRecherche]);
  const enDefi = tab === 'jouer' && !playing && defi !== null;
  // #364 : partie partagée, sur l'onglet Jouer, hors partie et hors défi.
  const enPartagee = tab === 'jouer' && !playing && defi === null && !direct && !lente && partagee !== null;
  // #360 : partie en direct (choix, attente, partie). #465 : seule la partie est en plein écran, sans barre de navigation ;
  // le choix et l'attente gardent l'en-tête et la barre du bas (règle : docs/ux/navigation.md).
  const enDirect = tab === 'jouer' && !playing && defi === null && direct;
  // #440 : parties lentes (liste, recherche) ; la partie elle-même passe par l'écran du défi.
  const enLente = tab === 'jouer' && !playing && defi === null && !direct && lente;
  // Défi, direct ou « Crée ton compte » ouvert avant que le client Supabase soit là (#401) : on le charge sans attendre.
  useEffect(() => { if (enDefi || enDirect || enLente || enPartagee || ecranCompte) void chargerSupabase(); }, [enDefi, enDirect, enLente, enPartagee, ecranCompte]);
  const enPartie = (tab === 'jouer' && !!playing) || (enDefi && defi.vue === 'partie') || (enDirect && directPlein);
  // Robustesse (#325) : écran d'erreur à la place d'un écran blanc ; « Retour à l'accueil » change d'onglet sans recharger.
  const versAccueil = useCallback(() => {
    setIntroRegles(null); // #523
    setPoses([]); setDefi(null); setDirect(false); setLente(false); setRepli(null); setEcranCompte(null); setEnPlacement(false); setTab('jouer'); setPlaying(false); setLessonId(null); setSerie3(null); setVueProfil('menu'); setPartagee(null);
    setSeanceRevisions(false); // #469
    setThemeVu(null); setAvecMochi(false); setOuverturesVu(false); defilements.current = {}; // #685 : l'erreur venait peut-être d'une page gardée
    window.scrollTo({ top: 0 });
  }, []);
  const online = useOnline();
  // #538 : hors ligne, l'IA (KataGo) est-elle sur le téléphone ? Relu à chaque coupure ; null tant que ce n'est pas lu.
  const [iaHorsLigne, setIaHorsLigne] = useState<boolean | null>(null);
  const [repliHorsLigne, setRepliHorsLigne] = useState<OpponentId | null>(null);
  useEffect(() => {
    if (online) return;
    let vivant = true;
    void reseauEnCache().then(v => { if (vivant) setIaHorsLigne(v); });
    return () => { vivant = false; };
  }, [online]);
  // #469 : avec un compte, la file de révision espacée se synchronise entre ses appareils (le plus récent gagne, élément
  // par élément). Module chargé à la demande, après le premier écran ; arrêté à la déconnexion. Sans compte : l'appareil.
  useEffect(() => {
    const db = supabase;
    if (!db || !compteId) return;
    let fini = false;
    let arreter: (() => void) | undefined;
    const id = window.setTimeout(() => {
      void import('../data/revisions').then(m => { if (!fini) arreter = m.demarrerSynchroRevisions(db); }).catch(() => undefined);
    }, 1200);
    return () => { fini = true; window.clearTimeout(id); arreter?.(); };
  }, [supabase, compteId]);
  // #358 : avec un compte complet (pseudo choisi), les parties de l'appareil partent sur le compte, en arrière-plan :
  // à l'ouverture, à la connexion, à la création du compte (parties jouées pendant l'essai), au retour du réseau et
  // après chaque partie. Un envoi raté est refait la fois suivante. Module chargé à la demande (#323).
  const synchroniserParties = useCallback(() => {
    const db = supabase;
    if (!db || !compteId || !pseudo) return;
    void import('../data/partiesPerso').then(m => m.synchroniser(db, compteId)).catch(() => undefined);
  }, [supabase, compteId, pseudo]);
  // #448 : avec un compte, les réglages se synchronisent entre ses appareils (dernier changement gagne, clé par clé).
  // Module chargé à la demande, après le premier écran ; arrêté à la déconnexion.
  useEffect(() => {
    const db = supabase;
    if (!db || !compteId) return;
    let fini = false;
    let arreter: (() => void) | undefined;
    const id = window.setTimeout(() => {
      void import('../data/reglages').then(m => { if (!fini) arreter = m.demarrerSynchroReglages(db); }).catch(() => undefined);
    }, 1000);
    return () => { fini = true; window.clearTimeout(id); arreter?.(); };
  }, [supabase, compteId]);
  useEffect(() => {
    if (!online) return;
    const id = window.setTimeout(synchroniserParties, 1500); // après le premier écran
    return () => window.clearTimeout(id);
  }, [online, synchroniserParties]);
  /** Ouvre l'écran d'un élément « À faire » (#367), en un toucher, et le mesure. */
  function ouvrirAFaire(e: ElementAFaire, source: 'accueil' | 'onglet') {
    track(EVENTS.notificationOuverte, { type: e.genre, source, attente_h: e.attenteH ?? null });
    if (source === 'onglet') return; // l'onglet s'ouvre de lui-même
    const c = e.cible;
    if (c.ecran === 'defi') {
      go('jouer');
      setDefi({ vue: 'partie', id: c.partieId });
    } else if (c.ecran === 'goDuJour') go('problemes');
    else if (c.ecran === 'lecon') ouvrirLecon(c.id); // #640 : par-dessus l'accueil
    // #359 : demandes d'ami reçues : l'écran « Mes amis » du Profil.
    else { go('profil'); if (etat === 'complet') setVueProfil('amis'); }
  }
  /** Tuile de l'accueil touchée : mesurée si elle porte un élément « À faire » (#367). */
  function mesurerAccueil(...genres: ElementAFaire['genre'][]) {
    const e = aFaire.find(x => genres.includes(x.genre));
    if (e) track(EVENTS.notificationOuverte, { type: e.genre, source: 'accueil', attente_h: null });
  }
  const ouvrirDefiPartie = useCallback((id: string) => { setDefi({ vue: 'partie', id }); window.scrollTo({ top: 0 }); }, []);
  // #699 : notification « à toi de jouer » touchée. Sans compte (session absente ou anonyme), on reste sur l'accueil.
  const tourOuvert = useRef(false);
  useEffect(() => {
    if (!ARRIVEE_TOUR || tourOuvert.current || session === undefined) return;
    tourOuvert.current = true;
    try {
      const url = new URL(location.href);
      url.searchParams.delete('tour');
      history.replaceState(history.state, '', url.pathname + url.search + url.hash);
    } catch { /* adresse inchangée : sans conséquence */ }
    if (!session || estAnonyme(session)) return;
    track(EVENTS.notificationOuverte, { type: 'defi', source: 'push', attente_h: null });
    go('jouer');
    setDefi({ vue: 'partie', id: ARRIVEE_TOUR });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [session]);
  const quitterDefi = () => { setDefi(null); window.scrollTo({ top: 0 }); };
  // #343 : pseudo obligatoire juste après la première connexion, avant tout le reste ; puis « Crée ton compte ».
  const pseudoAChoisir = !!supabase && etat === 'sans_pseudo' && !!compteId;
  // #583 : la case des conditions, pas en pleine partie ni pendant la lecture des conditions ; arrivée par un lien de défi : tout de suite.
  const accordAMontrer = !pseudoAChoisir && !!supabase && !!compteId && etat === 'complet' && accord === 'demander'
    && (defi?.vue === 'arrivee' || (voirAccord !== null && !enPartie && !(tab === 'profil' && vueProfil === 'conditions')));
  const ecranPlein = pseudoAChoisir || accordAMontrer || ecranCompte !== null;
  // Bandeau « Tu es hors ligne » : seulement là où le réseau sert (défi par lien, en ligne, compte, amis, cote).
  // #538 : le reste du Profil (parcours, réglages, l'IA) marche hors ligne : pas de bandeau qui dirait le contraire.
  const ecranReseau = enDefi || enDirect || enLente || enPartagee || ecranPlein
    || (tab === 'profil' && (vueProfil === 'compte' || vueProfil === 'amis' || vueProfil === 'cote'));
  // #640 : un écran posé par-dessus un autre onglet dit « Retour » (il ne ramène pas au chemin, mais d'où l'on vient).
  const retourPose = poses.some(p => !p.a) ? t('profil.retour') : undefined;
  // #646 (N2, A5) : activité affichée (leçon, problème, découverte, règles, placement, révisions) : plein écran, sans barre du bas.
  let activite = false;
  let screen;
  if (pseudoAChoisir && supabase && compteId) {
    screen = <PseudoObligatoire db={supabase} userId={compteId}
      onChoisi={p => { setPseudoChoisi({ id: compteId, pseudo: p }); setClePseudo(n => n + 1); }}
      onDeconnecter={() => { void supabase?.auth.signOut(); }} />;
  } else if (accordAMontrer && supabase && compteId) {
    screen = <AccordConditions db={supabase} userId={compteId}
      onFait={() => { const r = voirAccord; setAccord('ok'); setVoirAccord(null); if (r && r !== true) executer.current(r); }}
      onPlusTard={() => { setVoirAccord(null); if (defi?.vue === 'arrivee') quitterDefi(); }}
      onConditions={() => ouvrirConditions()} />;
  } else if ((ecranCompte || enDefi || enDirect || enLente || enPartagee) && client === undefined) {
    // Client Supabase pas encore là (#401, chargé dès l'ouverture d'un lien de défi) : comme un écran à la demande.
    screen = null;
  } else if (ecranCompte && supabase) {
    const c = ecranCompte;
    screen = <CreerCompte db={supabase} raison={ecranCompte.raison} anonyme={etat === 'anonyme'} onRetour={() => { setEcranCompte(null); window.scrollTo({ top: 0 }); }}
      // #640 : les conditions par-dessus l'écran de compte, qui revient à leur sortie (ce qui était saisi compris).
      onConditions={() => { ouvrirConditions(() => setEcranCompte(c)); setEcranCompte(null); }} />;
  } else if (enDirect) {
    screen = supabase && compteId
      ? <Direct db={supabase} userId={compteId} confirmTouch={settings.confirmTouch} reglages={{ modifier: set }}
        cote={profil?.cote ?? null} provisoire={profil?.provisoire} partieInitiale={directRejoint}
        // #436 : au bout de 25 s, partie contre l'IA en attendant ; la file est gardée par la bande VeilleFile.
        onRepli={(contre, demande, depuis) => { setDirect(false); setDirectRejoint(null); lancer('ordi', contre, { contre, demande, depuis, veille: true }); }}
        // #442 : attente après des parties quittées : l'IA la plus proche de la cote, sans rester dans la file.
        onOrdi={(contre, demande) => { setDirect(false); setDirectRejoint(null); lancer('ordi', contre, { contre, demande, depuis: Date.now(), veille: false }); }}
        celebrer={settings.celebrations} onAccueil={() => { setDirect(false); setDirectRejoint(null); window.scrollTo({ top: 0 }); }}
        onFacon={changerFacon} onPlein={setDirectPlein}
        // #560 : le profil de l'adversaire, depuis le bilan de la partie.
        onProfil={voirJoueur('fin_partie')} />
      : null;
  } else if (enLente) {
    screen = supabase && compteId
      ? <Lentes db={supabase} userId={compteId} onFacon={changerFacon} onPartie={ouvrirDefiPartie}
        niveau={profil ? { cote: profil.cote, provisoire: profil.provisoire } : null}
        onAccueil={() => { setLente(false); window.scrollTo({ top: 0 }); }} />
      : null;
  } else if (enPartagee && partagee !== null) {
    screen = <PartiePartagee key={partagee} db={supabase} jeton={partagee} nouveau={nouveauPartagee} confirmTouch={settings.confirmTouch}
      onJouer={() => { setPartagee(null); lancer('ordi'); }} onAccueil={() => { setPartagee(null); window.scrollTo({ top: 0 }); }}
      // #449 : étude partagée, « Étudie-la avec Mochi » ouvre sa copie dans l'écran d'étude.
      // #640 : l'étude se pose par-dessus la partie partagée, que « ‹ » retrouve.
      onEtudier={copie => { deposerCopieEtude(copie); par('profil'); setVueProfil('etude'); setEtudeRecue(true); }} />;
  } else if (enDefi && defi.vue === 'partie' && supabase) {
    screen = <DefiPartie key={defi.id} db={supabase} partieId={defi.id} userId={session?.user.id} anonyme={estAnonyme(session)} pseudo={pseudo ?? null} confirmTouch={settings.confirmTouch} reglages={{ modifier: set }} celebrer={settings.celebrations}
      onRetour={quitterDefi} onAutre={() => { setDefi({ vue: 'liste' }); window.scrollTo({ top: 0 }); }}
      onAutreLente={() => { setDefi(null); setDirect(false); setLente(true); window.scrollTo({ top: 0 }); }}
      // #560 : le profil de l'ami ou de l'adversaire, depuis le bilan de la partie (compte complet seulement).
      onProfil={voirJoueur('fin_partie')} />;
  } else if (enDefi && defi.vue === 'arrivee') {
    screen = <DefiArrivee key={defi.jeton} db={supabase} jeton={defi.jeton} inviteur={defi.inviteur} compte={COMPTES ? etat : 'aucun'} onPartie={ouvrirDefiPartie} onAccueil={quitterDefi} />;
  } else if (enDefi) {
    screen = <DefisEcran db={supabase} userId={session === undefined ? undefined : session?.user.id ?? null} pseudo={pseudo ?? null} onPartie={ouvrirDefiPartie} onRetour={quitterDefi} />;
  } else if (introRegles && !playing) {
    activite = true;
    // #523 : introduction des règles. Sortie : là où elle a été ouverte (accueil, Apprendre, aide).
    screen = <IntroRegles key={`${introRegles.version}-${introRegles.depuis}`} version={introRegles.version} depuis={introRegles.depuis} confirmTouch={settings.confirmTouch}
      onDecouverte={() => ouvrirDecouverte(true)}
      contre={{ nom: OPPONENTS[0].nom, lancer: () => { setIntroRegles(null); lancer('ordi', OPPONENTS[0].id); } }}
      onQuitter={() => { setIntroRegles(null); window.scrollTo({ top: 0 }); }} />;
  } else if (enPartie) {
    const enRepli = playing === 'ordi' && repli !== null;
    screen = (
      <>
        {/* #436 : la recherche d'un humain continue pendant la partie contre l'IA (non classée). */}
        {enRepli && repli.veille && supabase && (
          <VeilleFile db={supabase} demande={repli.demande} depuis={repli.depuis}
            onRejoindre={id => {
              setDirectRejoint({ id, demande: repli.demande });
              setRepli(null); setIntro(false); setPlaying(false); setResultat(null); setDefi(null); setDirect(true); setDirectPlein(true);
              window.scrollTo({ top: 0 });
            }}
            onArret={() => setRepli(r => (r ? { ...r, veille: false } : r))} />
        )}
        <Game key={`${playing === 'ordi' ? adv.id : playing}-${partie}`} size={enRepli ? repli.demande.taille : partieReglee.taille ?? settings.size} komi={komiCompte(reglage.komi)} aiKomi={reglage.komi} avantage={reglage.avantage} accommodant={reglage.accommodant} victoires={bilan[adv.id]?.v} confirmTouch={settings.confirmTouch}
          opponent={playing === 'ordi' ? adv : playing === 'guidee' ? mochiGuide : undefined}
          guidee={playing === 'guidee' ? { depart: departGuide, onCran: setCranGuide } : undefined}
          intro={playing === 'guidee' ? <Bubble voix="coach">{t('guidee.bulle')}</Bubble> : playing === 'ordi' && (intro || reglage.annonce) ? <Bubble voix="coach">{intro ? introBut(adv.nom) : t('partie.bulle', { nom: adv.nom })}{reglage.annonce && <><br /><span className="annonce-komi">{reglage.annonce}</span></>}</Bubble> : undefined}
          onExit={() => { setIntro(false); setPlaying(false); setResultat(null); setRepli(null); }} retour={playing === 'guidee' ? undefined : retourPose}
          // #640 : l'analyse se pose par-dessus la revue de la partie, que « ‹ » retrouve.
          onImporter={() => { if (!garde({ quoi: 'import' }, { quoi: 'importer' })) return; par('profil'); setVueProfil('importer'); window.scrollTo({ top: 0 }); }}
          onResult={onResult} onRestart={() => setPartieFinie(false)} fin={finEcran} celebrer={settings.celebrations} aide={aideActive(settings.aide, adv.id)} portrait={playing === 'ordi' ? <Sceau id={adv.id} taille={44} /> : undefined}
          reglages={{ son: settings.sound, modifier: set }}
          // Coach Mochi (#470) : contre l'IA de l'échelle seulement, 10 premières parties par défaut.
          coach={playing === 'ordi' ? coachActif(settings.coach, parties.n) : undefined}
          // #486 : comptage sûr pendant les 3 premières parties terminées sur l'appareil.
          comptageSur={comptageSurActif(terminees)}
          // #528 : règle, handicap, partie reprise ; la partie contre l'ordi (hors repli) est gardée à chaque coup.
          regles={partieReglee.regles} handicap={partieReglee.handicap} reprise={partieReglee.reprise}
          garder={playing === 'ordi' && !enRepli ? g => {
            if (!g) { oublierPartieEnCours(); return; }
            garderPartieEnCours({ v: 1, sgf: g.sgf, adversaire: adv.id, taille: partieReglee.taille ?? settings.size, komi: komiCompte(reglage.komi), aiKomi: reglage.komi,
              regles: partieReglee.regles, handicap: partieReglee.handicap, avantage: reglage.avantage, accommodant: !!reglage.accommodant, coups: g.coups, date: new Date().toISOString() });
          } : undefined} />
      </>
    );
  } else if (decouverte) {
    activite = true;
    // #640 : la fin et « ‹ » ramènent là où l'on était, sans changer d'onglet (avant : la fin menait à Apprendre).
    const fermer = () => { setDecouverte(false); window.scrollTo({ top: 0 }); };
    screen = <PartieDecouverte onFin={fermer} onQuitter={fermer} />;
  } else if (seanceRevisions) {
    activite = true;
    // #469 : séance « Rejouer tes erreurs » (5 éléments au plus). #653 : sa maison est Problèmes (entrée du sommaire) ;
    // la tuile de l'accueil la pose par-dessus Jouer, et sa fin y ramène.
    screen = <SeanceRevisions confirmTouch={settings.confirmTouch} celebrer={settings.celebrations} compte={!!compteId}
      onFin={() => { setSeanceRevisions(false); window.scrollTo({ top: 0 }); }} />;
  } else if (tab === 'jouer' && enPlacement) {
    activite = true;
    screen = <Placement adversaires={OPPONENTS} confirmTouch={settings.confirmTouch}
      chapitre={kyu => CHAPITRES[chapitreConseille(kyu, CHAPITRES.length)]?.titre ?? ''}
      onTermine={({ bilan: b, adversaire: a }) => {
        const r: ResultatPlacement = { fait: true, kyu: b.kyu, cote: b.cote, adversaire: a.id, date: new Date().toISOString().slice(0, 10) };
        setPlacementBrut(r);
        // La cote de « Continuer à ta mesure » (#284) part du placement : les problèmes démarrent à ce palier.
        writeLocal(COTE_KEY, coteApresPlacement(readLocal<unknown>(COTE_KEY, null), b.cote));
        setAdversaire(a.id);
        track(EVENTS.placementTermine, { kyu: b.kyu });
      }}
      onPasser={etape => {
        // Passé : le lien de l'accueil ne revient plus ; un placement déjà fait reste tel quel.
        if (!placement) setPlacementBrut({ fait: false, saute: true, date: new Date().toISOString().slice(0, 10) } satisfies ResultatPlacement);
        track(EVENTS.placementSaute, { etape });
        setEnPlacement(false); window.scrollTo({ top: 0 });
      }}
      onQuitter={() => { setEnPlacement(false); window.scrollTo({ top: 0 }); }}
      onJouer={id => { setEnPlacement(false); lancer('ordi', id); }}
      onLecons={ouvrirLeconsConseillees} />;
  } else if (tab === 'apprendre' && leconEssai) {
    activite = true;
    screen = <LessonPlayer key={leconEssai.id} lesson={leconEssai} lecon={leconEssai} start={0} confirmTouch={settings.confirmTouch} celebrer={false}
      onProgress={() => {}} onExit={() => { setLeconEssai(null); window.scrollTo({ top: 0 }); }} />;
  } else if (tab === 'apprendre' && serie3) {
    activite = true;
    screen = <SeriePratique problemes={serie3} confirmTouch={settings.confirmTouch} celebrer={settings.celebrations} theme={themeVu ?? undefined} retour={retourPose} onFin={() => { setSerie3(null); window.scrollTo({ top: 0 }); }} />;
  } else if (tab === 'apprendre' && lesson) {
    activite = true;
    const leconSuivante = LESSONS[LESSONS.indexOf(lesson) + 1];
    // Fin de leçon (#200) : 3 problèmes du thème, et en fin de chapitre une partie contre le premier adversaire.
    const themes = THEMES_DE_LECON[lesson.id] ?? [];
    const premier = OPPONENTS[0];
    screen = <LessonPlayer key={lesson.id} lesson={lesson} start={(progress[lesson.id] ?? 0) % lesson.steps.length} confirmTouch={settings.confirmTouch} retour={retourPose}
      progress={progress} celebrer={(settings as Partial<{ celebrations: boolean }>).celebrations !== false}
      onProgress={n => record(lesson.id, n)} onExit={() => { setLessonId(null); window.scrollTo({ top: 0 }); }}
      onNext={leconSuivante && (() => ouvrirLecon(leconSuivante.id))}
      pratique={themes.length ? {
        themes: themes.map(th => t(`theme.${th}`)),
        ouvrir: () => {
          if (!garde({ quoi: 'probleme' })) return;
          // #16 : la leçon complète (ses positions) vient du contenu des leçons, déjà chargé avec l'écran de la leçon.
          void Promise.all([problemesLocaux(), import('../content/lessons'), import('../content/themes'), import('../content/redites')])
            .then(([problemes, { LESSONS: completes }, { serieDeLecon, TAILLE_SERIE }, { estRedite }]) => {
              const complete = completes.find(l => l.id === lesson.id)!;
              const s = serieDeLecon(lesson.id, problemes, new Set(Object.keys(readLocal<Record<string, true>>(SOLVED_KEY, {}))),
                // #237 : pas le même exercice que l'étape de leçon qui vient d'être jouée.
                TAILLE_SERIE, p => estRedite(p, complete));
              if (s.length) { setSerie3(s); setLessonId(null); window.scrollTo({ top: 0 }); }
            }).catch(() => { /* morceau introuvable (hors ligne sans cache) : on reste sur la fin de leçon */ });
        },
      } : undefined}
      // #640 : la partie se pose sur la fin de leçon, que sa sortie retrouve.
      jouer={{ nom: premier.nom, lancer: () => lancer('ordi', premier.id) }} />;
  } else if (tab === 'apprendre' && themeVu) {
    screen = <ThemeLecons theme={themeVu} progress={progress} onOpen={ouvrirLecon} onRetour={() => setThemeVu(null)}
      compteRequis={compteRequisLecon}
      onSerie={s => { if (garde({ quoi: 'probleme' })) { par('apprendre', undefined, true); setSerie3(s); window.scrollTo({ top: 0 }); } }} />;
  } else if (tab === 'apprendre' && avecMochi) {
    screen = <JouerAvecMochi onRetour={() => setAvecMochi(false)}
      decouverte={{ etat: etatDecouverte(readLocal<unknown>(DECOUVERTE_KEY, null)), ouvrir: () => {
        // #647 : `mode_choisi` la note toujours, comme la partie guidée (contrôle de la décision F1).
        track(EVENTS.modeChoisi, { mode: 'decouverte', depuis: 'apprendre' satisfies Depuis, principal: false }); ouvrirDecouverte();
      } }}
      onGuidee={() => { track(EVENTS.modeChoisi, { mode: 'guidee', depuis: 'apprendre' satisfies Depuis, principal: false }); lancerGuidee(); }} />;
  } else if (tab === 'apprendre') {
    // #652 (A13) : un sommaire ; chaque entrée ouvre son détail par-dessus (page du thème, Jouer avec Mochi), « ‹ » y ramène
    // (le sommaire retrouve son défilement et l'entrée touchée : Learn.tsx).
    screen = <LearnHome progress={progress} onOpen={ouvrirLecon} sync={syncState} onRegles={() => ouvrirIntro('complete', 'apprendre')}
      onMochi={() => setAvecMochi(true)}
      onTheme={setThemeVu} ouvertures={ouverturesVu} onOuvertures={setOuverturesVu}
      compteRequis={compteRequisLecon} />;
  } else if (tab === 'problemes') {
    activite = activitePb;
    screen = <Puzzles retour={retourPose} db={supabase} userId={compteId} sessionLoading={session === undefined} confirmTouch={settings.confirmTouch} onCompte={ouvrirCompte}
      essai={decider({ quoi: 'probleme' }, etat, COMPTES).ok ? undefined : () => { garde({ quoi: 'probleme' }, { quoi: 'problemes' }); }}
      lien={LIEN_DU_JOUR} lienVersion={VERSION_DU_LIEN} depuisRappel={ARRIVEE_RAPPEL || duJourDirect} onDuJour={setDuJourOuvert} onActivite={setActivitePb} celebrer={settings.celebrations} racine={racineProblemes} rappelAmi={rappelGoDuJour}
      onApprendre={versLecon1 && LESSONS[0] ? () => { setVersLecon1(false); ouvrirLecon(LESSONS[0].id); } : undefined}
      erreurs={{ n: revisionsDues, ouvrir: ouvrirErreurs }} ouvrirId={pbAOuvrir} onOuvert={surProbleme} />;
  } else if (tab === 'profil') {
    screen = <Profil vue={vueProfil} onVue={v => { if (v === 'importer' && !garde({ quoi: 'import' }, { quoi: 'importer' })) return; setVueProfil(v); }} settings={settings} set={set} profil={profil} serie={serie} record={recordSerie}
      parcours={{ lecons: { faites: done, total: LESSONS.length }, adversaires: OPPONENTS.length }}
      placement={placement} onPlacement={ouvrirPlacement}
      onJouer={() => lancer('ordi')} db={supabase} userId={session?.user.id} onProfilChange={() => setClePseudo(c => c + 1)}
      onProblemes={() => go('problemes')}
      // #359 : « Mes amis ». Sans compte complet, l'écran de compte s'ouvre puis revient ici ; « Défier » ouvre la partie.
      amis={supabase ? {
        db: supabase, compte: etat === 'complet', demandes: demandesAmis,
        onCompte: () => { garde({ quoi: 'en_ligne' }, { quoi: 'amis' }); },
        // #640 : la partie du défi se pose sur « Mes amis » ou le profil de l'ami, que sa sortie retrouve.
        onDefi: id => { par('jouer'); setPlaying(false); setDefi({ vue: 'partie', id }); window.scrollTo({ top: 0 }); },
      } : undefined}
      // #560 : profil public d'un joueur, depuis « Mes amis », une demande ou « Ta semaine ».
      joueur={{ vu: joueurVu, changer: setJoueurVu }} />;
  } else {
    const numero = numeroJour;
    const daily = duJour;
    // #429 : tous les modes en 1 toucher ; #432 : la partie en ligne classée en action principale dès le début.
    // #695 (révise #432) : l'ordi reste l'action principale tant qu'il y a moins de joueurs en ligne que le seuil.
    const modes = modesAccueil({ comptes: COMPTES, enLigne: online, premierLancement: home.nouveau || unSeulPas, joueursEnLigne: nbEnLigne });
    const choisirMode = (m: Mode, depuis: Depuis) => {
      track(EVENTS.modeChoisi, { mode: m, depuis, principal: m === modes.principal });
      // #613 : la taille (et l'adversaire) se choisit au moment de jouer, dans la feuille de lancement ; avant la toute
      // première partie, rien à choisir : la partie part tout de suite.
      const etape = etapeDeLancement(m, { premierePartie: parties.n === 0 && Object.keys(bilan).length === 0 });
      if (etape) setLancement(etape);
      else if (m === 'ordi') lancer('ordi');
      else if (m === 'deux') lancer('deux');
      // « Un humain, maintenant » (#360), avec un compte et un pseudo (sinon « Crée ton compte », puis reprise).
      // #440 : « En direct » ou « Partie lente », selon le dernier choix (mémorisé).
      else if (m === 'en_ligne') { if (!garde({ quoi: 'en_ligne' }, { quoi: 'direct' })) return; ouvrirEnLigne(); }
      // Défier un ami (#81) : la liste des défis et la création du lien.
      else { if (!garde({ quoi: 'defi' }, { quoi: 'defis' })) return; setDefi({ vue: 'liste' }); window.scrollTo({ top: 0 }); }
    };
    screen = questionGo ? <QuestionGo onChoisir={choisirGo} /> : (
      <Accueil adv={adv} battu={battu(bilan, adv.id)} textes={home} taille={settings.size} cartes={cartes} epure={epure}
        reglagesPartie={{ valeur: reglagesPartie, komiAuto: equilibrage(partiesOrdi(parties)).komi, changer: (r, cle) => {
          setReglagesPartie(r);
          track(EVENTS.reglageChange, { cle: `partie_${cle}`, valeur: cle === 'retablir' ? 'defaut' : String(r[cle]) });
        } }}
        reprise={partieEnCours && !epure ? { id: partieEnCours.adversaire as OpponentId, nom: OPPONENTS.find(o => o.id === partieEnCours.adversaire)?.nom ?? '',
          taille: partieEnCours.taille, coups: partieEnCours.coups, ouvrir: reprendre } : undefined}
        lancement={lancement} setLancement={setLancement} onJouer={m => { setLancement(null); lancer(m); }} onTaille={n => set({ size: n })} onChoisir={setAdversaire}
        modes={modes} onMode={choisirMode} defisAJouer={defisAJouer} horsLigne={!online}
        probleme={unSeulPas ? undefined : daily && { numero, titre: daily.title, rows: daily.rows, reussi: duJourFait, etat: etatTuile(appel, duJourFait) }}
        // #367 : « Aujourd'hui » est la liste « À faire » ; un toucher sur un élément en attente est mesuré.
        // Recette du 02/10 (S7) : Go du jour à faire → ouvert directement.
        // #646 : à faire, le Go du jour se pose sur l'accueil (activité), et sa sortie y ramène ; fait, l'onglet Problèmes.
        onProbleme={() => { mesurerAccueil('serie', 'goDuJour'); if (duJourFait) go('problemes'); else { par('problemes'); setDuJourDirect(true); } }}
        lecon={unSeulPas ? undefined : leconConseillee && { titre: leconConseillee.title }}
        onLecon={() => { if (!leconConseillee) return; mesurerAccueil('lecon'); ouvrirLecon(leconConseillee.id); }}
        // Un seul appel à la fois (#236, N4) : pas de carte d'installation le jour où Mochi fait une annonce ;
        // quand elle se montre, la pastille « À faire » s'efface.
        installation={appel === 'installation' ? <ProposerInstallation moment="retour" /> : null}
        semaine={appel === 'semaine' && bilanPasse ? (
          <Suspense fallback={null}>
            <CarteBilanSemaine semaine={bilanPasse} db={etat === 'complet' ? supabase : null} onFermer={() => setBilanPasse(null)}
              onProfil={voirJoueur('bilan')} />
          </Suspense>
        ) : null}
        // Accueil v3 : un défi d'un ami où c'est ton tour passe en premier dans « Aujourd'hui ».
        // #367 : un seul défi où c'est ton tour ? La tuile ouvre directement la partie, en un toucher.
        defis={COMPTES ? { n: defisAJouer, adversaire: defisAJouer === 1 ? defisEnAttente[0].adversaire : null, ouvrir: () => {
          const seul = defisAJouer === 1 ? aFaire.find(e => e.cible.ecran === 'defi' && e.cible.partieId === defisEnAttente[0].partieId) : undefined;
          if (seul) { ouvrirAFaire(seul, 'accueil'); return; }
          if (!garde({ quoi: 'defi' }, { quoi: 'defis' })) return;
          setDefi({ vue: 'liste' }); window.scrollTo({ top: 0 });
        } } : undefined}
        onPlacement={!decouverteFinie && proposerPlacement(parties.n, placement, ouverture.retours) ? ouvrirPlacement : undefined}
        // #469 : « Révisions du jour (N) », carte secondaire dans « Aujourd'hui » (jamais au premier lancement).
        revisions={revisionsDues > 0 && !home.nouveau ? { n: revisionsDues, ouvrir: ouvrirErreurs } : undefined}
        // #440 : parties lentes où c'est à toi (« À toi de jouer (N) », point d'or) et recherche en cours.
        lentes={COMPTES && etat === 'complet' ? {
          aJouer: lentesEnAttente.length,
          // Partie trouvée où c'est déjà à toi : « À toi de jouer » suffit (une seule tuile pour la même partie).
          recherche: rechercheLente && !lentesEnAttente.some(x => x.partieId === rechercheLente.partieId)
            ? { trouvee: !!rechercheLente.partieId } : null,
          ouvrir: () => {
            const seul = lentesEnAttente.length === 1 ? aFaire.find(e => e.cible.ecran === 'defi' && e.cible.partieId === lentesEnAttente[0].partieId) : undefined;
            if (seul) { ouvrirAFaire(seul, 'accueil'); return; }
            ouvrirEnLigne('lente');
          },
          quitter: () => {
            const db = supabase;
            if (!db) return;
            quitterDepuisAccueil(db);
          },
          erreur: quitterEchec,
        } : undefined} />
    );
  }

  const accueilVisible = tab === 'jouer' && !playing && !enPlacement && !enDefi && !enDirect && !enLente && !enPartagee && !ecranPlein && !seanceRevisions && !decouverte && !introRegles;
  ecran.current = screen;
  // #640 : l'écran posé s'est fermé (« ‹ », fin, retour du système) quand sa maison revient à sa racine : on retrouve
  // l'écran d'origine, et son onglet. Pendant le rendu, pour que la racine ne s'affiche pas une image. Un changement
  // d'onglet venu d'ailleurs (barre du bas, lien) défait la pile.
  const haut = poses[poses.length - 1];
  const fermerPose = (p: Pose) => { setPoses(poses.slice(0, -1)); setTab(p.onglet); p.rendre?.(); defiler.current = p; };
  if (haut && tab !== haut.maison) setPoses([]);
  else if (haut && (haut.a ? !activite && !enPartie && !ecranPlein : tab === 'jouer' ? accueilVisible : tab === 'apprendre' ? !lesson && !serie3 : tab === 'problemes' ? pbVu.current && !activitePb && !seanceRevisions : vueProfil === 'menu' || vueProfil === 'parties')) fermerPose(haut);
  const ongletVu = poses[0]?.onglet ?? tab;
  const caches = poses.filter(p => !p.a);
  const plein = enPartie || ecranPlein || activite;
  vif.current = { tab, poses, plein };
  const horsAide = playing || enPlacement || defi !== null || direct || decouverte || !!introRegles;
  // #465 (WCAG 2.4.2) : le titre de l'onglet du navigateur suit l'écran affiché.
  const leconOuverte = leconEssai ?? lesson;
  const ecranTitre: EcranTitre = ecranPlein ? { quoi: 'compte' }
    : introRegles && !playing ? { quoi: 'lecon', titre: t(introRegles.version === 'express' ? 'intro.titreExpress' : 'intro.titre') }
    : enDirect ? { quoi: 'direct' } : enLente ? { quoi: 'lente' } : enPartagee ? { quoi: 'partagee' } : decouverte && !enPartie ? { quoi: 'decouverte' }
      : enDefi ? { quoi: defi.vue === 'partie' ? 'enLigne' : 'defi' }
        : tab === 'jouer' && playing ? { quoi: 'partie', contre: playing === 'deux' ? null : playing === 'guidee' ? mochiGuide.nom : adv.nom, guidee: playing === 'guidee' }
          : seanceRevisions ? { quoi: 'revisions' }
          : tab === 'jouer' ? (enPlacement ? { quoi: 'placement' } : { quoi: 'accueil' })
            : tab === 'apprendre' && (leconOuverte || themeVu) && !serie3 ? { quoi: 'lecon', titre: leconOuverte ? leconOuverte.title : t(`theme.${themeVu!}`) }
              // #669 (A9) : le détail « Jouer avec Mochi » porte son nom, pas celui de l'onglet.
              : tab === 'apprendre' && avecMochi && !serie3 ? { quoi: 'avecMochi' }
              : { quoi: 'onglet', onglet: tab };
  const titreDocument = titreEcran(ecranTitre);
  // #688 (N8) : l'adresse suit l'écran affiché, sans nouvelle entrée d'historique (le retour du système reste celui de
  // retourSysteme.ts). Un fragment (jeton de défi ou de partie, retour d'un fournisseur, lien de connexion) est lu puis
  // retiré par son module : on attend qu'il soit parti. La page publique de la politique garde son adresse.
  const adresse: Adresse = tab === 'apprendre' ? { onglet: tab, lecon: lesson && !serie3 ? lesson.id : undefined, theme: themeVu ?? undefined, avecMochi, ouvertures: ouverturesVu }
    : tab === 'problemes' ? { onglet: tab, probleme: pbOuvert ?? undefined }
    : tab === 'profil' ? { onglet: tab, rubrique: vueProfil } : { onglet: 'jouer' };
  const chemin = cheminDe(adresse);
  const suivreAdresse = useRef(() => {});
  suivreAdresse.current = () => {
    if (location.hash || location.pathname === chemin || (surConditions && /^\/confidentialite\/?$/.test(location.pathname))) return;
    try { history.replaceState(history.state, '', chemin + location.search); } catch { /* adresse inchangée */ }
  };
  useEffect(() => suivreAdresse.current());
  // Une entrée d'historique retrouvée sans changement d'écran (garde retirée par retourSysteme.ts) garde son ancienne
  // adresse : on la remet à celle de l'écran.
  useEffect(() => {
    const f = () => requestAnimationFrame(() => suivreAdresse.current());
    window.addEventListener('popstate', f);
    return () => window.removeEventListener('popstate', f);
  }, []);
  // #538 : bandeau hors ligne : sur l'accueil (ce qui marche), sur les écrans qui ont besoin du réseau ; mesuré une fois par session.
  const bandeau = bandeauReseau({ enLigne: online, accueil: accueilVisible && !questionGo, ecranReseau });
  const horsLigneVu = useRef(false);
  useEffect(() => {
    if (!bandeau || horsLigneVu.current) return;
    horsLigneVu.current = true;
    track(EVENTS.horsLigneDetecte, { ecran: bandeau, ia: iaHorsLigne === true });
  }, [bandeau, iaHorsLigne]);
  // #469 : carte « Révisions du jour » montrée : mesurée une fois par ouverture ; la séance se précharge.
  const revisionVue = useRef(false);
  useEffect(() => {
    if (!accueilVisible || home.nouveau || revisionsDues === 0) return;
    prechargerRevisions();
    if (revisionVue.current) return;
    revisionVue.current = true;
    track(EVENTS.revisionCarteVue, { n: revisionsDues });
  }, [accueilVisible, revisionsDues, home.nouveau]);
  useEffect(() => { document.title = titreDocument; }, [titreDocument]);
  // #640 (A6) : l'écran d'origine retrouvé, à l'endroit où on l'avait laissé.
  // Le focus revient sur ce qui a ouvert l'écran posé (clavier, lecteur d'écran).
  useLayoutEffect(() => {
    // #685 : l'onglet retrouvé, à son défilement (0 pour un onglet repris de sa racine). Un écran encore court (morceau
    // ou données en route) est attendu quelques images, sans jamais reprendre la main une fois la hauteur atteinte.
    const y = defilerOnglet.current; defilerOnglet.current = null;
    if (y !== null) {
      window.scrollTo(0, y);
      let n = 0;
      const encore = () => {
        if (window.scrollY >= y - 1 || ++n > 30) return;
        if (document.documentElement.scrollHeight - window.innerHeight >= y) { window.scrollTo(0, y); return; }
        requestAnimationFrame(encore);
      };
      if (y > 0) requestAnimationFrame(encore);
    }
    const p = defiler.current; defiler.current = null;
    if (!p) return;
    window.scrollTo(0, p.y);
    const f = p.f?.isConnected ? p.f : [...document.querySelectorAll('.calque:last-child button')].find(b => p.t && b.textContent === p.t);
    (f as HTMLElement | undefined)?.focus({ preventScroll: true });
  });
  // #606 (N1, A7) : le retour du système fait ce que fait « ‹ » (src/app/retourSysteme.ts, hors du JS initial).
  const lectureRetour = useRef<Branchement>(null!);
  lectureRetour.current = {
    horsRacine: () => !accueilVisible,
    // Sans bouton « ‹ » : arrivée d'un défi, partie partagée ; racine d'un autre onglet : Jouer.
    repli: () => {
      if (pseudoAChoisir || accordAMontrer) return;
      if (enDefi && defi.vue === 'arrivee') quitterDefi();
      else if (enPartagee) { setPartagee(null); window.scrollTo({ top: 0 }); }
      // #640 : écran posé sans « ‹ » à l'écran (son morceau se charge encore) : retour à l'écran d'origine.
      else if (haut) { setPlaying(false); fermerPose(haut); }
      else if (!accueilVisible) go('jouer');
    },
    // Lu par src/app/retourSysteme.ts (`ecranDe`) pour l'événement `retour_systeme`.
    // #613 : la feuille « Changer » est devenue la feuille de lancement (même identifiant `feuille_changer`).
    etat: () => [ecranTitre, tab, vueProfil, !!aide, !!serie3, !!themeVu, directPlein, lancement !== null, !!introRegles && !playing],
  };
  const retourSysteme = useRef<{ verifier: () => void } | null>(null);
  useEffect(() => {
    let vivant = true, arreter = () => {};
    // Chargé tout de suite, en parallèle du premier écran : un retour juste après l'ouverture ne ferme pas l'app.
    void import('./retourSysteme').then(m => {
      if (!vivant) return;
      const r = m.brancherRetourSysteme(() => lectureRetour.current);
      retourSysteme.current = r; arreter = r.arreter;
    }, () => { /* hors ligne sans le module : le retour reste celui du système */ });
    return () => { vivant = false; arreter(); retourSysteme.current = null; };
  }, []);
  useEffect(() => { retourSysteme.current?.verifier(); });
  // Accueil v3 : `premier_ecran_vu`, une fois, quand l'accueil est affiché et utilisable (page chargée, polices prêtes).
  // `nouveau` : tout premier lancement sur l'appareil (aucune partie, aucun retour). Dénominateur des 60 premières secondes.
  const ecranVu = useRef(false);
  useEffect(() => {
    if (!accueilVisible || ecranVu.current) return;
    ecranVu.current = true;
    const nouveau = parties.n === 0 && ouverture.retours === 0;
    // #523 : `v5`, la question « Tu connais le go ? » est à l'écran (à la place de l'accueil épuré, `v4`).
    const variante = questionGo ? 'v5' : 'v4';
    apresPremierEcran(() => trackOnce(EVENTS.premierEcranVu, { secondes: secondsSinceOpen(), nouveau, appel: appel ?? 'aucun', variante }));
  }, [accueilVisible, parties.n, ouverture.retours, appel, questionGo]);
  // #213 : la flamme vue creuse s'allume au retour sur l'accueil, une fois, quand le Go du jour vient d'être fait.
  const flammeVue = useRef<typeof flamme>(null);
  const [allumage, setAllumage] = useState(false);
  // Avant la peinture : la flamme ne se montre pas pleine une image avant de s'allumer.
  useLayoutEffect(() => {
    if (!accueilVisible) return;
    if (flammeVue.current === 'creuse' && flamme === 'pleine') setAllumage(true);
    flammeVue.current = flamme;
  }, [accueilVisible, flamme]);
  useEffect(() => {
    if (!allumage) return;
    const id = setTimeout(() => setAllumage(false), 900);
    return () => clearTimeout(id);
  }, [allumage]);
  return (
    <>
      <main className={`app${accueilVisible ? ' app-home' : ''}${enPartie ? ' app-partie' : ''}${activite ? ' app-activite' : ''}`}>
        {!plein && <header className="top">
          {/* Marque (#416) : « Mochi » posé sur « Go », pour garder l'emprise de l'ancien titre ; la flamme et le gel tiennent à 320 px.
              #602 : la marque sur Jouer seulement ; ailleurs, le nom de l'écran, en petit (comme chess.com). Un écran de tâche
              a sa barre « ‹ titre », qui remplace cet en-tête (app.css). */}
          {ongletVu === 'jouer'
            ? <h1 className="marque"><span className="marque-mochi">Mochi</span>{' '}<span className="marque-go">Go</span></h1>
            : <h1 className="titre-onglet">{t(`nav.${ongletVu}`)}</h1>}
          {accueilVisible && (
            <span className="entete-droite">
              {/* #429 : « Défier un ami » a quitté l'en-tête pour la tuile « Un ami », sous le bouton principal. */}
              {serieVisible && (flamme !== null || gels > 0) && (
                <span className="serie-groupe">
                  {flamme !== null && <PastilleSerie jours={serie} gardee={flamme === 'pleine'} testId="flamme" allumage={allumage} />}
                  <Glacon gels={gels} />
                </span>
              )}
            </span>
          )}
        </header>}
        {/* #461 : sans en-tête (partie, fin de partie, écrans de compte), le titre de l'app reste pour les lecteurs d'écran. */}
        {plein && <h1 className="sr-only">Mochi Go</h1>}
        {serieVisible && annonceGel !== null && !plein && (tab === 'jouer' || tab === 'problemes') && (
          <p className="gel-annonce" role="status"><Mochi size={30} />{fr(messageGel(annonceGel))}</p>
        )}
        {serieVisible && retourSerie !== null && annonceGel === null && !plein && (tab === 'jouer' || tab === 'problemes') && (
          <p className="gel-annonce retour-serie" role="status" data-testid="retour-serie"><Mochi size={30} />{fr(retourSerie)}</p>
        )}
        {/* #613 : plus de barre de niveau sur l'accueil : le niveau et l'XP vivent dans le Profil et dans la fête de fin
            (pastille « +N XP », « Niveau N ! »), quand de l'XP est gagnée. */}
        {/* Nouvelle version prête : jamais pendant une partie (ordi, à deux, guidée, défi). */}
        <InviteMiseAJour visible={!enPartie} />
        {bandeau && <BandeauHorsLigne ou={bandeau} />}
        <LimiteErreur origine="ecran" onAccueil={versAccueil}>
          {/* #640 : les écrans d'origine restent montés, cachés, sous l'écran posé ; chacun garde sa place dans l'arbre. */}
          {[...caches.map(p => p.el), screen].map((el, i) => <div key={i} className="calque" hidden={i < caches.length}><Suspense fallback={null}>{el}</Suspense></div>)}
        </LimiteErreur>
      </main>
      <FeteNiveau celebrer={settings.celebrations} ecran={`${tab}|${playing}|${lessonId ?? ''}|${serie3 ? 'serie' : ''}|${vueProfil}|${decouverte ? 'decouverte' : ''}`} />
      <AnnonceXp celebrer={settings.celebrations} />
      {etat === 'complet' && supabase && compteId && <Suspense fallback={null}><FeteTitre db={supabase} userId={compteId} celebrer={settings.celebrations} /></Suspense>}
      {/* Pendant une partie ou une activité, comme chez chess.com : pas de barre de navigation, « ‹ » ramène d'où l'on vient. */}
      {!plein && <BarreNav actif={ongletVu} pastilles={pastilles}
        onChoisir={o => { const e = aFaire.find(x => x.pastille && x.onglet === o); if (e) ouvrirAFaire(e, 'onglet'); go(o); }} />}
      {repliHorsLigne && (
        <Suspense fallback={null}>
          <RepliHorsLigne nom={OPPONENTS.find(o => o.id === repliHorsLigne)?.nom ?? ''} caillou={REPLI_HORS_LIGNE}
            onCaillou={() => { track(EVENTS.repliHorsLigne, { adversaire: repliHorsLigne, choix: 'caillou' }); setRepliHorsLigne(null); lancer('ordi', REPLI_HORS_LIGNE); }}
            onPlusTard={() => { track(EVENTS.repliHorsLigne, { adversaire: repliHorsLigne, choix: 'plus_tard' }); setRepliHorsLigne(null); }} />
        </Suspense>
      )}
      {aide && (
        <Suspense fallback={null}>
          {/* Pendant une activité (partie, placement, découverte, introduction), pas de leçon depuis l'aide : on ne la quitte pas. */}
          <FeuilleAide key={aide.n} ouverture={aide} onFermer={() => setAide(null)} leconCourante={lessonId}
            onLecon={horsAide ? undefined : id => { setAide(null); ouvrirLecon(id); }}
            onRegles={horsAide ? undefined : () => { setAide(null); ouvrirIntro('complete', 'aide'); }} />
        </Suspense>
      )}
      <ConsentModal visible={fenetreVisible({ consent, ignoree: accordIgnore, enPartie: enPartie || enPartagee || (introRegles !== null && !playing) || (tab === 'problemes' && duJourOuvert) || (etudeRecue && tab === 'profil' && vueProfil === 'etude'), surConditions: tab === 'profil' && vueProfil === 'conditions' })}
        onConditions={() => ouvrirConditions()} onIgnorer={() => setAccordIgnore(true)} />

    </>
  );
}
