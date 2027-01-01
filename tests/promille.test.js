import { describe, expect, it } from 'vitest';
import { hoechstwert, nuechternUm, promille, trinkbeginn, zeitpunkte } from '../src/utils/promille';

const um = (h, m = 0) => new Date(2027, 0, 1, h, m).getTime();
const e = (person, art, h, m) => ({ person, art, menge: 1, ts: new Date(um(h, m)).toISOString() });
const BIER = (500 * 0.05 * 0.789) / (0.7 * 100);

describe('Promille', () => {
  it('zählt ein Getränk erst ab seiner Uhrzeit und baut danach ab', () => {
    const l = [e('philip', 'bier', 18)];
    expect(promille(l, 'philip', 100, um(17, 59))).toBe(0);
    expect(promille(l, 'philip', 100, um(18))).toBeCloseTo(BIER, 6);
    expect(promille(l, 'philip', 100, um(19))).toBeCloseTo(BIER - 0.15, 6);
  });
  it('spart in Pausen keinen Abbau an', () => {
    const l = [e('philip', 'bier', 12), e('philip', 'bier', 20)];
    expect(promille(l, 'philip', 100, um(20))).toBeCloseTo(BIER, 6);
  });
  it('hält Personen auseinander, lässt Sterne weg, Reihenfolge egal', () => {
    const l = [e('alexander', 'bier', 20), e('philip', 'sterne', 9), e('alexander', 'shot40', 19)];
    expect(promille(l, 'philip', 100, um(21))).toBe(0);
    expect(promille(l, 'alexander', 100, um(21))).toBeGreaterThan(0);
    expect(trinkbeginn(l)).toBe(um(19));
  });
  it('zählt Schnaps mit und rechnet mit dem Glas am Eintrag', () => {
    const gross = { ...e('philip', 'schnaps', 20), info: { ml: 40, prozent: 38 } };
    expect(promille([e('philip', 'schnaps', 20)], 'philip', 100, um(20))).toBeCloseTo((20 * 0.4 * 0.789) / 70, 6);
    expect(promille([gross], 'philip', 100, um(20))).toBeCloseTo((40 * 0.38 * 0.789) / 70, 6);
    expect(promille([{ ...e('philip', 'bier', 20), info: { ml: 330, prozent: 0 } }], 'philip', 100, um(20))).toBe(0);
  });
  it('findet den Höchstwert, auch wenn er lange vorbei ist', () => {
    const l = [e('philip', 'bier', 18), e('philip', 'bier', 18), e('philip', 'bier', 23)];
    expect(hoechstwert(l, 'philip', 100)).toBeCloseTo(2 * BIER, 6);
    expect(hoechstwert(l, 'alexander', 100)).toBe(0);
  });
  it('kommt mit leerem Abend und fehlendem Gewicht zurecht', () => {
    expect(trinkbeginn([])).toBe(null);
    expect(zeitpunkte([], um(20))).toEqual([]);
    expect(promille([e('philip', 'bier', 18)], 'philip', 0, um(19))).toBe(0);
  });
  it('trifft nüchtern genau bei null', () => {
    const l = [e('philip', 'bier', 18)];
    const t = nuechternUm(promille(l, 'philip', 100, um(18)), um(18)).getTime();
    expect(promille(l, 'philip', 100, t)).toBeCloseTo(0, 6);
  });
  it('Kurve reicht vom ersten Getränk bis jetzt, auch nach mehr als zwölf Stunden', () => {
    const z = zeitpunkte([e('philip', 'bier', 6)], um(22));
    expect(z[0]).toBe(um(6));
    expect(z.at(-1)).toBe(um(22));
  });
});
