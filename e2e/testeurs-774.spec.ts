import { expect, test } from '@playwright/test';
import { attendrePierre, toucher } from './plateau';

// #774 : ce que les testeurs simulés ont vu après #772. Appareil neuf : ni réponse à « Tu connais le go ? », ni consentement.
test.use({ storageState: { cookies: [], origins: [] } });
test('règles : une seule touche à côté du point vert, et Mochi répond (poser, puis capturer)', async ({ page }) => {
  await page.goto('/');
  await page.locator('[data-reponse="jamais"]').click();
  const bulle = page.locator('.mochi-bulle');
  await toucher(page, 'B2', 7);
  await expect(bulle).toHaveText('Pose ta pierre sur le point vert.');
  await expect(page.locator('.board [data-fantome]')).toBeHidden();
  // Le bon point se confirme toujours en deux touches, pierre pâle visible.
  await toucher(page, 'D4', 7);
  await expect(page.locator('.board [data-fantome]')).toBeVisible();
  await toucher(page, 'D4', 7);
  await attendrePierre(page, 'D4', 'noir', 7);
  await page.getByRole('button', { name: 'Continuer' }).click();
  await expect(page.locator('.lecteur-plateau')).toHaveAttribute('data-demo', 'geste');
  await toucher(page, 'D5', 7);
  await page.getByRole('button', { name: 'Continuer' }).click();
  await toucher(page, 'B2', 7);
  await expect(bulle).toContainText('Touche le point vert : c’est la dernière liberté');
  await toucher(page, 'D3', 7);
  await toucher(page, 'D3', 7);
  await expect(bulle).toContainText('Capturée');
});

for (const [width, height] of [[568, 320], [667, 375], [844, 390]]) {
  test.describe(`téléphone tourné ${width} × ${height}`, () => {
    test.use({ viewport: { width, height } });
    test('les réponses, puis le bouton « Jouer », tiennent au-dessus du bandeau', async ({ page }) => {
      const entier = async (sel: string) => {
        const bandeau = (await page.getByRole('dialog', { name: 'Tu m’aides à chasser les bugs ?' }).boundingBox())!;
        for (const b of await page.locator(sel).all()) {
          const r = (await b.boundingBox())!;
          expect(r.y).toBeGreaterThanOrEqual(0);
          expect(r.y + r.height).toBeLessThanOrEqual(bandeau.y);
        }
      };
      await page.goto('/');
      await expect(page.locator('.question-go-reponses button')).toHaveCount(3);
      await expect(page.getByRole('button', { name: 'Non merci' })).toBeVisible();
      await entier('.question-go-reponses button');
      await page.evaluate(() => {
        localStorage.setItem('go.parties.v1', JSON.stringify({ n: 4, ordi: 4, dernier: 'pomme' }));
        localStorage.setItem('go.premiere-pierre.v1', 'true');
      });
      await page.reload();
      await expect(page.locator('.accueil .cta')).toBeVisible();
      await entier('.accueil .cta');
    });
  });
}
