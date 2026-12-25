import { expect, test, type Page } from '@playwright/test';
import { fromLabel } from '../src/go/coords';
import { attendrePierre, jouer, message, plateau, toucherCta } from './plateau';

// Prises graduées et bons coups fêtés (#737). Les coups de Pomme sont écrits d'avance (`window.__coupsOrdi`, build
// VITE_E2E seulement) : chaque partie arrive à coup sûr sur le coup à fêter, joué en dernier.
const PARTIES = {
  double: { noir: ['C5', 'F4', 'D4', 'E5'], blanc: ['D5', 'E4', 'J9', 'J8'] },
  sauve: { noir: ['D6', 'E6', 'A1', 'A2', 'A3', 'F6'], blanc: ['C6', 'D7', 'D5', 'E7', 'E5', 'J1'] },
  grande: { noir: ['A8', 'B8', 'C8', 'D8', 'E8', 'F9'], blanc: ['E9', 'D9', 'C9', 'B9', 'A9', 'J1'] },
} as const;
const fete = (page: Page) => page.locator('.fete-coup');

async function jusquAuCoup(page: Page, partie: keyof typeof PARTIES, reglages: Record<string, unknown> = {}) {
  const { noir, blanc } = PARTIES[partie];
  await page.addInitScript(({ coups, reglages }) => {
    (window as unknown as { __coupsOrdi: number[] }).__coupsOrdi = [...coups];
    localStorage.setItem('go.settings.v1', JSON.stringify(reglages));
  }, { coups: blanc.map(l => fromLabel(l, 9)), reglages });
  await page.goto('/');
  await toucherCta(page);
  await expect(plateau(page)).toBeVisible();
  for (let i = 0; i < noir.length - 1; i++) {
    await jouer(page, noir[i]);
    await attendrePierre(page, blanc[i], 'blanc');
    await expect(page.getByRole('toolbar').getByRole('button', { name: 'Passer', exact: true })).toBeEnabled();
  }
  await jouer(page, noir[noir.length - 1]);
}

/** Fige la fête à mi-course pour une capture d'écran (CAPTURE_DIR et CAPTURE_THEME, revue de design). */
async function capturer(page: Page, nom: string) {
  if (!process.env.CAPTURE_DIR) return;
  await page.evaluate(() => document.querySelectorAll('.fete-coup').forEach(f => f.getAnimations({ subtree: true }).forEach(a => { a.pause(); a.currentTime = 330; })));
  await page.screenshot({ path: `${process.env.CAPTURE_DIR}/${nom}-${page.viewportSize()!.width}-${process.env.CAPTURE_THEME ?? 'dark'}.jpeg`, type: 'jpeg', quality: 70 });
}

test.beforeEach(async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'no-preference', colorScheme: process.env.CAPTURE_THEME === 'light' ? 'light' : 'dark' });
  if (process.env.CAPTURE_LARGEUR) await page.setViewportSize({ width: 320, height: 568 });
});

test('double atari : le mot monte sur le goban, Mochi dit pourquoi, puis la partie continue', async ({ page }) => {
  await jusquAuCoup(page, 'double');
  await expect(message(page)).toHaveText(/^Double atari\s! Pomme ne peut pas sauver ses 2 groupes à la fois\.$/);
  await expect(fete(page).locator('.fete-mot')).toHaveText(/^Double atari\s!$/);
  // Les deux pierres menacées sont entourées.
  await expect(fete(page).locator('.fete-halos > g')).toHaveCount(2);
  await expect(fete(page)).toHaveCSS('pointer-events', 'none');
  await capturer(page, 'double-atari');
  await attendrePierre(page, 'J8', 'blanc');
  await expect(fete(page)).toHaveCount(0);
});

test('groupe sauvé : fêté avec ses libertés', async ({ page }) => {
  await jusquAuCoup(page, 'sauve');
  await expect(message(page)).toHaveText(/Ton groupe sort de l’atari\s: il a maintenant 3 libertés\./);
  await expect(fete(page).locator('.fete-mot')).toHaveText(/^Sauvé\s!$/);
  await capturer(page, 'sauve');
});

test('grosse prise : deux vagues d’anneaux et « Belle prise ! », dans le goban', async ({ page }) => {
  await jusquAuCoup(page, 'grande');
  const mot = fete(page).locator('.fete-mot');
  await expect(mot).toHaveText(/^Belle prise\s!$/);
  await expect(fete(page).locator('.fete-anneau')).toHaveCount(10);
  await expect(message(page)).toHaveText(/^Bravo, tu captures 5 pierres\s!$/);
  const g = (await plateau(page).boundingBox())!, m = (await mot.boundingBox())!;
  expect(m.y).toBeGreaterThanOrEqual(g.y);
  expect(m.x + m.width).toBeLessThanOrEqual(g.x + g.width);
  await capturer(page, 'belle-prise');
});

test('mouvements réduits : rien ne bouge sur le goban, la phrase reste', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await jusquAuCoup(page, 'double');
  await expect(message(page)).toHaveText(/^Double atari/);
  await expect(fete(page)).toHaveCount(0);
});

test('« Célébrations » éteintes : ni fête ni compliment', async ({ page }) => {
  await jusquAuCoup(page, 'double', { celebrations: false });
  await attendrePierre(page, 'J8', 'blanc');
  await expect(fete(page)).toHaveCount(0);
  await expect(message(page)).not.toHaveText(/Double atari/);
});
