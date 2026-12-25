// « Ton plus beau coup » (#760) : en fin de partie contre l'ordi, une carte rejoue le coup en 3 secondes, une fois ;
// un toucher l'ouvre en grand, où on le rejoue et où l'on partage son image. Après une défaite aussi : on repart avec
// quelque chose de réussi. Chargé avec l'écran de fin seulement. Mouvements réduits : la position du coup, immobile.
import { useEffect, useId, useMemo, useRef, useState } from 'react';
import type { Position } from '../go/rules';
import { imagesDuRejeu, plusBeauCoup, type BeauCoup as Coup } from '../app/beauCoup';
import { partagerFichier } from '../app/partagerFichier';
import { nomFichierImage } from '../app/partage';
import { EVENTS, track } from '../data/analytics';
import { langue } from '../content/i18n';
import { tp } from '../content/i18n/partage';
import { Board } from './Board';
import { mouvementsReduits } from './defilement';
import { playCapture, playStone } from './sound';
import { fr } from './typo';
import './partage.css';
import './beauCoup.css';

/** Position à montrer, du début du rejeu à sa fin. `tour` change pour rejouer. */
function useRejeu(coup: number, total: number, tour: number, surCoup?: () => void): number {
  const [reduit] = useState(mouvementsReduits);
  const images = useMemo(() => imagesDuRejeu(coup, total), [coup, total]);
  const [k, setK] = useState(reduit ? coup : images[0].position);
  const rappel = useRef(surCoup);
  useEffect(() => { rappel.current = surCoup; });
  useEffect(() => {
    if (reduit) return;
    const minuteries = images.map(i => window.setTimeout(() => { setK(i.position); if (i.position === coup) rappel.current?.(); }, i.a));
    return () => minuteries.forEach(m => window.clearTimeout(m));
  }, [images, coup, tour, reduit]);
  return k;
}

export function BeauCoup({ histoire, depuis }: { histoire: readonly Position[]; depuis: string }) {
  const beau = useMemo(() => plusBeauCoup(histoire), [histoire]);
  return beau && <Carte histoire={histoire} beau={beau} depuis={depuis} />;
}

const quoi = (b: Coup) => tp(b.n === 1 && (b.genre === 'capture' || b.genre === 'capture-save') ? `beau.${b.genre}1` : `beau.${b.genre}`, { n: b.n });

function Carte({ histoire, beau, depuis }: { histoire: readonly Position[]; beau: Coup; depuis: string }) {
  const [ouvert, setOuvert] = useState(false);
  const k = useRejeu(beau.coup, histoire.length - 1, 0);
  const p = histoire[k];
  return <>
    <button type="button" className="beau-carte" aria-haspopup="dialog" aria-label={fr(tp('beau.voir', { quoi: quoi(beau), coup: beau.coup }))}
      onClick={() => { track(EVENTS.beauCoupRevu, { genre: beau.genre, n: beau.n, depuis }); setOuvert(true); }}>
      <span className="beau-mini" aria-hidden="true"><Board size={p.size} board={p.board} marks={{ last: p.lastMove }} coordonnees={false} /></span>
      <span><b>{tp('beau.titre')}</b><small>{fr(quoi(beau))}</small></span>
    </button>
    {ouvert && <Feuille histoire={histoire} beau={beau} onFermer={() => setOuvert(false)} />}
  </>;
}

function Feuille({ histoire, beau, onFermer }: { histoire: readonly Position[]; beau: Coup; onFermer: () => void }) {
  const ref = useRef<HTMLDialogElement>(null), id = useId();
  const [tour, setTour] = useState(0), [etat, setEtat] = useState(''), [occupe, setOccupe] = useState(false);
  const [reduit] = useState(mouvementsReduits);
  const son = () => { if (beau.genre.startsWith('capture')) playCapture(beau.n, true); else playStone(histoire[beau.coup].lastMove ?? 0, histoire[0].size); };
  const p = histoire[useRejeu(beau.coup, histoire.length - 1, tour, son)];
  useEffect(() => { const d = ref.current; if (d && !d.open) d.showModal?.(); }, []);

  async function partager() {
    setOccupe(true);
    try {
      const montre = histoire[beau.coup];
      const { creerImage } = await import('../app/imagePartie');
      const blob = await creerImage({ size: montre.size, board: montre.board, dernier: montre.lastMove, coup: beau.coup, noir: '', blanc: '', langue: langue(),
        etude: { etiquette: tp('beau.image'), titre: quoi(beau) } });
      const moyen = await partagerFichier(new File([blob], nomFichierImage('mochi-go', new Date()), { type: 'image/png' }), tp('beau.image'));
      if (moyen !== 'annule') track(EVENTS.partageEnvoye, { objet: 'beau_coup', moyen, mode: 'ordi' });
      setEtat(moyen === 'telechargement' ? tp('partage.telecharge') : moyen === 'annule' ? '' : tp('partage.envoye'));
    } catch {
      track(EVENTS.partageEchoue, { objet: 'beau_coup', raison: 'canvas', mode: 'ordi' });
      setEtat(tp('partage.erreur.image'));
    }
    setOccupe(false);
  }

  return (
    <dialog ref={ref} className="partage" aria-labelledby={id} onClose={onFermer} onClick={e => { if (e.target === ref.current) ref.current?.close(); }}>
      <div className="partage-feuille">
        <div className="partage-tete">
          <h2 id={id} tabIndex={-1}>{tp('beau.titre')}</h2>
          <button type="button" className="lien partage-fermer" onClick={() => ref.current?.close()}>{tp('partage.fermer')}</button>
        </div>
        <p className="beau-quoi">{fr(quoi(beau))}</p>
        <div className="beau-grand"><Board size={p.size} board={p.board} marks={{ last: p.lastMove }} coordonnees={false} /></div>
        <div className="row">
          {!reduit && <button type="button" className="btn" onClick={() => setTour(n => n + 1)}>{tp('beau.rejouer')}</button>}
          <button type="button" className="btn primary" onClick={() => { void partager(); }} disabled={occupe} aria-busy={occupe}>{tp('beau.partager')}</button>
        </div>
        <p className="partage-etat" role="status" aria-live="polite">{fr(etat)}</p>
      </div>
    </dialog>
  );
}
