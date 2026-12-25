import { readFileSync } from 'node:fs';
import { avecMetaCsp } from './csp';
import { adresseReseauNatif, cspNative, pageNative, RESERVE_AU_SITE } from './natif';

const page = pageNative(readFileSync('index.html', 'utf8'));
const csp = cspNative(JSON.parse(readFileSync('vercel.json', 'utf8')) as Parameters<typeof cspNative>[0]);

describe('build des applications iOS et Android', () => {
  it('la page ne demande aucun fichier réservé au site', () => {
    const fichiers = [...page.matchAll(/<(?:link|script)[^>]+(?:href|src)="\/([^"/]+)/g)].map(m => m[1]);
    expect(fichiers.filter(f => RESERVE_AU_SITE.test(f))).toEqual([]);
  });
  it('le réseau KataGo n’a pas d’extension .gz (Android le décompresserait)', () => {
    expect(adresseReseauNatif()).toMatch(/^\/reseaux\/g170-.*\.reseau$/);
  });
  it('la page porte la CSP du site, avec l’empreinte de ses scripts', () => {
    const balise = /http-equiv="Content-Security-Policy" content="([^"]+)"/.exec(avecMetaCsp(page, csp))?.[1] ?? '';
    expect(balise).toContain("default-src 'self'");
    expect(balise).toContain('supabase.co');
    expect(balise).not.toContain('frame-ancestors');
    expect(/script-src ([^;]+)/.exec(balise)?.[1]).not.toContain('unsafe-inline');
    expect(balise.match(/sha256-/g)?.length).toBeGreaterThanOrEqual(3);
  });
});
