// Build des applications iOS et Android (`npm run build:natif`, docs/ops/stores.md) : la même app que le site, sans ce
// qui ne sert qu'au site, dans dist-natif/. Capacitor la copie ensuite dans ios/ et android/ (`npx cap sync`).
import { readFileSync, readdirSync, renameSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import type { Plugin } from 'vite';
import { avecMetaCsp, directives, entetesGlobaux } from './csp';

export const DOSSIER_NATIF = 'dist-natif';

/** Fichiers de public/ réservés au site : service worker, manifestes, aperçus de liens, écrans de lancement de la PWA. */
export const RESERVE_AU_SITE = /^(sw\.js|manifest.*\.webmanifest|apercu.*\.png|lancement)$/;

const RESEAUX = 'public/reseaux';

/** Android décompresse les `.gz` de ses ressources et leur retire l'extension : le réseau KataGo change de nom. */
export const nomNatif = (fichier: string) => fichier.replace(/\.bin\.gz$/, '.reseau');

/** Adresse du réseau KataGo dans l'app (`VITE_KATAGO_MODEL_URL`). */
export function adresseReseauNatif(): string {
  const reseaux = readdirSync(RESEAUX).filter(f => f.endsWith('.bin.gz'));
  if (reseaux.length !== 1) throw new Error(`${RESEAUX} : un seul réseau attendu, ${reseaux.length} trouvé(s)`);
  return `/reseaux/${nomNatif(reseaux[0])}`;
}

/**
 * Première image de l'ouverture (index.html) : l'écran de lancement natif est toujours sombre, comme celui du manifeste.
 * Android 12 et plus montre le logo en petit, l'iPhone à la taille de l'ouverture.
 */
const DEBUT = `<script>(function (h) { if (h.hasAttribute('data-ouverture')) h.setAttribute('data-ouverture-debut', /Android/.test(navigator.userAgent) ? 'android' : 'sombre'); })(document.documentElement);</script>`;

/** La page du site, sans les balises qui mènent à un fichier absent de l'app. */
export function pageNative(html: string): string {
  return html
    .replace(/<!--LANCEMENT-IOS-->[\s\S]*?<!--\/LANCEMENT-IOS-->\s*/, '')
    .replace(/<link rel="manifest"[^>]*>\s*/, '')
    .replace('</head>', `  ${DEBUT}\n  </head>`);
}

/** CSP de vercel.json, dans la page : l'app n'a pas d'en-têtes HTTP. `frame-ancestors` n'existe pas dans une balise. */
export function cspNative(vercel: Parameters<typeof entetesGlobaux>[0]): Record<string, string[]> {
  const entete = entetesGlobaux(vercel).find(e => e.key === 'Content-Security-Policy');
  if (!entete) throw new Error('vercel.json : Content-Security-Policy introuvable');
  const d = directives(entete.value);
  delete d['frame-ancestors'];
  return d;
}

export function preparerNatif(): Plugin {
  let racine = '.';
  return {
    name: 'go-natif',
    apply: 'build',
    configResolved(c) { racine = c.root; },
    closeBundle: {
      order: 'post',
      sequential: true,
      handler(erreur?: Error) {
        if (erreur) return; // build raté : rien n'est écrit, et une erreur ici cacherait la vraie
        const dossier = join(racine, DOSSIER_NATIF);
        for (const f of readdirSync(dossier)) if (RESERVE_AU_SITE.test(f)) rmSync(join(dossier, f), { recursive: true });
        const reseaux = join(dossier, 'reseaux');
        for (const f of readdirSync(reseaux)) renameSync(join(reseaux, f), join(reseaux, nomNatif(f)));
        const vercel = JSON.parse(readFileSync(join(racine, 'vercel.json'), 'utf8')) as Parameters<typeof entetesGlobaux>[0];
        const page = join(dossier, 'index.html');
        writeFileSync(page, avecMetaCsp(pageNative(readFileSync(page, 'utf8')), cspNative(vercel)));
      },
    },
  };
}
