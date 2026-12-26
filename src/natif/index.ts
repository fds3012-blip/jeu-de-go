// Applications iOS et Android (Capacitor, docs/ops/stores.md). Chargé par main.tsx seulement dans le build
// `--mode natif` : rien de ce dossier n'arrive sur le site. Les écrans gardent leur code web : ce module donne à la
// page ce que la WebView n'a pas (navigator.vibrate, navigator.share, téléchargement d'un fichier).
import { Capacitor, SystemBars, SystemBarsStyle } from '@capacitor/core';
import { App } from '@capacitor/app';
import { Directory, Filesystem } from '@capacitor/filesystem';
import { Haptics, type ImpactStyle } from '@capacitor/haptics';
import { Share } from '@capacitor/share';
import { chocs } from './haptique';
import { suivreRappels } from './rappels';

function definir(nom: 'vibrate' | 'share' | 'canShare', valeur: unknown): void {
  Object.defineProperty(navigator, nom, { value: valeur, configurable: true, writable: true });
}

function vibrer(motif: number | number[]): boolean {
  for (const c of chocs(motif)) {
    setTimeout(() => { Haptics.impact({ style: c.force as ImpactStyle }).catch(() => {}); }, c.a);
  }
  return true;
}

function base64(f: Blob): Promise<string> {
  return new Promise((ok, non) => {
    const l = new FileReader();
    l.onload = () => ok(String(l.result).split(',')[1] ?? '');
    l.onerror = () => non(l.error ?? new Error('Fichier illisible'));
    l.readAsDataURL(f);
  });
}

/** Feuille de partage du téléphone. Un fichier passe par le cache de l'app, que le système vide lui-même. */
async function partager(d: ShareData): Promise<void> {
  const files = await Promise.all((d.files ?? []).map(async f =>
    (await Filesystem.writeFile({ path: f.name, data: await base64(f), directory: Directory.Cache })).uri));
  try {
    await Share.share({ title: d.title, text: d.text, url: d.url, ...(files.length ? { files } : {}) });
  } catch (e) {
    // Même erreur que Web Share : les écrans savent que le joueur a refermé la feuille.
    if (/cancel/i.test(e instanceof Error ? e.message : String(e))) throw new DOMException('Partage annulé', 'AbortError');
    throw e;
  }
}

/** Une WebView ne sait pas télécharger un `blob:` : le lien ouvre la feuille de partage (« Enregistrer dans Fichiers »). */
function surLien(e: MouseEvent): void {
  const a = (e.target as Element | null)?.closest?.('a[download]') as HTMLAnchorElement | null;
  if (!a?.href.startsWith('blob:')) return;
  e.preventDefault();
  void fetch(a.href).then(r => r.blob())
    .then(b => partager({ files: [new File([b], a.download, { type: b.type })] }))
    .catch((err: unknown) => { if (!(err instanceof DOMException && err.name === 'AbortError')) console.warn('Fichier non partagé', err); });
}

/** Heure et batterie lisibles sur le thème choisi dans le Profil, même s'il diffère de celui du téléphone. */
function suivreTheme(): void {
  const poser = () => {
    const theme = document.documentElement.getAttribute('data-theme');
    const style = theme === 'dark' ? SystemBarsStyle.Dark : theme === 'light' ? SystemBarsStyle.Light : SystemBarsStyle.Default;
    SystemBars.setStyle({ style }).catch(() => {});
  };
  poser();
  new MutationObserver(poser).observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] });
}

export function demarrerNatif(): void {
  if (!Capacitor.isNativePlatform()) return;
  if (typeof navigator.vibrate !== 'function') definir('vibrate', vibrer);
  definir('share', partager);
  definir('canShare', () => true);
  document.addEventListener('click', surLien, true);
  suivreTheme();
  suivreRappels();
  if (Capacitor.getPlatform() === 'android') {
    // Le retour d'Android passe par l'historique, comme dans un navigateur : src/app/retourSysteme.ts fait le reste.
    void App.addListener('backButton', ({ canGoBack }) => { if (canGoBack) history.back(); else void App.exitApp(); });
  }
}
