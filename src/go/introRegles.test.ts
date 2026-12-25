// #523 : preuve de l'introduction des règles (src/content/introRegles.ts). Chaque position est rejouée avec le moteur
// de règles : libertés, captures, suicide interdit, ko interdit, score. Chaque chiffre et chaque coordonnée écrits dans
// les phrases (français et anglais) sont recalculés ici : changer une position sans changer sa phrase fait échouer ce test.
import { COLONNE_ET_LIGNE, CROISEMENT_NOM, ECRANS, ECRANS_GESTES, etapesIntro, KOMI_INTRO, LIBERTES_D4, leconIntro, motsIntro, NOTIONS, POSITIONS, PRISONNIERS, TERRITOIRE_NOIR } from '../content/introRegles';
import { imageDuGeste, imagesDemo } from '../content/demo';
import { traduire, type Cle } from '../content/i18n/secondaires';
import { KOMI_NORMAL } from '../app/equilibrage';
import { fromRows } from './position';
import { groupAt, play, type Position } from './rules';
import { fromLabel, toLabel } from './coords';
import { score } from './score';

const N = 7;
const at = (l: string) => fromLabel(l, N);
const ok = (r: Position | string): Position => { if (typeof r === 'string') throw new Error(r); return r; };
const libs = (pos: Position, l: string) => [...groupAt(pos.board, N, at(l)).liberties].map(p => toLabel(p, N)).sort();
const depart = (rows: string[]) => fromRows(rows).pos;
const vides = (pos: Position) => [...pos.board.keys()].filter(p => pos.board[p] === 0).map(p => toLabel(p, N));
/** Coups noirs légaux de la position, et ce qu'ils deviennent. */
const coupsLegaux = (pos: Position) => vides(pos).flatMap(l => { const r = play(pos, at(l)); return typeof r === 'string' ? [] : [{ l, r }]; });
const fr = (cle: string, v?: Record<string, string>) => traduire('fr', cle as Cle, v as never);
const en = (cle: string, v?: Record<string, string>) => traduire('en', cle as Cle, v as never);
/** L'écran d'une lettre (clé de ses textes), quelle que soit sa place dans le parcours. */
const ecran = (l: typeof ECRANS[number], v: 'complete' | 'express' = 'complete') => etapesIntro(v)[ECRANS.indexOf(l)];

describe('introduction des règles : forme', () => {
  it('10 écrans, un par notion, sur un plateau 7 × 7, dans les deux versions', () => {
    expect(NOTIONS).toHaveLength(10);
    expect(ECRANS).toHaveLength(10);
    expect(new Set(ECRANS).size).toBe(10);
    for (const v of ['complete', 'express'] as const) {
      const e = etapesIntro(v);
      expect(e).toHaveLength(10);
      for (const s of e) { expect(s.rows).toHaveLength(N); for (const r of s.rows) expect(r).toHaveLength(N); }
    }
  });

  it('chaque écran se valide par un geste : pose, toucher, coup ou réponse (aucun écran sans geste)', () => {
    for (const s of etapesIntro('complete')) {
      if (s.kind === 'info') expect(s.geste, s.text).toBeTruthy();
      else expect(['move', 'touche', 'quiz']).toContain(s.kind);
    }
  });

  /** Une étape sans ses phrases d'écran (avant, demande, après) : ce qui doit être identique dans les deux versions. */
  const sansPhrases = (s: ReturnType<typeof etapesIntro>[number]) => {
    const { text: _t, ...r } = s as typeof s & { fait?: string };
    delete (r as { fait?: string }).fait;
    if (r.kind === 'info' && r.geste && 'touche' in r.geste) r.geste = { ...r.geste, demande: '' };
    return r;
  };

  it('version express : mêmes positions, mêmes gestes et mêmes réponses ; phrases plus courtes', () => {
    const c = etapesIntro('complete'), x = etapesIntro('express');
    for (let i = 0; i < 10; i++) {
      expect(sansPhrases(x[i])).toEqual(sansPhrases(c[i]));
      expect(x[i].text.length, x[i].text).toBeLessThan(c[i].text.length);
      if (c[i].kind === 'info') {
        const [ci, xi] = [c[i], x[i]] as [typeof c[number] & { kind: 'info' }, typeof c[number] & { kind: 'info' }];
        expect(xi.fait!.length, xi.fait).toBeLessThan(ci.fait!.length);
        if (ci.geste && 'demande' in ci.geste) expect((xi.geste as { demande: string }).demande.length).toBeLessThan(ci.geste.demande!.length);
      }
    }
  });

  it('la pose se dit en une ou deux touches selon « Confirmer au doigt » (#710)', () => {
    const [deux, une] = [etapesIntro('complete', true)[1], etapesIntro('complete', false)[1]];
    expect(deux.text).toMatch(/touche-le encore/);
    expect(une.text).not.toMatch(/encore/);
    expect(etapesIntro('express', true)[1].text).toMatch(/encore/);
    expect(etapesIntro('express', false)[1].text).not.toMatch(/encore/);
  });

  it('chaque écran a un mot du go, tous différents, dans les deux langues (#710)', () => {
    const mots = motsIntro();
    expect(mots).toHaveLength(10);
    expect(new Set(mots).size).toBe(10);
    for (const m of mots) expect(m.trim().length).toBeGreaterThan(0);
    expect(mots.slice(0, 5)).toEqual(['Croisement', 'Tour de jeu', 'Territoire', 'Liberté', 'Capture']);
    expect(mots.slice(5)).toEqual(['Atari', 'Coup interdit', 'Ko', 'Passer', 'Compte']);
    for (const l of ECRANS) expect(en(`intro.${l}.mot`)).toMatch(/\w/);
    expect(en('intro.b.mot')).toBe('Liberty');
  });

  it('les démonstrations se jouent et chaque geste attend sur la bonne image', () => {
    for (const s of etapesIntro('complete')) {
      if (s.kind !== 'info' || !s.demo) continue;
      const images = imagesDemo(s.rows, s.demo);
      expect(images.length).toBeGreaterThan(1);
      if (s.geste) expect(imageDuGeste(s.rows, s.demo, [], s.geste)).toBeGreaterThanOrEqual(0);
    }
  });

  it('« Jamais joué » : trois gestes (poser, libertés, capturer), les mêmes écrans que la version complète', () => {
    expect(ECRANS_GESTES).toEqual(['a', 'b', 'c']);
    expect(etapesIntro('gestes')).toEqual([ecran('a'), ecran('b'), ecran('c')]);
    expect(motsIntro('gestes')).toEqual(['Tour de jeu', 'Liberté', 'Capture']);
  });

  it('ce qui suit les trois gestes ne suppose pas un mot qui n’y est pas appris (atari, ko, komi)', () => {
    for (const dire of [fr, en]) {
      const textes = ['mini.debut', 'mini.debut2', 'mini.encore', 'mini.prise', 'mini.aide.sauve', 'mini.aide.capture', 'intro.fin.niveau1Texte', 'intro.fin.niveau2Texte', 'intro.fin.gestesTexte'].map(c => dire(c));
      for (const t of textes) expect(t).not.toMatch(/\b(atari|ko|komi)\b/i);
    }
  });

  it('leçon hors du chemin : identifiant à part, titre traduit', () => {
    expect(leconIntro('complete').id).toBe('intro-regles');
    expect(leconIntro('express').id).toBe('intro-express');
    expect(leconIntro('complete').title).toBe('Les règles du go');
  });
});

describe('introduction des règles : chaque position prouvée par le moteur', () => {
  it('(a) poser : D4 puis E5, chacun son tour, sur les croisements', () => {
    const p1 = ok(play(depart(POSITIONS.poser), at('D4')));
    expect(p1.toPlay).toBe(2);
    const p2 = ok(play(p1, at('E5')));
    expect(p2.board[at('D4')]).toBe(1);
    expect(p2.board[at('E5')]).toBe(2);
  });

  it('(b) libertés : les points à toucher sont exactement les 4 libertés de D4 (pas les diagonales)', () => {
    const pos = depart(POSITIONS.libertes);
    expect(libs(pos, 'D4')).toEqual([...LIBERTES_D4].sort());
    expect(LIBERTES_D4).toHaveLength(4);
    for (const d of ['C5', 'E5', 'C3', 'E3']) expect(LIBERTES_D4).not.toContain(d);
  });

  it('(c) capturer : D3 est la dernière liberté de la pierre blanche ; seul D3 capture, et fait 1 prisonnier', () => {
    const pos = depart(POSITIONS.capturer);
    expect(libs(pos, 'D4')).toEqual(['D3']);
    const captures = coupsLegaux(pos).filter(c => c.r.captures[1] > 0).map(c => c.l);
    expect(captures).toEqual(['D3']);
    // #710 : le point vert montré avant la demande est cette dernière liberté (et rien d'autre).
    const etape = ecran('c');
    expect(etape.kind === 'move' && etape.libs).toEqual(['D3']);
    const apres = ok(play(pos, at('D3')));
    expect(apres.board[at('D4')]).toBe(0);
    expect(apres.captures[1]).toBe(1);
  });

  it('(d) atari : la pierre marquée a 1 liberté ; D3 la sauve avec 3 libertés partagées, tout autre coup la laisse en atari', () => {
    const pos = depart(POSITIONS.atari);
    expect(libs(pos, 'D4')).toEqual(['D3']);
    const apres = ok(play(pos, at('D3')));
    expect(groupAt(apres.board, N, at('D4')).stones.length).toBe(2);
    expect(libs(apres, 'D4')).toHaveLength(3);
    for (const { l, r } of coupsLegaux(pos).filter(c => c.l !== 'D3')) {
      expect(libs(r, 'D4'), l).toHaveLength(1);
      // Blanc la prend alors au coup suivant.
      expect(ok(play(r, at('D3'))).board[at('D4')], l).toBe(0);
    }
  });

  it('(e) suicide : A1 est interdit ; G5, sans liberté lui non plus, est permis parce qu’il capture 2 pierres et gagne 2 libertés', () => {
    const pos = depart(POSITIONS.suicide);
    expect(play(pos, at('A1'))).toBe('suicide');
    // G5 : aucun voisin vide avant le coup (il « n'aurait aucune liberté »).
    const g5 = at('G5');
    expect([g5 - N, g5 + N, g5 - 1].every(p => pos.board[p] === 2)).toBe(true);
    const apres = ok(play(pos, g5));
    expect(apres.captures[1]).toBe(2);
    expect(apres.board[at('G6')]).toBe(0);
    expect(apres.board[at('G4')]).toBe(0);
    expect(libs(apres, 'G5')).toEqual(['G4', 'G6']);
    // Les pierres marquées sont celles qui tombent ; G5 est le seul coup qui capture.
    expect(fromRows(POSITIONS.suicide).marked.map(p => toLabel(p, N)).sort()).toEqual(['G4', 'G6']);
    expect(coupsLegaux(pos).filter(c => c.r.captures[1] > 0).map(c => c.l)).toEqual(['G5']);
    // A1 est le seul suicide de la position : le refus « en A1 » est le seul utile.
    expect(vides(pos).filter(l => play(pos, at(l)) === 'suicide')).toEqual(['A1']);
    const etape = ecran('e');
    expect(etape.kind === 'move' && etape.refus?.[0].points).toEqual(['A1']);
  });

  it('(f) ko : C4 prend D4 ; Blanc ne peut pas reprendre en D4 tout de suite, mais le peut après avoir joué ailleurs', () => {
    const pos = depart(POSITIONS.ko);
    const prise = ok(play(pos, at('C4')));
    expect(prise.captures[1]).toBe(1);
    expect(play(prise, at('D4'))).toBe('ko');
    const ailleurs = ok(play(ok(play(prise, at('A7'))), at('G1')));
    const reprise = ok(play(ailleurs, at('D4')));
    expect(reprise.board[at('C4')]).toBe(0);
    expect(reprise.captures[2]).toBe(1);
  });

  it('(g) territoire : les points à toucher sont exactement le territoire noir (21, à gauche des pierres noires)', () => {
    const pos = depart(POSITIONS.fin);
    const s = score(pos, 0, 'japanese');
    const noir = [...s.owner.keys()].filter(p => s.owner[p] === 1).map(p => toLabel(p, N)).sort();
    expect(noir).toEqual([...TERRITOIRE_NOIR].sort());
    expect(s.territory[1]).toBe(21);
    expect(s.territory[2]).toBe(14);
    // « à gauche » : tout le territoire noir est à gauche de la première pierre noire.
    const xNoir = Math.min(...[...pos.board.keys()].filter(p => pos.board[p] === 1).map(p => p % N));
    expect(TERRITOIRE_NOIR.every(l => at(l) % N < xNoir)).toBe(true);
  });

  it('(h) fin : 21 + 2 = 23 pour Noir, 14 + 1 + 6,5 = 21,5 pour Blanc ; Noir gagne de 1,5 point', () => {
    expect(KOMI_INTRO).toBe(KOMI_NORMAL);
    const pos = depart(POSITIONS.fin);
    const s = score({ ...pos, captures: [0, PRISONNIERS.noir, PRISONNIERS.blanc] }, KOMI_INTRO, 'japanese');
    expect(s.black).toBe(23);
    expect(s.white).toBe(21.5);
    expect(s.winner).toBe(1);
    expect(s.margin).toBe(1.5);
    const quiz = ecran('h');
    expect(quiz.kind).toBe('quiz');
    if (quiz.kind === 'quiz') expect(quiz.choices[quiz.answer]).toBe(fr('intro.h.noir'));
  });
});

describe('introduction des règles : chaque phrase dit ce que le moteur calcule', () => {
  const dec = (l: 'fr' | 'en', n: number) => (l === 'fr' ? String(n).replace('.', ',') : String(n));
  for (const [l, tr] of [['fr', fr], ['en', en]] as const) {
    it(`${l} : chiffres du compte, prisonniers, komi`, () => {
      const pos = depart(POSITIONS.fin);
      const s = score({ ...pos, captures: [0, PRISONNIERS.noir, PRISONNIERS.blanc] }, KOMI_INTRO, 'japanese');
      const okH = tr('intro.h.ok');
      for (const n of [s.territory[1], PRISONNIERS.noir, s.black, s.territory[2], PRISONNIERS.blanc, KOMI_INTRO, s.white, s.margin]) {
        expect(okH, String(n)).toContain(dec(l, n));
      }
      // La question donne les totaux à comparer : territoire, prisonniers et komi, recalculés par le moteur.
      for (const cle of ['intro.h.texte', 'intro.h.court']) {
        for (const n of [s.territory[1], PRISONNIERS.noir, s.black, s.territory[2], PRISONNIERS.blanc, KOMI_INTRO]) expect(tr(cle), `${cle} ${n}`).toContain(dec(l, n));
      }
    });

    it(`${l} : libertés après le sauvetage (3), prises et libertés du coup permis (2 et 2), A1 interdit`, () => {
      expect(tr('intro.d.ok')).toMatch(/\b3\b/);
      expect(tr('intro.e.ok').match(/\b2\b/g)).toHaveLength(2);
      for (const cle of ['intro.e.texte', 'intro.e.refus']) expect(tr(cle)).toContain('A1');
    });

    it(`${l} : le vocabulaire du go est expliqué la première fois (libertés, atari, prisonnier, ko, territoire, komi)`, () => {
      expect(tr('intro.b.texte')).toMatch(l === 'fr' ? /libertés/ : /liberties/);
      expect(tr('intro.b.demande')).toMatch(l === 'fr' ? /libertés sont les croisements vides collés à une pierre/ : /Liberties are the empty intersections touching a stone/);
      expect(tr('intro.c.ok')).toMatch(l === 'fr' ? /prisonnier/ : /prisoner/);
      expect(tr('intro.d.texte')).toMatch(/atari/);
      expect(tr('intro.f.texte')).toMatch(/ko/);
      expect(tr('intro.g.texte')).toMatch(l === 'fr' ? /territoire/ : /territory/);
      expect(tr('intro.g.demande')).toMatch(l === 'fr' ? /sont ton territoire/ : /are your territory/);
      // Le komi : combien, à qui, pourquoi.
      expect(tr('intro.h.texte')).toMatch(l === 'fr' ? /komi \(compensation, car Noir a commencé\)/ : /komi \(compensation, because Black went first\)/);
    });
  }
});

describe('introduction des règles : la bulle décrit toujours l’écran (#710)', () => {
  const sentences = (x: string) => x.split(/(?<=[.!?])\s+(?=\p{Lu})/u).length;
  const infos = () => etapesIntro('complete').flatMap(s => (s.kind === 'info' ? [s] : []));

  for (const [l, tr] of [['fr', fr], ['en', en]] as const) {
    it(`${l} : après le geste, aucune consigne périmée (point vert, « touche », « pose »)`, () => {
      const peremptoire = l === 'fr' ? /point vert|touche|pose ta|joue sur/i : /green point|tap|place your|play on/i;
      for (const cle of ['a', 'b', 'f', 'g', 'i']) {
        for (const suffixe of ['fait', 'faitCourt']) expect(tr(`intro.${cle}.${suffixe}`), `${cle}.${suffixe}`).not.toMatch(peremptoire);
      }
    });

    it(`${l} : deux phrases au plus par bulle sur les neuf écrans de geste (épure E5)`, () => {
      for (const cle of ['a', 'b', 'c', 'd', 'e', 'f', 'g', 'i', 'j']) {
        for (const suffixe of ['texte', 'texteDirect', 'court', 'courtDirect', 'fait', 'faitCourt', 'demande', 'demandeCourt', 'ok', 'no', 'refus']) {
          let phrase: string;
          try { phrase = tr(`intro.${cle}.${suffixe}`); } catch { continue; }
          if (!phrase || phrase.startsWith('intro.')) continue;
          expect(sentences(phrase), `${cle}.${suffixe} : ${phrase}`).toBeLessThanOrEqual(2);
        }
      }
    });

    it(`${l} : la pose et la sauvegarde disent ce que le moteur calcule (ko en D4, 14 points blancs, 4 libertés)`, () => {
      expect(tr('intro.f.fait')).toContain('D4');
      expect(tr('intro.f.faitCourt')).toContain('D4');
      const s = score(depart(POSITIONS.fin), 0, 'japanese');
      expect(tr('intro.g.fait')).toContain(String(s.territory[2]));
      expect(tr('intro.b.demande')).toContain(String(LIBERTES_D4.length));
      expect(tr('intro.b.demandeCourt')).toContain(String(LIBERTES_D4.length));
    });

    it(`${l} : le pointeur du bouton existe avec son libellé`, () => {
      expect(tr('intro.suite', { bouton: l === 'fr' ? 'Continuer' : 'Continue' })).toContain(l === 'fr' ? 'Continuer' : 'Continue');
    });
  }

  it('chaque écran de geste a sa phrase « après », et la demande après démonstration a sa phrase « à toi »', () => {
    for (const s of infos()) {
      expect(s.fait, s.text).toBeTruthy();
      expect(s.fait).not.toBe(s.text);
      if (s.geste && 'touche' in s.geste && s.geste.apres) {
        expect(s.geste.demande, s.text).toBeTruthy();
        expect(s.geste.demande).not.toBe(s.text);
        // La démonstration finie montre bien ce qu'on demande de toucher.
        expect(imagesDemo(s.rows, s.demo!).length).toBeGreaterThan(1);
      }
    }
  });

  it('les libertés et le territoire se montrent avant d’être demandés : le geste attend la fin de la démonstration', () => {
    const [b, g] = [ecran('b'), ecran('g')];
    for (const e of [b, g]) expect(e.kind === 'info' && e.geste && 'touche' in e.geste && e.geste.apres).toBe(true);
  });
});

describe('introduction des règles v2 : plateau, objectif, fin de partie (#712)', () => {
  it('(i) plateau : C3 est la colonne C (3e) et la ligne 3 depuis le bas ; la colonne et la ligne qui s’allument font 13 croisements', () => {
    expect(CROISEMENT_NOM).toBe('C3');
    const p = at('C3');
    expect([p % N, Math.floor(p / N)]).toEqual([2, N - 3]); // colonne C = 3e à gauche ; ligne 3 = 3e depuis le bas
    expect(toLabel(p, N)).toBe('C3');
    expect(COLONNE_ET_LIGNE).toHaveLength(13);
    expect(new Set(COLONNE_ET_LIGNE).size).toBe(13);
    expect(COLONNE_ET_LIGNE).toContain('C3');
    for (const l of COLONNE_ET_LIGNE) expect(l[0] === 'C' || l[1] === '3', l).toBe(true);
    // Les lettres vont de A à G (7 colonnes, sans I) et les chiffres de 1 à 7, du bas vers le haut : A1 est en bas à gauche.
    expect(at('A1')).toBe((N - 1) * N);
    expect(at('G7')).toBe(N - 1);
    const e = ecran('i');
    expect(e.kind === 'info' && e.geste && 'touche' in e.geste && e.geste.touche).toEqual(['C3']);
    // La démonstration allume exactement ces 13 croisements.
    if (e.kind === 'info') {
      const images = imagesDemo(e.rows, e.demo!);
      expect([...images[images.length - 1].yeux].map(q => toLabel(q, N)).sort()).toEqual([...COLONNE_ET_LIGNE].sort());
    }
    for (const l of ['fr', 'en'] as const) for (const cle of ['i.texte', 'i.court', 'i.fait', 'i.faitCourt']) expect((l === 'fr' ? fr : en)(`intro.${cle}`), cle).toContain('C3');
  });

  it('(g) objectif : le territoire est montré en 3e écran, avant les libertés, et le but est dit', () => {
    expect(ECRANS.indexOf('g')).toBe(2);
    expect(ECRANS.indexOf('g')).toBeLessThan(ECRANS.indexOf('b'));
    expect(fr('intro.g.texte')).toMatch(/entourer plus de territoire que l’autre/);
    expect(en('intro.g.texte')).toMatch(/surround more territory than the other player/);
    // Mouvements réduits : la phrase d'avant n'est jamais lue, le but se dit donc aussi une fois le geste fait.
    expect(fr('intro.g.fait')).toMatch(/Le but : entourer plus de territoire que Blanc/);
    expect(en('intro.g.fait')).toMatch(/The goal: surround more territory than White/);
  });

  it('(j) fin de partie : chaque zone est fermée (aucun croisement neutre), passer est permis, deux passes ne changent rien au score', () => {
    const pos = depart(POSITIONS.fin);
    const s = score(pos, 0, 'japanese');
    const vide = vides(pos).length;
    expect(s.territory[1] + s.territory[2]).toBe(vide); // tout croisement vide appartient à un camp : « chaque camp a fermé sa zone »
    const un = ok(play(pos, -1)), deux = ok(play(un, -1));
    expect(un.toPlay).toBe(2);
    expect(deux.toPlay).toBe(1);
    expect(deux.board).toEqual(pos.board);
    expect(deux.captures).toEqual(pos.captures);
    expect(score(deux, KOMI_INTRO, 'japanese').winner).toBe(score(pos, KOMI_INTRO, 'japanese').winner);
    const q = ecran('j');
    expect(q.kind).toBe('quiz');
    if (q.kind === 'quiz') { expect(q.choices[q.answer]).toBe(fr('intro.j.passe')); expect(q.choices).toHaveLength(2); }
    for (const [l, tr] of [['fr', fr], ['en', en]] as const) expect(tr('intro.j.ok'), l).toMatch(l === 'fr' ? /les deux joueurs passent de suite, la partie s’arrête/ : /both players pass in a row, the game ends/);
  });

  it('(h) compte : la question donne les totaux, et la réponse est le score du moteur (Noir 23 contre 21,5)', () => {
    const s = score({ ...depart(POSITIONS.fin), captures: [0, PRISONNIERS.noir, PRISONNIERS.blanc] }, KOMI_INTRO, 'japanese');
    expect([s.black, s.white, s.winner]).toEqual([23, 21.5, 1]);
    expect(ECRANS.at(-1)).toBe('h');
    expect(ECRANS.at(-2)).toBe('j');
  });
});
