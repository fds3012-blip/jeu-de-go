// Accueil (issues #23 et #40, phase 4) : la réplique de l'adversaire, l'action principale, et l'échelle des adversaires.
import { fr } from '../ui/typo';
import { nombre, t } from '../content/i18n';
import { battu, type Bilan } from './bilan';
import { estRetour, repliqueDuJour } from './flamme';

/** Historique minimal des parties, gardé en localStorage. `ordi` : parties contre l'ordi lancées (#160, voir equilibrage.ts). */
/**
 * `fin` (#757) : écart de la dernière partie finie contre `dernier`, en points, vu du joueur (négatif : perdue) ; absent
 * après un abandon ou une égalité, et dès qu'une nouvelle partie est lancée.
 */
export interface Parties { n: number; dernier?: string; ordi?: number; fin?: number }
export const PARTIES_KEY = 'go.parties.v1';
/** Bulle « but du jeu » affichée une seule fois, au début de la première partie contre l'ordi. */
export const INTRO_KEY = 'go.intro-but.v1';

export const introBut = (nom: string) =>
  fr(t('accueil.introBut', { nom }));

export interface Accueil {
  /** Réplique de l'adversaire, dans sa bulle sur le plateau d'accueil. */
  bulle: string;
  /** Libellé visible de l'action principale : une seule ligne, même sur iPhone SE (issue #85). */
  cta: string;
  /** Nom accessible du bouton : le libellé visible, complété par l'adversaire quand le sceau le porte (WCAG 2.5.3). */
  ctaNom: string;
  /** Nouveau joueur : ni partie ni leçon. */
  nouveau: boolean;
}

/**
 * Textes de l'accueil (espaces fines insécables avant ? ! : grâce à `fr`). L'adversaire parle, et sa réplique
 * invite à la même action que le bouton principal. Issue #119 : elle ne dit plus de toucher le plateau,
 * pour qu'il n'y ait qu'une seule action principale.
 * - Nouveau joueur (aucune partie, aucune leçon) : première pierre au centre.
 * - Leçons faites mais aucune partie : on l'invite à sa première partie.
 * - Partie de découverte finie (`decouverte`, #757) mais aucune partie contre l'ordi : il a déjà joué, l'accueil le sait.
 * - Joueur qui revient : « Rejouer contre X » si c'est son dernier adversaire et qu'une partie contre lui est finie
 *   (`adv.fini`, #309), sinon « Jouer contre X ».
 */
/** Contexte du jour (issue #213) : la bulle change selon le jour, le Go du jour et le retour après une absence. */
export interface Jour {
  /** Numéro du Go du jour d'aujourd'hui. */
  numero: number;
  /** Jours depuis la visite précédente (0 : déjà venu aujourd'hui ou hier, ou premier passage). */
  absence: number;
  duJourFait: boolean;
  titreDuJour?: string;
  /** #695 : jours de série jusqu'ici (série vivante, avec le Go du jour d'aujourd'hui s'il est fait). 0 ou absent : pas de série. */
  serie?: number;
}

/**
 * Phrase de la bulle du joueur qui revient (#695, U2) :
 * - après une absence (3 jours ou plus) : un accueil chaleureux, sans reproche, choisi par jour ;
 * - sinon, l'état du jour en une phrase, quel que soit le mode du bouton : la série en jeu (« Série de 6 jours. Un Go
 *   du jour et c'est 7. »), un nouveau Go du jour, ou « Fait pour aujourd'hui. À demain ! ». Jamais de reproche ni de
 *   compte à rebours. Le bouton dit déjà la partie (#236, N4) ; la bulle dit ce qui change d'un jour à l'autre.
 * Sans Go du jour connu, la bulle invite à la partie, comme le bouton.
 */
/** #757 : pendant les premières parties contre l'ordi, l'adversaire se souvient de la dernière au lieu de l'état du jour. */
const PARTIES_SOUVENIR = 3;
/** Défaite « de peu » : on dit l'écart, il donne envie de rejouer. Au-delà, on ne le remue pas. */
const ECART_DE_PEU = 10;

function souvenir(p: Parties): string | null {
  if (p.fin === undefined || (p.ordi ?? p.n) > PARTIES_SOUVENIR) return null;
  if (p.fin > 0) return t('accueil.bulle.gagnee');
  return -p.fin <= ECART_DE_PEU ? t('accueil.bulle.dePeu', { n: -p.fin, points: nombre(-p.fin) }) : t('accueil.bulle.revanche');
}

function bulleDuJour(jour: Jour, rejouer: boolean, plateau: string, passe: string | null): string {
  if (estRetour(jour.absence)) {
    return repliqueDuJour([
      () => t('accueil.bulle.retour.0'),
      () => t('accueil.bulle.retour.1', { plateau }),
      () => t('accueil.bulle.retour.2'),
    ], jour.numero)();
  }
  if (passe) return passe;
  if (jour.duJourFait) return t('accueil.etat.fait');
  if (jour.titreDuJour === undefined) return t(rejouer ? 'accueil.bulle.rejouer' : 'accueil.bulle.jouer', { plateau });
  const serie = Math.floor(jour.serie ?? 0);
  return serie > 0 ? t('accueil.etat.serie', { n: serie, suivant: serie + 1 }) : t('accueil.etat.nouveau');
}

export function accueil(parties: Parties, lecons: number, adv: { id: string; nom: string; fini?: boolean }, taille: number, jour?: Jour, decouverte = false): Accueil {
  const plateau = `${taille}\u00A0×\u00A0${taille}`; // insécables : « 9 × 9 » ne se coupe pas
  if (parties.n === 0) {
    if (decouverte) {
      const jouer = t('accueil.cta.jouer', { nom: adv.nom });
      return { nouveau: false, cta: jouer, ctaNom: jouer, bulle: fr(t('accueil.bulle.decouverte')) };
    }
    // Le nom de l'adversaire est déjà juste au-dessus, en grand, et son sceau est dans le bouton.
    const cta = t('accueil.cta.premiere');
    const ctaNom = t('accueil.cta.premiereNom', { nom: adv.nom });
    // Accueil v3 : au tout premier lancement, c'est Mochi qui parle, et il fait la promesse du jeu en une phrase.
    if (lecons === 0) return { nouveau: true, cta, ctaNom, bulle: fr(t('accueil.promesse')) };
    return { nouveau: false, cta, ctaNom, bulle: fr(t('accueil.bulle.lecons', { n: lecons })) };
  }
  // #309 : une partie lancée puis quittée ne compte pas ; « Rejouer » attend une partie finie contre lui.
  const rejouer = parties.dernier === adv.id && adv.fini === true;
  const cta = t(rejouer ? 'accueil.cta.rejouer' : 'accueil.cta.jouer', { nom: adv.nom });
  return {
    nouveau: false,
    cta,
    ctaNom: cta,
    bulle: fr(jour ? bulleDuJour(jour, rejouer, plateau, rejouer ? souvenir(parties) : null) : t(rejouer ? 'accueil.bulle.rejouer' : 'accueil.bulle.jouer', { plateau })),
  };
}

export interface Echelon<T> {
  adv: T;
  battu: boolean;
  /** On peut le choisir. Pomme et Caillou le sont toujours ; ensuite, il faut avoir battu le précédent. */
  ouvert: boolean;
  /** Verrouillé : l'adversaire à battre d'abord (le premier ouvert et pas encore battu en dessous). */
  requis?: T;
}

/** Nombre d'adversaires ouverts d'office, quel que soit le bilan. */
export const OUVERTS_D_OFFICE = 2;

/** Échelle des adversaires, dans l'ordre, avec leur verrou calculé à partir du bilan (`go.bilan.v1`). */
// `ouverts` : adversaires ouverts d'office ; le placement (#283) ouvre l'échelle jusqu'à l'adversaire conseillé.
export function echelle<T extends { id: string }>(liste: readonly T[], bilan: Bilan, ouverts = OUVERTS_D_OFFICE): Echelon<T>[] {
  const out: Echelon<T>[] = [];
  liste.forEach((adv, i) => {
    const b = battu(bilan, adv.id);
    const ouvert = i < ouverts || battu(bilan, liste[i - 1].id);
    let requis: T | undefined;
    if (!ouvert) {
      // Le premier adversaire ouvert et pas encore battu, en remontant vers le bas de l'échelle.
      for (let j = i - 1; j >= 0 && !requis; j--) if (out[j].ouvert && !out[j].battu) requis = out[j].adv;
      requis ??= liste[i - 1];
    }
    out.push({ adv, battu: b, ouvert, requis });
  });
  return out;
}

/**
 * Adversaire réellement proposé : celui choisi s'il est ouvert, sinon celui qu'il faut battre d'abord.
 * (Un choix fait avant l'arrivée des verrous peut désigner un adversaire verrouillé.)
 */
export function adversaireOuvert<T extends { id: string }>(liste: readonly T[], bilan: Bilan, id: string, ouverts = OUVERTS_D_OFFICE): T {
  const e = echelle(liste, bilan, ouverts).find(x => x.adv.id === id);
  if (!e) return liste[0];
  return e.ouvert ? e.adv : (e.requis ?? liste[0]);
}
