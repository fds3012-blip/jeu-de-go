import { expect, type Page } from '@playwright/test';
import { onglet } from './onglet';
import { plateau } from './plateau';

/** Ouvre l'introduction complète (10 écrans) : Apprendre, puis « Revoir les règles ». « Jamais joué » n'en montre que trois. */
export async function ouvrirReglesCompletes(page: Page): Promise<void> {
  await onglet(page, /^(Apprendre|Learn)$/);
  await page.getByTestId('revoir-regles').click();
  await expect(plateau(page, 7)).toBeVisible();
}
