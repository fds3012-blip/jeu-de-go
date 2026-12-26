import { describe, expect, it } from 'vitest';
import { JOURS_POSES, prochainsRappels } from './planRappels';

const jours = (d: Date, heure: number, fait = false) => prochainsRappels(d, heure, fait).map(r => r.jour);

describe('rappels posés sur le téléphone', () => {
  it('commence aujourd’hui si l’heure n’est pas passée, un par jour à l’heure choisie', () => {
    const r = prochainsRappels(new Date(2026, 11, 26, 10, 30), 18, false);
    expect(r).toHaveLength(JOURS_POSES);
    expect(r[0]).toEqual({ le: new Date(2026, 11, 26, 18), jour: '2026-12-26' });
    expect(new Set(r.map(x => x.jour)).size).toBe(JOURS_POSES);
    expect(r.every(x => x.le.getHours() === 18 && x.le.getMinutes() === 0)).toBe(true);
  });
  it('commence demain si l’heure est passée (18 h pile compris) ou si le joueur a déjà joué', () => {
    expect(jours(new Date(2026, 11, 26, 18), 18)[0]).toBe('2026-12-27');
    expect(jours(new Date(2026, 11, 26, 20), 18)[0]).toBe('2026-12-27');
    expect(jours(new Date(2026, 11, 26, 8), 9, true)[0]).toBe('2026-12-27');
  });
  it('passe le mois et l’année', () => {
    expect(jours(new Date(2026, 11, 30, 8), 9).slice(0, 4)).toEqual(['2026-12-30', '2026-12-31', '2027-01-01', '2027-01-02']);
  });
  it('garde l’heure du téléphone au changement d’heure (28 mars 2027)', () => {
    expect(prochainsRappels(new Date(2027, 2, 25, 8), 9, false).every(x => x.le.getHours() === 9)).toBe(true);
  });
});
