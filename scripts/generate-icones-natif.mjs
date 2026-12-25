// Icônes et écrans de lancement des applications iOS et Android, à partir de public/icon.svg et du logo de l'ouverture
// (index.html, `.ouv-logo`). Même outil que generate-icons.mjs (Chromium de Playwright).
// Usage : node scripts/generate-icones-natif.mjs
import { readFile, mkdir } from 'node:fs/promises';
import { dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from '@playwright/test';

const racine = fileURLToPath(new URL('..', import.meta.url));
const icone = await readFile(`${racine}public/icon.svg`, 'utf8');
const logo = (await readFile(`${racine}index.html`, 'utf8')).match(/<svg class="ouv-logo"[\s\S]*?<\/svg>/)?.[0];
if (!logo) throw new Error('index.html : logo de l’ouverture (.ouv-logo) introuvable');

const navigateur = await chromium.launch();

/** Dessine `svg` sur `part` du côté (en px), centré. `rond` : découpe en disque. `fond` absent : transparent. */
async function image(fichier, cote, svg, { part = 1, rond = false, fond } = {}) {
  const page = await navigateur.newPage({ viewport: { width: cote, height: cote } });
  await page.setContent(`<style>html,body{margin:0;background:${fond ?? 'transparent'}}
    svg{position:absolute;inset:0;margin:auto;width:${cote * part}px;height:${cote * part}px;${rond ? 'border-radius:50%;' : ''}}
    .ouv-logo .detache{fill:#1C1916} .ouv-logo .detache-debut{display:none} .ouv-logo .lune{stroke:#F3EDE3;stroke-opacity:.22}</style>${svg}`);
  await mkdir(dirname(racine + fichier), { recursive: true });
  await page.screenshot({ path: racine + fichier, omitBackground: !fond });
  await page.close();
  console.log(fichier);
}

const IOS = 'ios/App/App/Assets.xcassets';
await image(`${IOS}/AppIcon.appiconset/AppIcon-512@2x.png`, 1024, icone, { fond: '#1C1916' }); // Apple refuse la transparence
for (const n of [1, 2, 3]) await image(`${IOS}/Splash.imageset/splash-${n}x.png`, 240 * n, logo); // 240 pt, comme l'ouverture

const RES = 'android/app/src/main/res';
for (const [densite, n] of Object.entries({ mdpi: 1, hdpi: 1.5, xhdpi: 2, xxhdpi: 3, xxxhdpi: 4 })) {
  await image(`${RES}/mipmap-${densite}/ic_launcher.png`, 48 * n, icone);
  await image(`${RES}/mipmap-${densite}/ic_launcher_round.png`, 48 * n, icone, { rond: true });
  // Icône adaptative : 108 dp, dont seul le disque central de 66 dp est toujours visible.
  await image(`${RES}/mipmap-${densite}/ic_launcher_foreground.png`, 108 * n, logo, { part: 0.95 });
}
await navigateur.close();
