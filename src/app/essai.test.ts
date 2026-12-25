import { describe, expect, it } from 'vitest';
import {
  LECONS_ESSAI, decider, etatCompte, libreSansCompte, lireEssai, noterFinDePartie, partiesTerminees,
} from './essai';

describe('essai sans compte (#343)', () => {
  it('les parties contre l’ordi (sans limite, #755), les leçons 1 à 3 et le Go du jour sont libres', () => {
    expect(LECONS_ESSAI).toBe(3);
    expect(libreSansCompte({ quoi: 'partie' })).toBe(true);
    expect(libreSansCompte({ quoi: 'lecon', rang: 0 })).toBe(true);
    expect(libreSansCompte({ quoi: 'lecon', rang: 2 })).toBe(true);
    expect(libreSansCompte({ quoi: 'lecon', rang: 3 })).toBe(false);
    expect(libreSansCompte({ quoi: 'go_du_jour' })).toBe(true);
  });

  it('le reste demande un compte, avec la bonne raison', () => {
    expect(decider({ quoi: 'partie' }, 'aucun')).toEqual({ ok: true });
    expect(decider({ quoi: 'lecon', rang: 3 }, 'aucun')).toEqual({ ok: false, raison: 'lecons' });
    expect(decider({ quoi: 'probleme' }, 'aucun')).toEqual({ ok: false, raison: 'problemes' });
    expect(decider({ quoi: 'placement' }, 'aucun')).toEqual({ ok: false, raison: 'placement' });
    expect(decider({ quoi: 'import' }, 'aucun')).toEqual({ ok: false, raison: 'import' });
    expect(decider({ quoi: 'defi' }, 'aucun')).toEqual({ ok: false, raison: 'defi' });
    expect(decider({ quoi: 'en_ligne' }, 'aucun')).toEqual({ ok: false, raison: 'en_ligne' });
  });

  it('une session anonyme ou sans pseudo reste à l’essai ; un compte complet ouvre tout', () => {
    expect(decider({ quoi: 'defi' }, 'anonyme').ok).toBe(false);
    expect(decider({ quoi: 'partie' }, 'sans_pseudo').ok).toBe(true);
    expect(decider({ quoi: 'partie' }, 'complet').ok).toBe(true);
    expect(decider({ quoi: 'defi' }, 'complet').ok).toBe(true);
    expect(decider({ quoi: 'lecon', rang: 11 }, 'complet').ok).toBe(true);
  });

  it('ne bloque pas pendant le chargement de la session', () => {
    expect(decider({ quoi: 'lecon', rang: 8 }, 'chargement').ok).toBe(true);
  });

  it('sans service de compte, tout est libre sauf le défi et le jeu en ligne', () => {
    expect(decider({ quoi: 'partie' }, 'aucun', false).ok).toBe(true);
    expect(decider({ quoi: 'probleme' }, 'aucun', false).ok).toBe(true);
    expect(decider({ quoi: 'defi' }, 'aucun', false)).toEqual({ ok: false, raison: 'defi' });
    expect(decider({ quoi: 'en_ligne' }, 'aucun', false)).toEqual({ ok: false, raison: 'en_ligne' });
  });

  it('compte les parties sur l’appareil, bilan d’avant #343 compris', () => {
    expect(lireEssai(null)).toEqual({ terminees: 0 });
    expect(lireEssai({ terminees: 'x' })).toEqual({ terminees: 0 });
    expect(lireEssai({ terminees: -4 })).toEqual({ terminees: 0 });
    expect(lireEssai({ terminees: 2.7 })).toEqual({ terminees: 2 });
    const e = noterFinDePartie(noterFinDePartie({ terminees: 0 }, {}, true), {}, true);
    expect(e).toEqual({ terminees: 2, suivi: true });
    expect(partiesTerminees(e, {})).toBe(2);
    expect(partiesTerminees({ terminees: 0 }, { pomme: { v: 2, d: 3 } })).toBe(5);
    expect(lireEssai({ terminees: 2, suivi: true })).toEqual({ terminees: 2, suivi: true });
    expect(lireEssai({ terminees: 2, suivi: 'oui' })).toEqual({ terminees: 2 });
  });

  it('recette du 02/10 : une partie finie sur un plateau presque vide n’est pas comptée, même si le bilan la garde', () => {
    // 1re partie : un coup puis deux passes, gagnée. Le bilan l'enregistre (victoire contre Pomme), pas le compteur.
    let bilan: Record<string, { v: number; d: number }> = {};
    let e = noterFinDePartie({ terminees: 0 }, bilan, false);
    bilan = { pomme: { v: 1, d: 0 } };
    expect(partiesTerminees(e, bilan)).toBe(0);
    // Puis 3 parties menées à leur terme.
    for (let i = 0; i < 3; i++) {
      e = noterFinDePartie(lireEssai(JSON.parse(JSON.stringify(e))), bilan, true);
      bilan = { pomme: { v: 1, d: i + 1 } };
    }
    expect(partiesTerminees(e, bilan)).toBe(3);
  });

  it('joueur d’avant #343 : le compteur part du bilan déjà joué, puis fait foi', () => {
    const avant = { pomme: { v: 1, d: 1 } };
    const e = noterFinDePartie({ terminees: 0 }, avant, true);
    expect(e).toEqual({ terminees: 3, suivi: true });
    expect(partiesTerminees(e, { pomme: { v: 1, d: 2 } })).toBe(3);
    // Partie trop courte d'un tel joueur : rien de perdu, rien de compté.
    expect(noterFinDePartie({ terminees: 0 }, avant, false)).toEqual({ terminees: 2, suivi: true });
  });

  it('état du compte : chargement, aucun, anonyme, sans pseudo, complet', () => {
    expect(etatCompte(undefined, undefined)).toBe('chargement');
    expect(etatCompte(null, undefined)).toBe('aucun');
    expect(etatCompte({ anonyme: true }, null)).toBe('anonyme');
    expect(etatCompte({ anonyme: false }, undefined)).toBe('chargement');
    expect(etatCompte({ anonyme: false }, null)).toBe('sans_pseudo');
    expect(etatCompte({ anonyme: false }, 'Florian')).toBe('complet');
  });
});
