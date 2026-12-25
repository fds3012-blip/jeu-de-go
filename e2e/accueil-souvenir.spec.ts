// #757 : l'accueil se souvient. Après la découverte, un seul prochain pas ; après une partie, l'adversaire en parle ;
// jamais une leçon déjà apprise.
import { expect, test, type Page } from '@playwright/test';
import { passerJusquAuScore, plateau } from './plateau';

const DECOUVERTE = { 'go.premiere-pierre.v1': 'true', 'go.decouverte.v1': JSON.stringify({ coups: '', vues: [], fini: true }) };

async function ouvrir(page: Page, stockage: Record<string, string>, adresse = '/') {
  await page.addInitScript(s => { for (const [k, v] of Object.entries(s)) if (localStorage.getItem(k) === null) localStorage.setItem(k, v); }, stockage);
  await page.goto(adresse);
  await expect(page.locator('.accueil .cta')).toBeVisible();
}

test('après la partie de découverte : une vraie partie contre Pomme, et rien d’autre à faire', async ({ page }) => {
  await ouvrir(page, DECOUVERTE);
  await expect(page.locator('.cta')).toHaveText('Jouer contre Pomme');
  await expect(page.locator('.scene-bulle')).toHaveText(/^Tu connais les règles\. Une vraie partie\s\?$/);
  await expect(page.getByText('Joue ta première partie')).toHaveCount(0);
  await expect(page.locator('.tuile')).toHaveCount(0);
  await expect(page.getByRole('button', { name: 'Je sais déjà jouer' })).toHaveCount(0);
  await page.locator('.cta').click();
  await expect(plateau(page)).toBeVisible();
});

test('une partie perdue, puis l’accueil : Pomme propose la revanche, la leçon des libertés n’est plus proposée', async ({ page }) => {
  await ouvrir(page, DECOUVERTE, '/?komi=100');
  await page.locator('.cta').click();
  await expect(plateau(page)).toBeVisible();
  await passerJusquAuScore(page);
  await expect(page.getByRole('button', { name: /Rejouer contre Pomme/ })).toBeVisible({ timeout: 15_000 });
  await page.goto('/');
  await expect(page.locator('.cta')).toHaveText('Rejouer contre Pomme');
  await expect(page.locator('.scene-bulle')).toHaveText(/^Tu prends ta revanche\s\?$/);
  await expect(page.locator('.tuile').filter({ hasText: 'Leçon' })).not.toContainText('Libertés et capture');
});

for (const largeur of [390, 320]) test(`défaite de peu : l’écart est dit, la bulle ne touche pas le bouton (${largeur} px)`, async ({ page }) => {
  await page.setViewportSize({ width: largeur, height: largeur === 320 ? 568 : 844 });
  await ouvrir(page, { ...DECOUVERTE, 'go.parties.v1': JSON.stringify({ n: 1, ordi: 1, dernier: 'pomme', fin: -6.5 }), 'go.bilan.v1': JSON.stringify({ pomme: { v: 0, d: 1 } }) });
  const bulle = page.locator('.scene-bulle'), cta = page.locator('.cta');
  await expect(bulle).toHaveText(/^Perdu de 6,5\spoints\s! Ta revanche\s\?$/);
  const b = (await bulle.boundingBox())!, c = (await cta.boundingBox())!;
  expect(c.y - (b.y + b.height)).toBeGreaterThanOrEqual(6);
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(largeur);
});
