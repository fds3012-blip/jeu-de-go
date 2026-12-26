// Essai de démarrage des applications iOS et Android, en CI seulement (.github/workflows/natif.yml) : ajoute à la copie
// web déjà synchronisée une page qui vérifie ce que seule une vraie WebView peut dire, puis l'écrit dans la console
// (« ESSAI-NATIF OK » ou « ESSAI-NATIF ECHEC … »). Jamais dans une version envoyée aux stores.
// Usage : node scripts/essai-natif.mjs ios/App/App/public
import { readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

const dossier = process.argv[2];
const assets = readdirSync(join(dossier, 'assets'));
const un = motif => {
  const f = assets.filter(x => motif.test(x));
  if (f.length !== 1) throw new Error(`${motif} : un fichier attendu, ${f.length} trouvé(s)`);
  return `/assets/${f[0]}`;
};
const katago = un(/^worker-[\w-]+\.js$/), simple = un(/^simple\.worker-[\w-]+\.js$/);
const reseau = `/reseaux/${readdirSync(join(dossier, 'reseaux')).find(f => f.endsWith('.reseau'))}`;

/** Exécutée dans la WebView. */
function essai(adresses) {
  const attendre = (nom, ms, f) => Promise.race([
    new Promise(f), new Promise((_, non) => setTimeout(() => non(new Error('délai dépassé')), ms)),
  ]).then(v => { console.log(`ESSAI-NATIF ${nom} : ${v}`); }, e => { throw new Error(`${nom} : ${e.message || e}`); });
  const vrai = (nom, v) => attendre(nom, 100, (ok, non) => { if (v) ok(v); else non(new Error('absent')); });
  const travailleur = (nom, url, demande, fini) => attendre(nom, 150_000, (ok, non) => {
    const w = new Worker(url, { type: 'module' });
    w.onerror = e => non(new Error(e.message || 'Worker refusé'));
    w.onmessage = e => { if (e.data.error) non(new Error(e.data.error)); else { const r = fini(e.data); if (r) ok(r); } };
    w.postMessage(demande);
  });
  const blocages = [];
  // Rappel allumé avant le démarrage de l'app : elle doit poser ses 14 notifications (#770). La CI donne la permission à
  // l'émulateur Android ; le simulateur iPhone ne le permet pas, on y vérifie seulement que le module répond.
  localStorage.setItem('go.rappel.v1', JSON.stringify({ actif: true, moment: 'soir' }));
  const rappels = async () => {
    const n = window.Capacitor.Plugins.LocalNotifications;
    const { display } = await n.checkPermissions();
    if (display !== 'granted') return window.Capacitor.getPlatform() === 'ios' && `permission ${display}`;
    const { notifications } = await n.getPending();
    return notifications.length === 14 && `14 posés, « ${notifications[0].title} »`;
  };
  document.addEventListener('securitypolicyviolation', e => blocages.push(`${e.effectiveDirective} ${e.blockedURI}`));
  setTimeout(async () => {
    try {
      await vrai('plateforme', window.Capacitor?.isNativePlatform() && window.Capacitor.getPlatform());
      await vrai('écran', document.querySelector('#root button')?.textContent);
      await vrai('vibrations', typeof navigator.vibrate === 'function');
      await vrai('partage', navigator.canShare?.({ files: [] }));
      await vrai('contexte sûr', isSecureContext && !!crypto.subtle);
      await vrai('rappels', await rappels());
      await travailleur('moteur simple', adresses.simple, { id: 1, kind: 'ping' }, r => r.id === 1 && 'répond');
      await travailleur('KataGo', adresses.katago, { id: 1, type: 'init', urls: [new URL(adresses.reseau, location.href).href] },
        r => r.type === 'ready' && `${r.backend}, ${Math.round(r.ms)} ms`);
      if (blocages.length) throw new Error(`CSP : ${blocages.join(' ; ')}`);
      console.log('ESSAI-NATIF OK');
    } catch (e) { console.log(`ESSAI-NATIF ECHEC ${e.message}`); }
  }, 6000);
}

writeFileSync(join(dossier, 'essai-natif.js'), `(${essai})(${JSON.stringify({ katago, simple, reseau })});\n`);
const page = join(dossier, 'index.html');
const html = readFileSync(page, 'utf8');
if (!html.includes('essai-natif.js')) writeFileSync(page, html.replace('</head>', '<script src="/essai-natif.js"></script></head>'));
