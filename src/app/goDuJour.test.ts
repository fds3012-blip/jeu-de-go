import { describe, expect, it } from 'vitest';
import { ALL_PUZZLES, BASE_PUZZLES, CALENDRIER_GO_DU_JOUR, estGoDuJour } from '../content/puzzles';
import { parsePuzzles } from '../data/puzzles';
import { toLabel } from '../go/coords';
import { DEBUTANT, dateParis, numeroDuJour, numeroDuLien, problemeDeVersion, problemeDuNumero, serieApres, serieVivante, textePartage, versionDuLien } from './goDuJour';
import { niveau } from './problemes';

const liste = parsePuzzles(BASE_PUZZLES);

describe('numéro du Go du jour', () => {
  it('vaut 1 le jour du lancement, puis +1 par jour', () => {
    expect(numeroDuJour(new Date('2026-09-27T10:00:00+02:00'))).toBe(1);
    expect(numeroDuJour(new Date('2026-09-28T10:00:00+02:00'))).toBe(2);
    expect(numeroDuJour(new Date('2026-10-27T10:00:00+01:00'))).toBe(31); // passage à l'heure d'hiver
  });

  it('change à minuit à Paris, pas à minuit UTC ni à minuit de l’appareil', () => {
    // 23 h 59 à Paris le 27 = 21 h 59 UTC ; minuit à Paris le 28 = 22 h 00 UTC le 27.
    expect(numeroDuJour(new Date('2026-09-27T21:59:00Z'))).toBe(1);
    expect(numeroDuJour(new Date('2026-09-27T22:00:00Z'))).toBe(2);
    expect(dateParis(new Date('2026-09-27T22:00:00Z'))).toBe('2026-09-28');
  });

  it('ne dépend pas du fuseau de l’appareil (le calcul passe par Intl et Europe/Paris)', () => {
    // Le même instant vu depuis New York (18 h le 27) ou Tokyo (7 h le 28) : un seul numéro, celui de Paris.
    const instant = new Date('2026-09-27T22:30:00Z');
    const ny = new Intl.DateTimeFormat('en-CA', { timeZone: 'America/New_York', day: '2-digit' }).format(instant);
    const tokyo = new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Tokyo', day: '2-digit' }).format(instant);
    expect([ny, tokyo]).toEqual(['27', '28']);
    expect(numeroDuJour(instant)).toBe(2);
  });

  it('lit le numéro d’un lien partagé', () => {
    expect(numeroDuLien('?go-du-jour=12')).toBe(12);
    expect(numeroDuLien('?x=1&go-du-jour=1')).toBe(1);
    expect(numeroDuLien('?go-du-jour=abc')).toBeNull();
    expect(numeroDuLien('?go-du-jour=-3')).toBeNull();
    expect(numeroDuLien('')).toBeNull();
    // Variante courte, plus facile à taper : `/?godujour=42`.
    expect(numeroDuLien('?godujour=42')).toBe(42);
    expect(numeroDuLien('?godujour=x')).toBeNull();
  });
});

describe('problème du Go du jour', () => {
  it('est déterministe : même numéro, même problème, quel que soit l’ordre de la liste', () => {
    const melangee = [...liste].reverse();
    for (let n = 1; n <= 20; n++) expect(problemeDuNumero(melangee, n)?.id).toBe(problemeDuNumero(liste, n)?.id);
    expect(problemeDuNumero(liste, 1)?.id).toBe('b1');
    expect(problemeDuNumero(liste, 2)?.id).toBe('b2');
    expect(problemeDuNumero(liste, 7)?.id).toBe('b1');
  });

  it('un nouveau lot (id qui trie avant, difficulté basse) ne change pas les jours déjà prévus (#91)', () => {
    const calendrier = ['b1', 'b2', 'b3', 'b4', 'b5', 'b6'];
    const avant = calendrier.map(id => ({ id }));
    const lot = [{ id: 'a01' }, { id: 'a02' }];
    for (let n = 1; n <= 6; n++) {
      expect(problemeDuNumero([...lot, ...avant], n, [...calendrier, 'a01', 'a02'])?.id).toBe(problemeDuNumero(avant, n, calendrier)?.id);
    }
    // Les jours suivants passent aux nouveaux problèmes, dans leur ordre d'arrivée.
    expect(problemeDuNumero([...lot, ...avant], 7, [...calendrier, 'a01', 'a02'])?.id).toBe('a01');
  });

  it('même jour à Paris, même problème ; le lendemain, un autre', () => {
    const matin = problemeDuNumero(liste, numeroDuJour(new Date('2026-09-27T06:00:00+02:00')));
    const soir = problemeDuNumero(liste, numeroDuJour(new Date('2026-09-27T23:30:00+02:00')));
    const demain = problemeDuNumero(liste, numeroDuJour(new Date('2026-09-28T00:01:00+02:00')));
    expect(soir).toBe(matin);
    expect(demain).not.toBe(matin);
  });

  it('deux appareils, même jour à Paris mais fuseaux différents : même numéro, même problème', () => {
    // Paris 00 h 30 le 29 : New York est encore le 28 à 18 h 30, Tokyo déjà le 29 à 7 h 30.
    const a = new Date('2026-09-28T22:30:00Z');
    const b = new Date('2026-09-29T09:00:00+09:00');
    expect(numeroDuJour(a)).toBe(3);
    expect(numeroDuJour(b)).toBe(3);
    expect(problemeDuNumero(liste, numeroDuJour(a))).toBe(problemeDuNumero(liste, numeroDuJour(b)));
    // Une minute avant minuit à Paris : encore le n° 2.
    expect(numeroDuJour(new Date('2026-09-28T21:59:00Z'))).toBe(2);
  });

  it('liste vide : pas de problème', () => {
    expect(problemeDuNumero([], 1)).toBeUndefined();
  });
});

describe('série et texte de partage', () => {
  it('la série monte si la veille est réussie, sinon repart à 1', () => {
    expect(serieApres(null, 5)).toEqual({ dernier: 5, jours: 1 });
    expect(serieApres({ dernier: 4, jours: 2 }, 5)).toEqual({ dernier: 5, jours: 3 });
    expect(serieApres({ dernier: 5, jours: 3 }, 5)).toEqual({ dernier: 5, jours: 3 });
    expect(serieApres({ dernier: 2, jours: 9 }, 5)).toEqual({ dernier: 5, jours: 1 });
    expect(serieVivante({ dernier: 4, jours: 2 }, 5)).toBe(2);
    expect(serieVivante({ dernier: 3, jours: 2 }, 5)).toBe(0);
    expect(serieVivante(null, 5)).toBe(0);
  });

  it('suit le format attendu, avec le lien', () => {
    const p = textePartage(1, 1, 3);
    expect(p.texte).toBe('Go du jour n° 1 · résolu en 1 essai · série 3 🔥');
    // #364 : lien court, avec sa page d'aperçu au numéro du jour.
    expect(p.url).toBe('https://mochi-go.app/j/1');
    expect(p.complet).toBe(`${p.texte}\n${p.url}`);
    expect(textePartage(42, 2, 7).texte).toBe('Go du jour n° 42 · résolu en 2 essais · série 7 🔥');
  });

  it('ne révèle jamais la coordonnée de la réponse', () => {
    for (let n = 1; n <= liste.length; n++) {
      const pz = problemeDuNumero(liste, n)!;
      const { complet } = textePartage(n, 2, 4);
      for (const r of pz.answers) {
        const label = toLabel(r, pz.size);
        expect(complet).not.toMatch(new RegExp(`\\b${label}\\b`, 'i'));
      }
      expect(complet).not.toMatch(/\b[A-HJ-T](1[0-9]|[1-9])\b/);
    }
  });
});

describe('version Débutant (#743)', () => {
  const tous = parsePuzzles(ALL_PUZZLES).filter(p => estGoDuJour(p.id));

  it('chaque problème est « Facile », en 9 × 9, dans le calendrier, et ne paraît qu’une fois par tour', () => {
    expect(new Set(DEBUTANT).size).toBe(DEBUTANT.length);
    for (const id of DEBUTANT) {
      const p = tous.find(x => x.id === id);
      expect(p && { taille: p.size, crans: niveau(p.difficulty).crans }, id).toEqual({ taille: 9, crans: 1 });
    }
  });

  it('sur deux ans : toujours un problème facile, jamais celui de « Pour tous », jamais deux jours de suite le même', () => {
    let veille = '';
    for (let n = 1; n <= 730; n++) {
      const d = problemeDeVersion(tous, n, 'debutant')!;
      expect(DEBUTANT, `n° ${n}`).toContain(d.id);
      expect(d.id, `n° ${n}`).not.toBe(problemeDeVersion(tous, n, 'tous')!.id);
      expect(d.id, `n° ${n}`).not.toBe(veille);
      veille = d.id;
    }
  });

  it('« Pour tous » : les nos 1 à 109 ne changent pas, puis chaque problème passe une fois, 3 jours très durs d’affilée au plus', () => {
    const jours = CALENDRIER_GO_DU_JOUR.map((_, i) => problemeDuNumero(tous, i + 1)!);
    expect(jours.slice(0, 109).map(p => p.id)).toEqual(CALENDRIER_GO_DU_JOUR.slice(0, 109));
    expect(jours.map(p => p.id).sort()).toEqual([...CALENDRIER_GO_DU_JOUR].sort());
    expect(numeroDuJour(new Date('2027-01-14T12:00:00+01:00'))).toBe(110);
    let suite = 0;
    for (const p of jours.slice(109)) {
      suite = p.difficulty >= 1100 ? suite + 1 : 0;
      expect(suite, p.id).toBeLessThanOrEqual(3);
    }
    // Ordre publié : ces trois jours ne doivent plus bouger.
    expect(jours.slice(109, 112).map(p => p.id)).toEqual([49, 128, 25].map(i => CALENDRIER_GO_DU_JOUR[109 + i]));
  });

  it('le partage dit la version, et son lien rouvre le même problème', () => {
    const p = textePartage(90, 1, 0, 'debutant');
    expect(p.texte).toBe('Go du jour débutant n° 90 · résolu en 1 essai');
    expect(p.url).toBe('https://mochi-go.app/j/90?niveau=debutant');
    expect(versionDuLien('?niveau=debutant&go-du-jour=90')).toBe('debutant');
    expect(versionDuLien('?go-du-jour=90')).toBe('tous');
  });
});
