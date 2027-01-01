import { expect, it } from 'vitest';
import { istGross } from '../src/utils/ansicht';
import { ueberholte } from '../src/utils/meldungsplatz';
import { richtung, schwelle, weg } from '../src/utils/wischen';

const t = (id, createdAt, rest = {}) => ({ id, createdAt, visible: true, type: 'success', duration: 3500, ...rest });

it('eine neue Info ersetzt die alte, egal in welcher Reihenfolge sie kommen', () => {
  expect(ueberholte([t('a', 1), t('b', 2)])).toEqual(['a']);
  expect(ueberholte([t('b', 2), t('a', 1)])).toEqual(['a']);
  expect(ueberholte([t('a', 1)])).toEqual([]);
});
it('Rückgängig bleibt neben einer neueren Info, verdrängt aber eine ältere', () => {
  expect(ueberholte([t('eingetragen', 1), t('b', 2)])).toEqual([]);
  expect(ueberholte([t('a', 1), t('eingetragen', 2)])).toEqual(['a']);
  expect(ueberholte([t('geloescht', 1), t('eingetragen', 2)])).toEqual(['geloescht']);
});
it('Fehler weichen nur einem neueren Fehler, lange gar nicht', () => {
  const f = (id, am, duration = 4000) => t(id, am, { type: 'error', duration });
  expect(ueberholte([f('f', 1), t('b', 2)])).toEqual([]);
  expect(ueberholte([f('f', 1), f('g', 2)])).toEqual(['f']);
  expect(ueberholte([f('f', 1, 15000), f('g', 2)])).toEqual([]);
});
it('schließt Geschlossenes und Ladeanzeigen nicht noch einmal', () => {
  expect(ueberholte([t('a', 1, { visible: false }), t('l', 1, { type: 'loading' }), t('b', 2)])).toEqual([]);
});

it('groß ab 20 Uhr bis 6 Uhr morgens', () => {
  expect([19, 20, 23, 0, 5, 6].map((h) => istGross('abends', h))).toEqual([false, true, true, true, true, false]);
  expect(istGross('gross', 12)).toBe(true);
  expect(istGross('normal', 23)).toBe(false);
});

it('schräges Ziehen scrollt, statt zu wischen', () => {
  expect(richtung(5, 5)).toBe(null);
  expect(richtung(-40, 10)).toBe('x');
  expect(richtung(30, 25)).toBe('y');
});
it('die Zeile folgt nur, wo etwas liegt, und wird hinter der Schwelle zäh', () => {
  const s = schwelle(300);
  expect(s).toBe(90);
  expect(weg(50, 300, { links: {} })).toBe(0);
  expect(weg(-50, 300, { links: {} })).toBe(-50);
  expect(weg(-190, 300, { links: {} })).toBe(-125);
  expect(weg(50, 300, { rechts: {} })).toBe(50);
});
