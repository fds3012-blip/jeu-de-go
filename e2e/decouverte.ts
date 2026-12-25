import { expect, type Page } from '@playwright/test';
import { fromSgf, toLabel } from '../src/go/coords';
import { ouvrirAvecMochi, jouer } from './plateau';

// Partie de découverte (#524, libre depuis #745) : aides des parcours. La partie est libre ; pour des parcours
// reproductibles, les deux camps suivent ici une partie écrite d'avance (tirée du banc src/engine/decouverte.bench.test.ts,
// victoire du joueur 15 à 0) : les coups de Mochi passent par `window.__coupsOrdi` (build VITE_E2E).

/** Coups SGF, Noir d'abord : 1re prise au 4e coup du joueur, 3e au 9e, Mochi passe à la fin. */
export const PARTIE = 'effffeeeedecdegegfegfacefghfgdhdhecdgbbfibccagdfehdbdgieghfccfbegeebfdbgacaecgeibiidciadhaafahhchbgcfbhgdheafhbhgicbaidciibcabifhhddggdabaigchihhicaictt';
/** Coups du joueur dans la partie écrite. */
export const COUPS_JOUEUR = PARTIE.length / 4;
const coup = (i: number) => fromSgf(PARTIE.slice(i * 2, i * 2 + 2), 9);
/** Le n-ième coup du joueur (à partir de 1), « E4 ». */
export const coupJoueur = (n: number) => toLabel(coup(2 * (n - 1)), 9);

/** Avancement gardé après `n` coups de chaque camp, à poser dans `go.decouverte.v1` avant d'ouvrir l'écran. */
export const apresCoups = (n: number, vues: string[] = ['poser']) => JSON.stringify({ coups: PARTIE.slice(0, n * 4), vues, fini: false });
export const garder = (page: Page, n: number) => page.addInitScript(v => localStorage.setItem('go.decouverte.v1', v), apresCoups(n));

/** L'écran de la découverte, au joueur de jouer. */
export const aToi = (page: Page) => expect(page.locator('.decouverte[data-tour="toi"]')).toBeVisible();

/** Ouvre la découverte depuis Apprendre › Jouer avec Mochi (#652). */
export async function ouvrirDepuisApprendre(page: Page): Promise<void> {
  await page.getByRole('navigation').getByRole('button', { name: 'Apprendre' }).click();
  await ouvrirAvecMochi(page);
  await page.getByTestId('carte-decouverte').click();
  await expect(page.locator('.decouverte')).toBeVisible();
}

/** Joue les coups `de` à `a` (compris) de la partie écrite, réponses de Mochi comprises. */
export async function jouerCoups(page: Page, de: number, a: number): Promise<void> {
  await page.evaluate(c => { (window as unknown as { __coupsOrdi: number[] }).__coupsOrdi = c; }, Array.from({ length: a - de + 1 }, (_, k) => coup(2 * (de - 1 + k) + 1)));
  for (let n = de; n <= a; n++) {
    await aToi(page);
    await jouer(page, coupJoueur(n));
    await expect(page.locator('.decouverte[data-tour="mochi"]').or(page.locator(`.decouverte [data-point="${coupJoueur(n)}"]`)).first()).toBeAttached();
  }
  await aToi(page);
}

/** Joue du coup `de` jusqu'à l'écran de fin : dernier coup, Mochi passe, « Compter les points », « Continuer ». */
export async function finirPartie(page: Page, de = 1): Promise<void> {
  await jouerCoups(page, de, COUPS_JOUEUR);
  await page.locator('.decouverte [data-action="compter"]').click();
  await page.locator('.decouverte [data-action="continuer"]').click({ timeout: 30_000 });
  await expect(page.getByTestId('fin-decouverte')).toBeVisible();
}
