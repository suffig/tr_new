import { beforeEach, describe, expect, it, vi } from 'vitest';

const submitMatch = vi.hoisted(() => vi.fn());
vi.mock('../src/utils/matchBusinessLogic', () => ({ MatchBusinessLogic: { submitMatch } }));
vi.mock('../src/utils/fifaVersionManager', () => ({ getCurrentFifaVersion: () => 'FC27' }));
vi.mock('../src/utils/supabase', () => ({ supabaseDb: {}, oderWirf: (x) => x }));
const speicher = new Map();
vi.stubGlobal('localStorage', {
  getItem: (k) => speicher.get(k) ?? null, setItem: (k, v) => speicher.set(k, v), removeItem: (k) => speicher.delete(k),
});

const { alsAuftrag, sendeWartende, stelleAn, verwerfe, wartende } = await import('../src/utils/warteschlange');
const keinNetz = () => Object.assign(new Error('Failed to fetch'), { netz: true });
const ok = { success: true, matchId: 1, warnungen: [] };

describe('Warteschlange', () => {
  beforeEach(() => {
    wartende().forEach((w) => verwerfe(w.auftrag.vorgang));
    submitMatch.mockReset();
  });

  it('sendet der Reihe nach, mit der Kennung und Saison vom Eintragen', async () => {
    const a = alsAuftrag({ goalsa: 1 }), b = alsAuftrag({ goalsa: 2 });
    stelleAn(a); stelleAn(b);
    submitMatch.mockResolvedValue(ok);
    expect(await sendeWartende()).toBe(2);
    expect(submitMatch.mock.calls.map(([x]) => x)).toEqual([a, b]);
    expect(a).toMatchObject({ saison: 'FC27', vorgang: expect.stringMatching(/^[0-9a-f-]{36}$/) });
    expect(wartende()).toEqual([]);
  });

  it('behält ohne Netz alles und versucht es später wieder', async () => {
    stelleAn(alsAuftrag({})); stelleAn(alsAuftrag({}));
    submitMatch.mockRejectedValueOnce(keinNetz());
    expect(await sendeWartende()).toBe(0);
    expect(submitMatch).toHaveBeenCalledTimes(1);
    expect(wartende().map((w) => w.fehler)).toEqual([null, null]);
    submitMatch.mockResolvedValue(ok);
    expect(await sendeWartende()).toBe(2);
  });

  it('hält nach einem echten Fehler an, bis jemand entscheidet', async () => {
    stelleAn(alsAuftrag({})); stelleAn(alsAuftrag({}));
    submitMatch.mockRejectedValueOnce(new Error('Spiel nicht gespeichert'));
    await sendeWartende();
    expect(wartende()[0].fehler).toBe('Spiel nicht gespeichert');
    expect(await sendeWartende()).toBe(0);
    expect(submitMatch).toHaveBeenCalledTimes(1);
    submitMatch.mockResolvedValue(ok);
    expect(await sendeWartende(undefined, { auchFehler: true })).toBe(2);
  });

  it('sendet nicht doppelt, wenn zweimal gleichzeitig angestoßen', async () => {
    stelleAn(alsAuftrag({}));
    submitMatch.mockResolvedValue(ok);
    await Promise.all([sendeWartende(), sendeWartende()]);
    expect(submitMatch).toHaveBeenCalledTimes(1);
  });

  it('dasselbe Spiel steht nur einmal an', () => {
    const a = alsAuftrag({});
    stelleAn(a); stelleAn(a);
    expect(wartende()).toHaveLength(1);
  });
});
