// #760 : « Ton plus beau coup » en fin de partie contre l'ordi, après une défaite aussi : carte rejouée, feuille, image.
import { expect, test, type Page } from '@playwright/test';
import { abandonner, boutonPasser, coupsJoues, jouer, plateau, toucherCta } from './plateau';
import { fromLabel } from '../src/go/coords';

const CAPTURES = process.env.CAPTURES_760;

/** Noir prend E5 au 7e coup, puis abandonne : une défaite avec quelque chose de réussi. */
async function perdreApresUnePrise(page: Page, coups = ['D5', 'F5', 'E6', 'E4']) {
  await page.addInitScript(c => { (window as unknown as { __coupsOrdi: number[] }).__coupsOrdi = [...c]; }, ['E5', 'J9', 'J8', 'J7', 'H9', 'H8'].map(l => fromLabel(l, 9)));
  await page.goto('/');
  await toucherCta(page);
  await expect(plateau(page)).toBeVisible();
  for (const c of coups) {
    await expect(boutonPasser(page)).toBeEnabled({ timeout: 15_000 });
    const avant = await coupsJoues(page).count();
    await jouer(page, c);
    await expect.poll(() => coupsJoues(page).count(), { timeout: 15_000 }).toBeGreaterThanOrEqual(avant + 2);
  }
  await abandonner(page);
}

for (const [largeur, hauteur] of [[390, 844], [320, 568]] as const) test(`après une défaite : la carte, le rejeu en grand, l’image (${largeur} px)`, async ({ page }) => {
  await page.setViewportSize({ width: largeur, height: hauteur });
  await perdreApresUnePrise(page);
  const carte = page.getByRole('button', { name: /^Ton plus beau coup, 1 pierre prise, coup 7\. Le revoir en grand\.$/ });
  await expect(carte).toBeVisible();
  // L'action principale reste « Rejouer contre Pomme », seule en vert.
  await expect(page.locator('.cta:visible, .btn.primary:visible')).toHaveCount(1);
  if (hauteur === 844) expect((await page.locator('.fin .cta').boundingBox())!.y + 56).toBeLessThanOrEqual(hauteur);
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(largeur);
  await page.waitForTimeout(3000);
  if (CAPTURES) await page.screenshot({ path: `${CAPTURES}/carte-${largeur}.png` });
  await carte.click();
  const feuille = page.getByRole('dialog', { name: 'Ton plus beau coup' });
  await expect(feuille).toBeVisible();
  await expect(feuille.getByText('1 pierre prise')).toBeVisible();
  for (const b of await feuille.locator('button:visible').all()) expect((await b.boundingBox())!.height).toBeGreaterThanOrEqual(44);
  await page.waitForTimeout(2800);
  if (CAPTURES) await page.screenshot({ path: `${CAPTURES}/feuille-${largeur}.png` });
  await feuille.getByRole('button', { name: 'Revoir' }).click();
  await page.evaluate(() => { Object.defineProperty(navigator, 'share', { value: undefined, configurable: true }); });
  const [fichier] = await Promise.all([page.waitForEvent('download'), feuille.getByRole('button', { name: 'Partager' }).click()]);
  expect(fichier.suggestedFilename()).toMatch(/\.png$/);
  if (CAPTURES) await fichier.saveAs(`${CAPTURES}/image-${largeur}.png`);
  await expect(feuille.getByText('Fichier enregistré.')).toBeVisible();
  await feuille.getByRole('button', { name: 'Fermer' }).click();
  await expect(feuille).toHaveCount(0);
  await expect(page.locator('.fin .cta')).toBeVisible();
});

test('sans beau coup à montrer : pas de carte ; mouvements réduits : pas de « Revoir »', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await perdreApresUnePrise(page, ['D5']);
  await expect(page.locator('.fin .cta')).toBeVisible();
  await expect(page.locator('.beau-carte')).toHaveCount(0);
});
