import { expect, it } from 'vitest';
import { ausAltemZaehler, bilanz, laufende, runden, sitzungen, vorn, vorsprung } from '../src/utils/blackjack';

let uhr = 0;
const ts = () => new Date(Date.UTC(2027, 0, 1, 20, uhr++)).toISOString();
const spiel = (person, menge) => ({ art: 'bj', person, menge, ts: ts() });
const strich = () => ({ art: 'bj', person: 'philip', menge: 0, info: { abrechnung: true }, ts: ts() });

it('zählt nur, was nach der letzten Abrechnung kam, egal in welcher Reihenfolge es ankommt', () => {
  const l = [spiel('philip', 5), strich(), spiel('alexander', 7.5), spiel('philip', 10), { art: 'bier', person: 'philip', menge: 1, ts: ts() }];
  const d = laufende([...l].reverse());
  expect(d).toMatchObject({ anzahl: 2, alexander: 7.5, philip: 10 });
  expect(vorn(d)).toBe('philip');
  expect(vorsprung(d)).toBe(-2.5);
});
it('nach dem Abrechnen steht alles auf null, der Verlauf bleibt', () => {
  const l = [spiel('philip', 5), strich(), strich()];
  expect(laufende(l)).toMatchObject({ anzahl: 0, alexander: 0, philip: 0 });
  expect(sitzungen(l)).toHaveLength(1);
});
it('teilt in Runden zu je zehn Spielen', () => {
  const r = runden(Array.from({ length: 12 }, () => spiel('philip', 5)));
  expect(r.map((x) => [x.nr, x.anzahl, x.philip])).toEqual([[1, 10, 50], [2, 2, 10]]);
});
it('zieht Bilanz über alle Sitzungen', () => {
  const l = [spiel('philip', 5), strich(), spiel('alexander', 20), strich(), { ...spiel('alexander', 0), info: { unentschieden: true } }];
  expect(bilanz(sitzungen(l))).toEqual({ alexander: 1, philip: 1, remis: 1, spiele: 3, saldo: 15 });
  expect(vorn({ alexander: 0, philip: 0 })).toBe(null);
});
it('übernimmt den alten Zähler hinter die letzte Abrechnung', () => {
  const alt = {
    rounds: [{ games: [{ player: 'philip', amount: 5, timestamp: '2026-12-01T20:00:00Z' }] }],
    currentRound: { games: [{ player: null, amount: 0, timestamp: '2026-12-01T20:05:00Z' }] },
  };
  const l = [spiel('alexander', 5), strich()];
  const neu = ausAltemZaehler(alt, l);
  expect(neu.map((e) => e.info)).toEqual([null, { unentschieden: true }]);
  expect(laufende([...l, ...neu])).toMatchObject({ anzahl: 2, philip: 5, alexander: 0 });
  expect(ausAltemZaehler(alt, [])[0].ts).toBe('2026-12-01T20:00:00.000Z');
  expect(ausAltemZaehler({}, l)).toEqual([]);
});
