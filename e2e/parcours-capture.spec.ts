import { mkdirSync } from 'node:fs';
import { join } from 'node:path';
import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Browser, type Page } from '@playwright/test';
import { surMoment } from './decouverte';
import { coupDeLAide, gagnerLaMiniPartie } from './mini';
import { attendrePierre, jouer, pierres, plateau, toucher } from './plateau';
import { SCENARIO } from '../src/content/decouverte';
import { MINI_CAPTURES, coupsLegaux, departMini, pommeJoue } from '../src/content/miniPartie';
import { toLabel } from '../src/go/coords';
import { play, type Position } from '../src/go/rules';

// « Jamais joué » : trois gestes (poser, libertés, capturer), puis on joue. Parcours de capture : 5 × 5 (3 pierres),
// 7 × 7 (5 pierres), puis la partie de découverte en 9 × 9, où arrive le territoire. Les 10 écrans restent dans
// Apprendre › « Revoir les règles ». Captures facultatives : CAPTURES_PARCOURS=<dossier>.

const CAPTURES = process.env.CAPTURES_PARCOURS;
type Langue = 'fr' | 'en';
const T = {
  fr: { jamais: 'Jamais joué', continuer: 'Continuer', terminer: 'Jouer contre Pomme', mots: ['Tour de jeu', 'Liberté', 'Capture'], titres: ['Ta première partie', 'Ta deuxième partie'],
    debut: /^Pomme a laissé des pierres avec une seule liberté\. Capture-en 3/, debut2: /^Des pierres collées partagent leurs libertés et se capturent ensemble\. Prends 5 pierres avant Pomme/,
    double: /^Deux d’un coup\s!\sEncore 3 pierres à prendre\.$/, pouce: 'Un coup de pouce', aide2: /capture 2 pierres\.$/,
    suivant: 'Plateau suivant : 7 × 7', encore: 'Encore une mini-partie', decouverte: 'Partie de découverte avec Mochi', victoire: /^Victoire\s!$/ },
  en: { jamais: 'Never played', continuer: 'Continue', terminer: 'Play against Pomme', mots: ['Taking turns', 'Liberty', 'Capture'], titres: ['Your first game', 'Your second game'],
    debut: /left some stones with a single liberty\. Capture 3/, debut2: /^Connected stones share their liberties and are captured together\. Take 5 stones/,
    double: /^Two at once! 3 more stones to take\.$/, pouce: 'A hint', aide2: /captures 2 stones\.$/,
    suivant: 'Next board: 7 × 7', encore: 'Another mini-game', decouverte: 'Discovery game with Mochi', victoire: /^Victory!$/ },
} as const;

const bulle = (page: Page) => page.locator('.mochi-bulle p');
const mini = (page: Page) => page.locator('.mini-partie');
const bouton = (page: Page, nom: string) => page.getByRole('button', { name: nom, exact: true });

async function ouvrir(browser: Browser, baseURL: string, o: { w?: number; h?: number; langue?: Langue; theme?: 'dark' | 'light' } = {}) {
  const langue = o.langue ?? 'fr';
  const ctx = await browser.newContext({
    viewport: { width: o.w ?? 390, height: o.h ?? 844 }, colorScheme: o.theme ?? 'dark', reducedMotion: 'reduce', hasTouch: true, isMobile: true, locale: langue === 'en' ? 'en-US' : 'fr-FR',
    storageState: { cookies: [], origins: [{ origin: baseURL, localStorage: [{ name: 'go.consentement.v1', value: 'refuse' }, ...(langue === 'en' ? [{ name: 'go.langue.v1', value: '"en"' }] : [])] }] },
  });
  // Pomme joue son premier coup permis : le parcours est le même à chaque lancement.
  await ctx.addInitScript(() => { Math.random = () => 0; });
  const page = await ctx.newPage();
  await page.goto('/');
  await bouton(page, T[langue].jamais).click();
  await expect(plateau(page, 7)).toBeVisible();
  return { ctx, page };
}

/** L'écran tient sans défiler, sans violation axe ; capture facultative. */
async function verifier(page: Page, etat: string, w: number) {
  const m = await page.evaluate(() => ({ h: document.documentElement.scrollHeight, vh: innerHeight, w: document.documentElement.scrollWidth }));
  expect.soft(m.h, `${etat} ${JSON.stringify(m)}`).toBeLessThanOrEqual(m.vh);
  expect.soft(m.w, etat).toBeLessThanOrEqual(w);
  const axe = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa']).analyze();
  expect.soft(axe.violations.map(v => v.id), etat).toEqual([]);
  if (CAPTURES) { mkdirSync(CAPTURES, { recursive: true }); await page.screenshot({ path: join(CAPTURES, `${etat}.png`) }); }
}

async function troisGestes(page: Page, langue: Langue, apres: (etat: string) => Promise<void> = async () => {}) {
  const t = T[langue], notion = page.getByTestId('notion'), etapes = page.locator('.etapes');
  const suite = (nom: string) => page.locator('.lecon-actions').getByRole('button', { name: nom, exact: true }).click();
  await expect(notion).toContainText(t.mots[0]);
  await expect(etapes).toHaveAttribute('aria-valuemax', '3');
  await toucher(page, 'D4', 7); await toucher(page, 'D4', 7);
  await attendrePierre(page, 'E5', 'blanc', 7);
  await apres('1-poser');
  await suite(t.continuer);
  await expect(notion).toContainText(t.mots[1]);
  await expect(page.locator('.lecteur-plateau')).toHaveAttribute('data-demo', 'geste');
  await toucher(page, 'D5', 7);
  await apres('2-libertes');
  await suite(t.continuer);
  await expect(notion).toContainText(t.mots[2]);
  await jouer(page, 'D3', 7);
  await attendrePierre(page, 'D4', null, 7);
  await apres('3-capturer');
  await suite(t.terminer);
  await expect(mini(page)).toBeVisible();
}

for (const [w, h, theme, langue] of [[390, 844, 'light', 'fr'], [320, 568, 'dark', 'fr'], [320, 568, 'light', 'en']] as const) {
  test(`${w} × ${h}, ${theme === 'dark' ? 'sombre' : 'clair'}, ${langue} : trois gestes, 5 × 5, 7 × 7, puis la découverte`, async ({ browser, baseURL }) => {
    test.setTimeout(90_000);
    const t = T[langue];
    const { ctx, page } = await ouvrir(browser, baseURL!, { w, h, theme, langue });
    const erreurs: string[] = [];
    page.on('pageerror', e => erreurs.push(e.message));
    const voir = (etat: string) => verifier(page, `${w}-${theme}-${langue}-${etat}`, w);
    const xp = () => page.evaluate(() => Number(JSON.parse(localStorage.getItem('go.xp.v1') || '0')));
    expect(await page.evaluate(() => localStorage.getItem('go.connait-go.v1'))).toBe('"jamais"');
    await troisGestes(page, langue, voir);

    // Niveau 1 : 5 × 5, 3 pierres.
    await expect(page.locator('.lecteur-titre')).toHaveText(t.titres[0]);
    await expect(bulle(page)).toHaveText(t.debut);
    await voir('4-5x5');
    await gagnerLaMiniPartie(page);
    const fin = page.getByTestId('fin-intro');
    await expect(fin.getByRole('heading', { name: t.victoire })).toBeFocused();
    await expect(fin.locator('.fin-gue li')).toHaveCount(3);
    await expect(fin.locator('.cta')).toHaveCount(1);
    await expect(fin.locator('.cta')).toHaveText(t.suivant);
    await expect(bouton(page, t.encore)).toBeVisible();
    await expect(bouton(page, t.decouverte)).toBeVisible();
    await expect(page.locator('.xp-en-ligne')).toBeVisible();
    await voir('5-5x5-gagne');
    const xp1 = await xp();
    expect(xp1).toBeGreaterThan(0);

    // Niveau 2 : 7 × 7, 5 pierres, dont des paires qui se prennent ensemble.
    await bouton(page, t.suivant).click();
    await expect(page.locator('.lecteur-titre')).toHaveText(t.titres[1]);
    await expect(plateau(page, 7)).toBeVisible();
    await expect(page.locator('.etapes')).toHaveAttribute('aria-valuemax', '5');
    await expect(bulle(page)).toHaveText(t.debut2);
    await voir('6-7x7');
    await bouton(page, t.pouce).click();
    await expect(bulle(page)).toHaveText(t.aide2);
    await voir('7-7x7-aide');
    await expect(pierres(page, 'blanc', 7)).toHaveCount(6);
    await jouer(page, await coupDeLAide(page, 7), 7);
    await expect(bulle(page)).toHaveText(t.double);
    await expect(page.locator('.etapes')).toHaveAttribute('aria-valuenow', '2');
    await voir('8-7x7-double');
    await gagnerLaMiniPartie(page, 7);

    // Fin du parcours : la découverte devient l'action principale ; le 7 × 7 ne redonne pas d'XP.
    await expect(fin.locator('.cta')).toHaveCount(1);
    await expect(fin.locator('.cta')).toHaveText(t.decouverte);
    await expect(bouton(page, t.suivant)).toHaveCount(0);
    await voir('9-7x7-gagne');
    expect(await xp()).toBe(xp1);
    await expect(page.locator('.xp-en-ligne')).toHaveCount(0); // pas de gain affiché quand il n'y en a pas
    await fin.locator('.cta').click();
    await surMoment(page, SCENARIO[0].id);
    expect(erreurs).toEqual([]);
    await ctx.close();
  });
}

/** Une suite de coups de Noir qui perd le 5 × 5 contre la Pomme de ces tests (premier coup permis, ou première prise). */
function suitePerdante(): string[] {
  const chercher = (pos: Position, coups: string[]): string[] | null => {
    if (coups.length > 14) return null;
    for (const p of coupsLegaux(pos)) {
      const noir = play(pos, p) as Position;
      if (noir.captures[1] > 0) continue;
      const blanc = play(noir, pommeJoue(noir, () => 0)) as Position;
      const suite = [...coups, toLabel(p, 5)];
      if (blanc.captures[2] >= MINI_CAPTURES) return suite;
      const cle = blanc.board.join('') + blanc.captures[2];
      if (vues.has(cle)) continue;
      vues.add(cle);
      const r = chercher(blanc, suite);
      if (r) return r;
    }
    return null;
  };
  const vues = new Set<string>();
  const r = chercher(departMini(0), []);
  if (!r) throw new Error('aucune suite perdante trouvée');
  return r;
}

test('défaite, puis « Passer » : pas de 7 × 7 proposé, la découverte reste ouverte et on peut rejouer', async ({ browser, baseURL }) => {
  const { ctx, page } = await ouvrir(browser, baseURL!, { w: 320, h: 568 });
  await troisGestes(page, 'fr');
  for (const coup of suitePerdante()) {
    await expect(mini(page)).toHaveAttribute('data-phase', 'noir');
    await jouer(page, coup, 5);
  }
  await expect(mini(page)).toHaveAttribute('data-phase', 'perdue');
  await expect(bulle(page)).toHaveText(/^Pomme a pris [3-9] pierres\. Pas grave, on réessaie\s!$/);
  await verifier(page, '320-dark-fr-10-perdue', 320);
  await bouton(page, 'Passer').click();
  const fin = page.getByTestId('fin-intro');
  await expect(fin.getByRole('heading', { name: /^Tu sais capturer\s!$/ })).toBeFocused();
  await expect(fin.locator('.cta')).toHaveText('Partie de découverte avec Mochi');
  await expect(bouton(page, 'Plateau suivant : 7 × 7')).toHaveCount(0);
  await verifier(page, '320-dark-fr-11-passee', 320);
  await bouton(page, 'Encore une mini-partie').click();
  await gagnerLaMiniPartie(page);
  await expect(fin.locator('.cta')).toHaveText('Plateau suivant : 7 × 7');
  await ctx.close();
});
