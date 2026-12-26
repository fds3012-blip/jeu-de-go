import { expect, test } from '@playwright/test';
import { pierres, plateau } from './plateau';

// #772 : tout est entouré (Blanc en C et D, Noir en E et F : 18 points contre 27). « Passer » s'allume, et passer ne déclenche aucun avertissement.
const COUPS = [...'abcdefghi'].flatMap(y => [`;B[e${y}];W[d${y}]`, `;B[f${y}];W[c${y}]`]).join('');

test('plateau entouré : Mochi allume « Passer », et un passe suffit pour compter', async ({ page }) => {
  await page.addInitScript(sgf => {
    localStorage.setItem('go.parties.v1', JSON.stringify({ n: 1, ordi: 1, dernier: 'pomme' }));
    localStorage.setItem('go.premiere-pierre.v1', 'true');
    localStorage.setItem('go.partie.encours.v1', JSON.stringify({ v: 1, sgf, adversaire: 'pomme', taille: 9, komi: 0.5, aiKomi: 0.5, regles: 'japanese', handicap: 0, avantage: true, accommodant: true, coups: 36, date: new Date().toISOString() }));
  }, `(;GM[1]FF[4]SZ[9]KM[0.5]RU[Japanese]${COUPS})`);
  await page.goto('/');
  await page.getByTestId('reprise').click();
  await expect(plateau(page)).toBeVisible();
  await expect(pierres(page, 'blanc')).toHaveCount(18);
  const passer = page.getByRole('button', { name: /^Passer/ });
  await expect(passer).toHaveClass(/evidence/, { timeout: 10_000 });
  await passer.click();
  await expect(page.getByRole('group', { name: 'Passer maintenant ?' })).toHaveCount(0);
  await expect(page.getByText('Victoire', { exact: true })).toBeVisible({ timeout: 20_000 });
});
