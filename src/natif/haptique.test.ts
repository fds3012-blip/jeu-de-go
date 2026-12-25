import { VIBRATIONS } from '../ui/haptics';
import { chocs } from './haptique';

describe('vibrations de l’app iPhone', () => {
  it('une pose : un choc léger, tout de suite', () => {
    expect(chocs(VIBRATIONS.pose)).toEqual([{ a: 0, force: 'LIGHT' }]);
  });
  it('un motif : un choc par vibration, aux mêmes instants, sans choc pour les pauses', () => {
    expect(chocs(VIBRATIONS.capture)).toEqual([{ a: 0, force: 'MEDIUM' }, { a: 60, force: 'MEDIUM' }]);
    expect(chocs(VIBRATIONS.victoire)).toEqual([{ a: 0, force: 'HEAVY' }, { a: 90, force: 'HEAVY' }]);
  });
  it('arrêt des vibrations (0 ou motif vide) : rien', () => {
    expect(chocs(0)).toEqual([]);
    expect(chocs([])).toEqual([]);
  });
});
