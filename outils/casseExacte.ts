// Sur un Mac, le disque ne distingue pas les majuscules : `./Direct` (écran, Direct.tsx) y trouve d'abord `direct.ts`
// (logique), et le build échoue. Une vingtaine de paires de src/ sont dans ce cas. Ce plugin choisit le fichier dont le
// nom est exactement celui demandé, comme Linux (#767 : l'application iOS se compile sur un Mac).
import { readdirSync } from 'node:fs';
import { basename, dirname, isAbsolute, join } from 'node:path';
import type { Plugin } from 'vite';

const EXTENSIONS = ['.ts', '.tsx'];

/** Fichier demandé sans extension par `importeur`, ou null si le cas ne nous concerne pas. */
export function fichierExact(source: string, importeur: string | undefined): string | null {
  if (!importeur || importeur.startsWith('\0') || importeur.includes('node_modules')) return null;
  if (!isAbsolute(source) && !/^\.\.?\//.test(source)) return null;
  const chemin = isAbsolute(source) ? source : join(dirname(importeur), source);
  let noms: string[];
  try { noms = readdirSync(dirname(chemin)); } catch { return null; }
  if (noms.includes(basename(chemin))) return null;
  const extension = EXTENSIONS.find(e => noms.includes(basename(chemin) + e));
  return extension ? chemin + extension : null;
}

export const casseExacte = (): Plugin => ({
  name: 'go-casse-exacte',
  enforce: 'pre',
  resolveId: (source, importeur) => fichierExact(source, importeur),
});
