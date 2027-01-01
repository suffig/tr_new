import { expect, it, vi } from 'vitest';
vi.mock('../src/utils/abende', () => ({ logischesDatum: (ts) => new Date(ts).toISOString().slice(0, 10) }));
const { jeStufe, kipppunkt, spieleMitPegel } = await import('../src/utils/pegel');
const { monatsblatt, tagessieger } = await import('../src/utils/kalender');
const { abendZeilen, besterSchuetze } = await import('../src/utils/abendZeilen');
const { hattricks, rekordeDesSpiels } = await import('../src/utils/rekorde');

it('Monatsblatt beginnt am Montag und hat alle Tage', () => {
  const w = monatsblatt('2027-01'); // 1. Januar 2027 ist ein Freitag
  expect(w[0]).toEqual([null, null, null, null, '2027-01-01', '2027-01-02', '2027-01-03']);
  expect(w.flat().filter(Boolean)).toHaveLength(31);
  expect(monatsblatt('2027-02')).toHaveLength(4);
});
it('Tagessieger nach gewonnenen Spielen, nicht nach Toren', () => {
  expect(tagessieger([{ goalsa: 9, goalsb: 0 }, { goalsa: 0, goalsb: 1 }, { goalsa: 1, goalsb: 2 }])).toBe('Real');
  expect(tagessieger([{ goalsa: 1, goalsb: 0 }, { goalsa: 0, goalsb: 1 }])).toBe(null);
});

const bier = (datum, h, n = 1) => Array.from({ length: n }, () => ({ art: 'bier', person: 'philip', datum, ts: `${datum}T${h}:00:00Z` }));
it('Pegel: mit Uhrzeit genau, sonst Höchstwert; Abende ohne Getränk und Nachträge zählen anders', () => {
  const d = '2027-01-05';
  const { spiele, genau } = spieleMitPegel({
    ereignisse: bier(d, 20, 3), gewichte: { alexander: 100, philip: 100 },
    matches: [
      { date: d, goalsa: 1, goalsb: 2, eingetragen_am: `${d}T19:00:00Z` },
      { date: d, goalsa: 1, goalsb: 0 },
      { date: d, goalsa: 1, goalsb: 0, eingetragen_am: '2027-01-09T19:00:00Z' },
      { date: '2027-01-06', goalsa: 1, goalsb: 0 },
    ],
  });
  expect(genau).toBe(1);
  expect(spiele).toHaveLength(6);
  const p = spiele.filter((s) => s.person === 'philip');
  expect(p[0]).toMatchObject({ pegel: 0, sieg: true, tore: 2, gegen: 1 });
  expect(p[1].pegel).toBeGreaterThan(0.8);
  expect(p[2].pegel).toBe(p[1].pegel);
  expect(jeStufe(spiele, 'philip').map((s) => [s.text, s.anzahl, s.quote])).toEqual([['unter 0,3 ‰', 1, 1], ['0,8 bis 1,5 ‰', 2, 0]]);
});
it('nennt eine Grenze erst mit genug Spielen', () => {
  const l = (n, pegel, siege) => Array.from({ length: n }, (_, i) => ({ person: 'philip', pegel, sieg: i < siege, tore: 1, gegen: 1 }));
  expect(kipppunkt([...l(5, 0, 4), ...l(4, 1, 0)], 'philip')).toBe(null);
  expect(kipppunkt([...l(5, 0, 4), ...l(5, 1, 1)], 'philip')).toEqual({ ab: 0.3, darunter: 0.8, darueber: 0.2 });
  expect(kipppunkt([...l(10, 0, 5), ...l(10, 1, 5)], 'philip')).toBe(null);
});

it('Abendbild nennt nur, was es gab', () => {
  const je = (alexander, philip) => ({ alexander, philip, gesamt: alexander + philip });
  const null0 = je(0, 0);
  const stand = { sterne: null0, bier: je(0, 1), shot20: null0, shot40: je(1, 0), schnaps: je(2, 0), bj: null0 };
  const spiele = [{ goalslista: '[{"player":"Anton","count":2}]', goalslistb: [{ player: 'Eigentore_AEK', count: 4 }, 'Bruno'] }];
  const z = abendZeilen({ spiele, stand, bilanz: { toreA: 2, toreB: 5 } }, bier('2027-01-05', 20), { alexander: 100, philip: 100 });
  expect(z.map(([n]) => n)).toEqual(['Tore', 'Bester Torschütze', 'Biere', 'Schnäpse und Shots', 'Höchstwert']);
  expect(z[1][1].wert).toBe('Anton (2)');
  expect(z[3][1].paar).toEqual(['3', '0']);
  expect(z[4][1].paar).toEqual(['0,00 ‰', '0,28 ‰']);
  expect(besterSchuetze([])).toBe(null);
});

it('Hattrick ab drei Toren, Eigentore sind keiner und auch kein Rekord', () => {
  const m = { goalsa: 3, goalsb: 4, goalslista: [{ player: 'Anton', count: 3 }], goalslistb: [{ player: 'Eigentore_AEK', count: 4 }] };
  expect(hattricks(m).map((h) => [h.name, h.titel])).toEqual([['Anton', 'Hattrick']]);
  const alt = { date: '2027-01-01', goalsa: 9, goalsb: 0, goalslista: [{ player: 'Bruno', count: 3 }], goalslistb: [] };
  expect(rekordeDesSpiels(m, [alt]).filter((r) => r.id.startsWith('einzel'))).toEqual([]);
});
