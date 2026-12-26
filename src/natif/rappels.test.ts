import { beforeEach, describe, expect, it, vi } from 'vitest';
import { RAPPEL_KEY } from '../app/rappelEtat';
import { SERIE_KEY, numeroDuJour } from '../app/goDuJour';

const notifs = vi.hoisted(() => ({
  checkPermissions: vi.fn(), requestPermissions: vi.fn(), schedule: vi.fn(async () => {}), cancel: vi.fn(async () => {}),
  createChannel: vi.fn(async () => {}), addListener: vi.fn(),
}));
vi.mock('@capacitor/local-notifications', () => ({ LocalNotifications: notifs }));
const stock = new Map<string, string>();
vi.stubGlobal('localStorage', { getItem: (k: string) => stock.get(k) ?? null, setItem: (k: string, v: string) => { stock.set(k, v); } });
const { poserRappels } = await import('./rappels');

interface Pose { id: number; title: string; isExactNotification: boolean; schedule: { at: Date } }
const poses = () => (notifs.schedule.mock.calls as unknown as [{ notifications: Pose[] }][])[0][0].notifications;

describe('poser les rappels du téléphone (#770)', () => {
  beforeEach(() => {
    stock.clear();
    vi.clearAllMocks();
    vi.useFakeTimers({ now: new Date(2026, 11, 26, 10), toFake: ['Date'] });
    notifs.checkPermissions.mockResolvedValue({ display: 'granted' });
  });
  const allumer = () => localStorage.setItem(RAPPEL_KEY, JSON.stringify({ actif: true, moment: 'soir' }));

  it('allumé : 14 rappels à l’heure choisie, jamais en heure exacte (Android ouvrirait ses réglages)', async () => {
    allumer();
    await poserRappels();
    expect(poses().map(n => n.id)).toEqual(Array.from({ length: 14 }, (_, i) => i + 1));
    expect(poses()[0].schedule.at).toEqual(new Date(2026, 11, 26, 18));
    expect(poses().every(n => n.title && n.isExactNotification === false)).toBe(true);
  });
  it('déjà joué aujourd’hui : le premier est demain', async () => {
    allumer();
    localStorage.setItem(SERIE_KEY, JSON.stringify({ n: 1, dernier: numeroDuJour(new Date()) }));
    await poserRappels();
    expect(poses()[0].schedule.at).toEqual(new Date(2026, 11, 27, 18));
  });
  it('coupé : tout est retiré, rien n’est posé', async () => {
    await poserRappels();
    expect(notifs.schedule).not.toHaveBeenCalled();
    expect(notifs.cancel).toHaveBeenCalledOnce();
  });
  it('permission retirée : rien n’est demandé au joueur', async () => {
    allumer();
    notifs.checkPermissions.mockResolvedValue({ display: 'denied' });
    await poserRappels();
    expect(notifs.schedule).not.toHaveBeenCalled();
    expect(notifs.requestPermissions).not.toHaveBeenCalled();
  });
});
