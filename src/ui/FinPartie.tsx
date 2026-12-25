// Écran de fin de partie (issue #40, phase 5 ; docs/design/v2/direction.md, section 6 « Fin de partie »).
// Le plateau final, avec ses territoires, sert de fond sous un voile ; par-dessus, une seule colonne centrée :
// sceau (et tampon « BATTU » qui s'imprime), titre, écart, bilan en une phrase, leçon de Mochi, un bouton en relief.
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { PortraitMochi } from './Portrait';
import { Confettis } from './Confettis';
import { mouvementsReduits, useDefilement } from './defilement';
import { PastilleXp } from './PastilleXp';
import { AdversaireOuvert, type Ouvre } from './AdversaireOuvert';
import { Sceau } from './Sceau';
import { terminerFete, useFile } from './celebrations';
import { t } from '../content/i18n/secondaires';
import './fin.css';

interface Props {
  /** Plateau final (avec territoires). */
  fond: ReactNode;
  /** Sceau de l'adversaire en 108 px, ou pierre du vainqueur. */
  sceau: ReactNode;
  /** Texte du tampon (« BATTUE »), seulement après une victoire. */
  tampon?: string | null;
  titre: string;
  /** Écart en points (il défile), mis en forme par `texteMarge`. Sans écart : `sousTitre` seul (« par abandon »). */
  marge?: number | null;
  texteMarge?: (v: number) => string;
  sousTitre?: string;
  /** #U4 : la série du jour, dite une fois quand cette partie vient de l'allumer (« 2 jours de série · À demain »). */
  serie?: ReactNode;
  /** Bilan en une phrase ; rien quand il n'y a rien à fêter (#631). */
  bilan?: ReactNode;
  /** Leçon de la partie par Mochi (texte et, au besoin, un lien vers une leçon). */
  mochi?: ReactNode;
  /** #760 : « Ton plus beau coup », rejoué dans une carte. */
  beauCoup?: ReactNode;
  /** L'action principale : un seul bouton en relief. */
  action: ReactNode;
  /**
   * #U8 : la victoire vient d'ouvrir un nouvel adversaire. Le bouton principal passe d'abord par son écran
   * (portrait dévoilé, une phrase), dont le bouton lance la partie.
   */
  ouvre?: Ouvre;
  onRevoir?: () => void;
  onAccueil: () => void;
  /** Texte du lien de retour (« Accueil » par défaut ; « Apprendre » pour la partie guidée, #589). */
  libelleRetour?: string;
  /** Confettis (victoire, réglage « Célébrations » activé). Jamais avec les mouvements réduits. */
  confettis?: boolean;
  /** Sous les liens, discret : proposition d'installer l'app après une première victoire (#178). */
  apres?: ReactNode;
}

export function FinPartie({ fond, sceau, tampon, titre, marge, texteMarge, sousTitre, serie, bilan, mochi, beauCoup, action, ouvre, onRevoir, onAccueil, libelleRetour, confettis = false, apres }: Props) {
  const [reduit] = useState(mouvementsReduits);
  const titreRef = useRef<HTMLHeadingElement>(null);
  const sceauRef = useRef<HTMLDivElement>(null);
  const [gerbe, setGerbe] = useState<null | { x: number; y: number }>(null);
  const [gerbeFinie, setGerbeFinie] = useState(false);
  const [ouvreVu, setOuvreVu] = useState(false);
  const v = useDefilement(marge ?? 0, 600, !reduit && marge != null);
  // Recette du 02/10 au soir (L5) : l'XP de la partie se posait en haut de l'écran, sur la ligne des lettres du plateau.
  // Elle se lit ici, sous le résultat, et y reste (l'annonce flottante s'efface quand cet écran est là : fin.css).
  // #544 : l'XP lue ici reste à l'écran ; son tour dans la file s'arrête donc tout de suite. Avant, la fête « Niveau N ! »
  // attendait les 2,4 s de la pastille flottante (que cet écran n'affiche pas) : un toucher sur « Rejouer » ou
  // « Défier… » pendant ce temps relançait une partie, et la fête restait en file jusqu'à la fin de la suivante.
  const actif = useFile().actif;
  const [xp, setXp] = useState<{ points: number; bonus: number } | null>(null);
  useEffect(() => {
    if (actif?.genre !== 'xp') return;
    setXp({ points: actif.points, bonus: actif.bonus });
    terminerFete('xp');
  }, [actif]);

  // Le lecteur d'écran annonce le résultat : le focus va au titre.
  useEffect(() => { titreRef.current?.focus({ preventScroll: true }); }, []);
  // La gerbe part du sceau, au moment où le tampon frappe (après 360 ms).
  useEffect(() => {
    if (!confettis || reduit) return;
    const t = window.setTimeout(() => {
      const r = sceauRef.current?.getBoundingClientRect();
      setGerbe(r ? { x: r.left + r.width / 2, y: r.top + r.height / 2 } : { x: window.innerWidth / 2, y: window.innerHeight * 0.4 });
    }, 360);
    return () => window.clearTimeout(t);
  }, [confettis, reduit]);

  return (
    <section className="fin" aria-labelledby="fin-titre">
      <div className="fin-fond">
        {fond}
        <div className="fin-voile" aria-hidden="true" />
      </div>
      <div className="fin-feuille">
        <div className="fin-sceau" ref={sceauRef}>
          {sceau}
          {tampon && <span className="fin-tampon">{tampon}</span>}
        </div>
        <h2 id="fin-titre" className="fin-titre" ref={titreRef} tabIndex={-1}>{titre}</h2>
        {marge != null && texteMarge ? (
          <p className="fin-marge">
            <span aria-hidden="true">{texteMarge(v)}</span>
            <span className="sr-only">{texteMarge(marge)}</span>
          </p>
        ) : sousTitre && <p className="fin-marge">{sousTitre}</p>}
        <div className="fin-xp" role="status" aria-live="polite">{xp && <PastilleXp points={xp.points} bonus={xp.bonus} anime={!reduit} />}</div>
        {serie}
        {bilan && <p className="fin-bilan">{bilan}</p>}
        {mochi && (
          <div className="fin-mochi">
            <PortraitMochi taille={44} decoratif />
            <div>{mochi}</div>
          </div>
        )}
        {beauCoup}
        <div className="fin-action">
          {ouvre
            ? <button type="button" className="cta" onClick={() => setOuvreVu(true)}><Sceau id={ouvre.id} taille={30} />{ouvre.libelle}</button>
            : action}
        </div>
        <div className="fin-liens">
          {onRevoir && <button type="button" className="lien" onClick={onRevoir}>{t('fin.revoir')}</button>}
          <button type="button" className="lien lien-discret" onClick={onAccueil}>{libelleRetour ?? t('fin.accueil')}</button>
        </div>
        {apres}
      </div>
      {ouvre && ouvreVu && <AdversaireOuvert ouvre={ouvre} celebrer={confettis} onPlusTard={() => setOuvreVu(false)} />}
      {gerbe && !gerbeFinie && <Confettis origine={gerbe} onFin={() => setGerbeFinie(true)} />}
    </section>
  );
}
