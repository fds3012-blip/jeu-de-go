import { resolve } from 'node:path';
import { fichierExact } from './casseExacte';

const ecran = resolve('src/app/App.tsx');

describe('noms de fichiers à la majuscule près', () => {
  it('distingue l’écran et sa logique', () => {
    expect(fichierExact('./Direct', ecran)).toBe(resolve('src/app/Direct.tsx'));
    expect(fichierExact('./direct', ecran)).toBe(resolve('src/app/direct.ts'));
    expect(fichierExact('../ui/Board', ecran)).toBe(resolve('src/ui/Board.tsx'));
  });
  it('laisse Vite résoudre le reste', () => {
    for (const s of ['react', './app.css', './Absent', './inconnu/Direct', '/src/main.tsx']) expect(fichierExact(s, ecran)).toBeNull();
    expect(fichierExact('./Direct', undefined)).toBeNull();
  });
});
