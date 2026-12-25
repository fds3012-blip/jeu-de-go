import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { SEUIL_TOUS, VERSION_KEY, choisirVersion } from './versionDuJour';

const base = { numero: 90, fait: false, garde: null, cote: null, connaitGo: null };

describe('version du Go du jour proposée (#743)', () => {
  it('nouveau joueur : Débutant, sauf « Je sais jouer »', () => {
    expect(choisirVersion(base)).toBe('debutant');
    expect(choisirVersion({ ...base, connaitGo: 'jamais' })).toBe('debutant');
    expect(choisirVersion({ ...base, connaitGo: 'un_peu' })).toBe('debutant');
    expect(choisirVersion({ ...base, connaitGo: 'sait' })).toBe('tous');
  });

  it('dès qu’un problème est noté, la cote décide, même après « Je sais jouer »', () => {
    expect(choisirVersion({ ...base, connaitGo: 'sait', cote: { cote: 400, essais: 3 } })).toBe('debutant');
    expect(choisirVersion({ ...base, connaitGo: 'jamais', cote: { cote: SEUIL_TOUS, essais: 9 } })).toBe('tous');
    expect(choisirVersion({ ...base, cote: { cote: SEUIL_TOUS - 1, essais: 9 } })).toBe('debutant');
  });

  it('le choix du joueur passe avant son niveau', () => {
    expect(choisirVersion({ ...base, garde: { choix: 'tous' } })).toBe('tous');
    expect(choisirVersion({ ...base, garde: { choix: 'debutant' }, cote: { cote: 1500, essais: 30 } })).toBe('debutant');
  });

  it('fait : la version réussie aujourd’hui, même si le choix a changé ; sans repère, le problème commun', () => {
    expect(choisirVersion({ ...base, fait: true, garde: { choix: 'tous', fait: [90, 'debutant'] } })).toBe('debutant');
    expect(choisirVersion({ ...base, fait: true, garde: { fait: [89, 'debutant'] } })).toBe('tous');
    expect(choisirVersion({ ...base, fait: true })).toBe('tous');
    // Le lendemain, le repère de la veille ne compte plus.
    expect(choisirVersion({ ...base, numero: 91, garde: { fait: [90, 'tous'] } })).toBe('debutant');
  });

  it('stockage abîmé : pas d’erreur', () => {
    for (const garde of ['x', 3, [], { choix: 'autre' }]) expect(choisirVersion({ ...base, garde })).toBe('debutant');
  });

  it('la clé est citée dans la politique de confidentialité', () => {
    expect(readFileSync('docs/juridique/politique-confidentialite.md', 'utf8')).toContain(`\`${VERSION_KEY}\``);
  });
});
