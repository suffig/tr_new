import { describe, expect, it } from 'vitest';
import { berechneSpiel, echtgeldBetrag, mitVermerk, nichtGedeckt, preisgeld, wirkungDerBuchungen } from '../src/utils/spielBuchung';

const spiel = (konten, tore, sdsTeam = null) => berechneSpiel({
  konten, sdsTeam, ...preisgeld(tore[0], tore[1], 0, 0, 0, 0),
});
const zurueck = (r, team) => {
  const w = wirkungDerBuchungen(r.buchungen)[team];
  return { balance: r.konten[team].balance - w.balance, debt: r.konten[team].debt - w.debt };
};

describe('Preisgeld', () => {
  it('Sieger 1 Mio minus Gegentore und Karten, Verlierer zahlt', () => {
    expect(preisgeld(3, 1, 1, 0, 0, 1)).toEqual({ winner: 'AEK', loser: 'Real', prizeaek: 930_000, prizereal: -700_000 });
    expect(preisgeld(0, 2, 0, 0, 0, 0)).toMatchObject({ winner: 'Real', prizereal: 1_000_000, prizeaek: -600_000 });
  });
  it('Unentschieden bewegt kein Geld', () => {
    expect(preisgeld(2, 2, 3, 1, 0, 0)).toMatchObject({ prizeaek: 0, prizereal: 0, winner: null });
  });
});

describe('Echtgeld', () => {
  it('5 € wenn das Konto reicht, sonst 1 € je ungedeckte 100.000 €', () => {
    expect(echtgeldBetrag(700_000, -600_000, false)).toBe(5);
    expect(echtgeldBetrag(200_000, -600_000, false)).toBe(9);
    expect(echtgeldBetrag(200_000, -600_000, true)).toBe(8);
  });
  it('verrechnet zuerst, was der Sieger noch schuldet', () => {
    const r = spiel({ AEK: { balance: 0, debt: 3 }, Real: { balance: 5_000_000, debt: 0 } }, [2, 0]);
    expect(r.konten.AEK.debt).toBe(0);
    expect(r.konten.Real.debt).toBe(2);
  });
});

describe('Rückabwicklung trifft den Stand vor dem Spiel', () => {
  const faelle = {
    'Konto reicht': { AEK: { balance: 5_000_000, debt: 0 }, Real: { balance: 2_000_000, debt: 7 } },
    'Konto wird gekappt': { AEK: { balance: 200_000, debt: 0 }, Real: { balance: 0, debt: 0 } },
    'Sieger hatte Schulden': { AEK: { balance: 130_000, debt: 2 }, Real: { balance: 0, debt: 40 } },
  };
  for (const [name, konten] of Object.entries(faelle)) {
    for (const sds of [null, 'AEK', 'Real']) {
      it(`${name}, SdS ${sds}`, () => {
        const r = spiel(konten, [1, 2], sds);
        expect(zurueck(r, 'AEK')).toEqual(konten.AEK);
        expect(zurueck(r, 'Real')).toEqual(konten.Real);
      });
    }
  }
  it('Altbestand ohne Vermerk: aus dem Echtgeld geschätzt, höchstens 50.000 € daneben', () => {
    const r = spiel({ AEK: { balance: 230_000 }, Real: { balance: 0 } }, [1, 2]);
    r.buchungen.forEach((b) => { b.info = b.type; });
    expect(Math.abs(zurueck(r, 'AEK').balance - 230_000)).toBeLessThanOrEqual(50_000);
  });
});

it('Vermerk lässt sich wieder lesen', () => {
  expect(nichtGedeckt({ info: mitVermerk('Preisgeld', 1_250_000) })).toBe(1_250_000);
  expect(mitVermerk('Kauf', 0)).toBe('Kauf');
  expect(nichtGedeckt({ info: 'Kauf' })).toBeNull();
});
