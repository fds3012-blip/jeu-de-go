import { expect, test, type Page } from '@playwright/test';
import { attendrePierre, fantome, jouer, ouvrirAvecMochi, pierres, plateau, point } from './plateau';
import { COUPS_JOUEUR, aToi, coupJoueur, finirPartie, garder, jouerCoups, ouvrirDepuisApprendre } from './decouverte';

// #745 : la partie de découverte est une vraie partie libre. Parcours complet depuis Apprendre, règles expliquées quand
// elles arrivent, aide après une hésitation, reprise après un rechargement, comptage fait par Mochi.
// CAPTURES_DIR=… : enregistre les captures des moments clés (revue de design), hors CI.

const bulle = (page: Page) => page.locator('.decouverte .mochi-bulle');
const scoreAffiche = (page: Page) => page.getByTestId('decouverte-score');

async function capture(page: Page, nom: string) {
  const dir = process.env.CAPTURES_DIR;
  if (!dir) return;
  await page.waitForTimeout(400);
  await page.screenshot({ path: `${dir}/${nom}-${page.viewportSize()!.width}.png` });
}

for (const largeur of [390, 320] as const) {
  test(`partie entière : capturer, entourer, compter (${largeur} px)`, async ({ page }) => {
    test.setTimeout(180_000);
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.setViewportSize({ width: largeur, height: largeur === 320 ? 568 : 844 });
    await page.goto('/');
    await ouvrirDepuisApprendre(page);

    // Le premier but, et aucun point imposé.
    await expect(page.getByRole('heading', { level: 2, name: 'Capture 3 pierres' })).toBeVisible();
    await expect(scoreAffiche(page)).toHaveText('0 / 3 pierres');
    await expect(bulle(page)).toContainText('Pose une pierre où tu veux');
    await expect(page.locator('.halos')).toHaveCount(0);
    await expect(page.locator('.decouverte .cta')).toHaveCount(0);
    const debut = (await plateau(page).boundingBox())!.width;
    await capture(page, '1-debut');

    // Les pierres se touchent : les libertés. Une seule liberté : l'atari. Puis la première prise.
    await jouerCoups(page, 1, 1);
    await expect(bulle(page)).toContainText('Les points verts sont les libertés de la mienne');
    await capture(page, '2-libertes');
    await jouerCoups(page, 2, 3);
    await expect(bulle(page)).toContainText('c’est l’atari');
    await capture(page, '3-atari');
    await jouerCoups(page, 4, 4);
    await expect(bulle(page)).toContainText('Capturée !');
    await expect(scoreAffiche(page)).toHaveText('1 / 3 pierres');
    await capture(page, '4-capture');

    // La troisième prise change le but, sur le même plateau.
    await jouerCoups(page, 5, 9);
    await expect(page.getByRole('heading', { level: 2, name: 'Entoure plus de terrain' })).toBeVisible();
    await expect(bulle(page)).toContainText('Nouveau but');
    await expect(scoreAffiche(page)).toHaveText(/^Toi \d+ · Mochi \d+$/);
    await capture(page, '5-terrain');
    await jouerCoups(page, 10, 10);
    await expect(bulle(page)).toContainText('C’est ton territoire');
    await capture(page, '6-territoire');
    await jouerCoups(page, 11, 27);
    await expect(bulle(page)).toContainText('Les points rouges');
    await expect(plateau(page).locator('[data-frontieres] *').first()).toBeAttached();
    await capture(page, '7-frontieres');
    // Le plateau garde la même taille d'un coup à l'autre, même quand la phrase change de longueur.
    expect((await plateau(page).boundingBox())!.width).toBeCloseTo(debut, 0);

    // Jusqu'au bout : Mochi passe, compte et ne demande de toucher aucune pierre.
    await jouerCoups(page, 28, COUPS_JOUEUR);
    await expect(bulle(page)).toContainText('On compte ?');
    await expect(page.locator('.decouverte .cta')).toHaveCount(1);
    await capture(page, '8-tout-ferme');
    await page.getByRole('button', { name: 'Compter les points' }).click();
    await expect(bulle(page)).toContainText('de territoire', { timeout: 30_000 });
    await capture(page, '9-compte');
    await page.getByRole('button', { name: 'Continuer' }).click();

    const fin = page.getByTestId('fin-decouverte');
    await expect(fin).toHaveAttribute('data-issue', 'gagne');
    await expect(page.getByRole('heading', { name: /^Victoire\s!$/ })).toBeFocused();
    await expect(fin.locator('.fin-acquis')).toContainText('Tu gagnes');
    await expect(fin.locator('.xp-en-ligne')).toContainText('XP');
    await expect(page.locator('.cta')).toHaveCount(1);
    await capture(page, '10-fin');
    expect(JSON.parse((await page.evaluate(() => localStorage.getItem('go.decouverte.v1')))!)).toEqual({ coups: '', vues: [], fini: true });
    // Relancer est à un geste ; l'XP d'une leçon ne se gagne qu'une fois.
    await fin.getByRole('button', { name: 'Rejouer' }).click();
    await expect(scoreAffiche(page)).toHaveText('0 / 3 pierres');
    await expect(pierres(page, 'noir')).toHaveCount(0);
    await page.getByRole('button', { name: 'Quitter la partie de découverte' }).click();
    await expect(page.getByTestId('carte-decouverte')).toHaveAttribute('data-etat', 'finie');
  });
}

test('partie vraiment libre : Mochi répond à n’importe quel coup, sans coup écrit d’avance', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/');
  await ouvrirDepuisApprendre(page);
  for (const [i, p] of ['A1', 'J9', 'E5', 'B7'].entries()) {
    await aToi(page);
    if (await plateau(page).locator(`g[data-point="${p}"][data-pierre]`).count()) continue;
    await jouer(page, p);
    await attendrePierre(page, p, 'noir');
    await aToi(page);
    await expect(pierres(page, 'blanc')).toHaveCount(i + 1);
  }
});

test('hésitation : Mochi entoure un endroit, sans jouer ; « Un coup de pouce » le fait tout de suite', async ({ page }) => {
  await page.clock.install();
  await page.goto('/');
  await ouvrirDepuisApprendre(page);
  await expect(page.locator('[data-indice]')).toHaveCount(0);
  await page.clock.runFor(20_000);
  await expect(page.locator('[data-indice]')).toHaveCount(1);
  await expect(bulle(page)).toContainText('N’importe quel croisement convient');
  await expect(pierres(page, 'noir')).toHaveCount(0);
  await capture(page, '11-aide');
  await page.reload();
  await ouvrirDepuisApprendre(page);
  await page.getByRole('button', { name: 'Un coup de pouce' }).click();
  await expect(page.locator('[data-indice]')).toHaveCount(1);
});

test('« Finir et compter » avant la fin : Mochi ferme les frontières pour les deux, puis compte', async ({ page }) => {
  test.setTimeout(90_000);
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await garder(page, 18);
  await page.goto('/');
  await ouvrirDepuisApprendre(page);
  const avant = await pierres(page, 'noir').count();
  await page.getByRole('button', { name: 'Finir et compter' }).click();
  await expect(page.locator('.decouverte[data-phase="compte"]')).toBeVisible({ timeout: 45_000 });
  expect(await plateau(page).locator('g[data-pierre="noir"]').count()).toBeGreaterThan(avant);
  await expect(bulle(page)).toContainText('de territoire');
  await capture(page, '12-compte-mortes');
});

test('reprise après un rechargement : même position, Mochi le dit ; « Quitter » ramène à Jouer avec Mochi', async ({ page }) => {
  await page.goto('/');
  await ouvrirDepuisApprendre(page);
  await jouerCoups(page, 1, 4);
  await page.reload();
  await page.getByRole('navigation').getByRole('button', { name: 'Apprendre' }).click();
  await ouvrirAvecMochi(page);
  await expect(page.getByTestId('carte-decouverte')).toHaveAttribute('data-etat', 'encours');
  await expect(page.getByTestId('carte-decouverte')).toContainText('Reprendre');
  await page.getByTestId('carte-decouverte').click();
  await expect(bulle(page)).toContainText('On reprend ta partie');
  await expect(scoreAffiche(page)).toHaveText('1 / 3 pierres');
  for (const n of [1, 2, 3, 4]) await attendrePierre(page, coupJoueur(n), 'noir');
  await page.getByRole('button', { name: 'Quitter la partie de découverte' }).click();
  await expect(page.getByTestId('carte-decouverte')).toBeVisible();
});

test('un ancien avancement (partie scénarisée d’avant #745) commence une partie neuve', async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem('go.decouverte.v1', JSON.stringify({ etape: 12, fini: false })));
  await page.goto('/');
  await ouvrirDepuisApprendre(page);
  await expect(bulle(page)).toContainText('Tu as Noir.');
  await expect(pierres(page, 'noir')).toHaveCount(0);
});

test('au doigt : la seconde touche confirme, comme dans une partie', async ({ page }) => {
  await page.goto('/');
  await ouvrirDepuisApprendre(page);
  const { x, y } = await point(page, 'E5');
  await page.touchscreen.tap(x, y);
  await expect(fantome(page)).toHaveCount(1);
  await page.touchscreen.tap(x, y);
  await attendrePierre(page, 'E5', 'noir');
});

test('en anglais, du début à la fin', async ({ page }) => {
  test.setTimeout(90_000);
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.addInitScript(() => localStorage.setItem('go.langue.v1', JSON.stringify('en')));
  await garder(page, 36);
  await page.goto('/');
  await page.getByRole('navigation').getByRole('button', { name: 'Learn' }).click();
  await page.getByRole('button', { name: /^Play with Mochi/ }).click();
  await page.getByTestId('carte-decouverte').click();
  await expect(bulle(page)).toContainText('We pick up your game where it was.');
  await finirPartie(page, 37);
  await expect(page.getByRole('heading', { name: 'Victory!' })).toBeVisible();
});
