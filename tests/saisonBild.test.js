import { expect, it, vi } from 'vitest';

vi.mock('../src/utils/supabase', () => ({ supabaseDb: {}, supabase: {}, usingFallback: true, tabelleFehlt: () => false }));
const { saisonBild } = await import('../src/utils/saisonBild');
const { istFrisch, spielstand } = await import('../src/utils/liveSpiel');

const v = (o) => ({ fifa_version: 'FC26', ...o });
const daten = {
  matches: [
    v({ id: 2, date: '2026-02-01', goalsa: 4, goalsb: 0 }),
    v({ id: 1, date: '2026-01-01', goalsa: 2, goalsb: 1, prizeaek: 950000, prizereal: -600000 }),
    v({ id: 3, date: '2026-02-01', goalsa: 4, goalsb: 5 }),
    v({ id: 4, date: '2025-01-01', goalsa: 0, goalsb: 9, fifa_version: 'FC25' }),
  ],
  players: [v({ id: 1, name: 'Anton', team: 'AEK', goals: 7 }), v({ id: 2, name: 'Bruno', team: 'Real', goals: 9, fifa_version: 'FC25' })],
  sds: [v({ name: 'Anton', team: 'AEK', count: 2 })],
  transactions: [
    v({ team: 'Real', type: 'Echtgeld-Ausgleich', amount: 6 }),
    v({ team: 'Real', type: 'Echtgeld-Ausgleich (getilgt)', amount: -5 }),
    v({ team: 'Real', type: 'Preisgeld', amount: 950000 }),
  ],
  abend: [v({ art: 'bier', person: 'philip', menge: 1 }), v({ art: 'shot40', person: 'alexander', menge: 1 }),
    v({ art: 'stern', person: 'philip', menge: 3 })],
};

it('zählt nur die gewählte Saison', () => {
  expect(saisonBild('FC26', daten)).toMatchObject({
    spiele: 3, von: '2026-01-01', siege: { AEK: 2, Real: 1 }, tore: { AEK: 10, Real: 6 },
    hoechster: { stand: '4:0', sieger: 'AEK' }, torreichstes: { stand: '4:5' },
    serie: { laenge: 2, seite: 'AEK' }, torjaeger: { name: 'Anton', anzahl: 7 }, sds: { anzahl: 2 },
    // Verrechnet wird beim Sieger, bezahlt hat der Verlierer.
    echtgeld: { AEK: 5, Real: 6 }, bier: { AEK: 0, Real: 1 }, schnaps: { AEK: 1, Real: 0 },
  });
});

it('ohne Einzelspiele kein Bild', () => expect(saisonBild('FC16', daten)).toBeNull());

it('Live-Stand aus den Toren, und ein vergessenes Spiel verschwindet', () => {
  expect(spielstand({ goals: [{ team: 'AEK', player: 'A' }, { team: 'Real', player: 'B' }, { team: 'AEK', player: 'C' }] }))
    .toMatchObject({ AEK: 2, Real: 1, letztes: { player: 'C' } });
  const jetzt = Date.parse('2026-12-31T23:00:00Z');
  expect(istFrisch({ aktiv: true, geaendert: '2026-12-31T22:00:00Z' }, jetzt)).toBe(true);
  expect(istFrisch({ aktiv: true, geaendert: '2026-12-31T19:00:00Z' }, jetzt)).toBe(false);
  expect(istFrisch({ aktiv: false, geaendert: '2026-12-31T22:59:00Z' }, jetzt)).toBe(false);
});
