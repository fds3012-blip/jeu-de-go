// Vibrations de l'app iPhone : WKWebView n'a pas `navigator.vibrate`. Un motif de src/ui/haptics.ts (durées en ms,
// une vibration puis une pause) devient une suite de chocs du moteur haptique, aux mêmes instants. Module pur.

export type Force = 'LIGHT' | 'MEDIUM' | 'HEAVY';
export interface Choc { a: number; force: Force }

const force = (ms: number): Force => (ms <= 12 ? 'LIGHT' : ms <= 20 ? 'MEDIUM' : 'HEAVY');

export function chocs(motif: number | readonly number[]): Choc[] {
  const durees = typeof motif === 'number' ? [motif] : motif;
  const suite: Choc[] = [];
  let a = 0;
  durees.forEach((ms, i) => {
    if (i % 2 === 0 && ms > 0) suite.push({ a, force: force(ms) });
    a += ms;
  });
  return suite;
}
