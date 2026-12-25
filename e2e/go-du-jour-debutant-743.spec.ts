import { expect, test, type Page } from '@playwright/test';
import { jouer } from './plateau';

// Issue #743 : deux Go du jour, « Débutant » et « Pour tous ». Horloge figée le 14 janvier 2027 (n° 110) :
// Débutant est e01, « Deux pierres au centre ».
const JOUR = new Date('2027-01-14T12:00:00+01:00');
const DEBUTANT = 'Deux pierres au centre';

/** Appareil d'un joueur qui a répondu « Jamais joué », puis fait une partie. */
async function debutant(page: Page) {
  await page.clock.setFixedTime(JOUR);
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.addInitScript(() => {
    localStorage.setItem('go.connait-go.v1', '"jamais"');
    localStorage.setItem('go.parties.v1', JSON.stringify({ n: 1, ordi: 1, dernier: 'pomme' }));
  });
}
const problemes = (page: Page) => page.getByRole('navigation').getByRole('button', { name: 'Problèmes' }).click();
const version = (page: Page, name: string) => page.getByRole('group', { name: 'Niveau du Go du jour' }).getByRole('button', { name });

test('un débutant reçoit un problème facile, il compte pour la série et se partage', async ({ page }) => {
  await debutant(page);
  await page.addInitScript(() => {
    const w = window as unknown as { __partages: ShareData[] };
    w.__partages = [];
    Object.defineProperty(navigator, 'share', { configurable: true, value: async (d: ShareData) => { w.__partages.push(d); } });
  });
  await page.goto('/');
  await problemes(page);
  await expect(version(page, 'Débutant')).toHaveAttribute('aria-pressed', 'true');
  await expect(page.locator('.du-jour h3')).toHaveText(DEBUTANT);
  await expect(page.locator('.du-jour .difficulte-mot')).toHaveText('Facile');
  expect((await version(page, 'Débutant').boundingBox())!.height).toBeGreaterThanOrEqual(44);

  await page.getByRole('button', { name: 'Résoudre le Go du jour' }).click();
  await jouer(page, 'E4');
  await page.getByRole('button', { name: 'Partager' }).click();
  const partages = await page.evaluate(() => (window as unknown as { __partages: ShareData[] }).__partages);
  expect(partages).toEqual([{ text: 'Go du jour débutant n° 110 · résolu en 1 essai · série 1 🔥', url: 'https://mochi-go.app/j/110?niveau=debutant' }]);

  // Fait : la même version reste affichée, dans Problèmes.
  await page.goto('/');
  await problemes(page);
  await expect(page.getByTestId('entree-du-jour')).toContainText('Fait');
  await expect(page.locator('#jour-titre')).toHaveCount(0);
  await page.getByTestId('entree-du-jour').click();
  await expect(page.locator('.lecteur-nom h2')).toHaveText(DEBUTANT);
});

test('« Pour tous » en un toucher ; le choix est gardé, sur l’accueil aussi', async ({ page }) => {
  await debutant(page);
  await page.goto('/');
  await problemes(page);
  await version(page, 'Pour tous').click();
  const titre = page.locator('.du-jour h3');
  await expect(titre).not.toHaveText(DEBUTANT);
  const commun = await titre.innerText();
  await page.reload();
  await problemes(page);
  await expect(version(page, 'Pour tous')).toHaveAttribute('aria-pressed', 'true');
  await expect(titre).toHaveText(commun);
  await page.getByRole('navigation').getByRole('button', { name: 'Jouer' }).click();
  await expect(page.locator('.tuile-probleme b')).toHaveText(commun);
});

test('le lien partagé d’un débutant rouvre son problème, même chez un joueur confirmé', async ({ page }) => {
  // Réglage des tests : « Je sais jouer », donc « Pour tous » d'office.
  await page.clock.setFixedTime(JOUR);
  await page.goto('/j/110?niveau=debutant');
  await expect(page.locator('.lecteur-nom h2')).toHaveText(DEBUTANT);
  await expect(page).not.toHaveURL(/niveau=/);
  await page.goto('/j/110');
  await expect(page.locator('.lecteur-nom h2')).not.toHaveText(DEBUTANT);
});

for (const [w, h] of [[390, 844], [320, 568]] as const) for (const colorScheme of ['light', 'dark'] as const) {
  test(`${w} × ${h} ${colorScheme} : les deux versions tiennent, « Résoudre » reste en vue`, async ({ page }) => {
    await page.setViewportSize({ width: w, height: h });
    await page.emulateMedia({ colorScheme });
    await debutant(page);
    await page.goto('/');
    await problemes(page);
    await expect(version(page, 'Débutant')).toBeVisible();
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
    const bas = await page.locator('.du-jour .cta').evaluate(e => e.getBoundingClientRect().bottom);
    const barre = await page.getByRole('navigation').evaluate(e => e.getBoundingClientRect().top);
    if (process.env.CAPTURES) await page.screenshot({ path: `${process.env.CAPTURES}/go-du-jour-${w}-${colorScheme}.jpg`, type: 'jpeg', quality: 80 });
    expect(bas).toBeLessThanOrEqual(barre);
  });
}
