import { expect, it } from 'vitest';
import { StatsCalculator } from '../src/utils/statsCalculator';

it('die Form hängt nicht an der Reihenfolge der Datenbank', () => {
  const m = (id, tag, a, b) => ({ id, date: `2026-12-${tag}`, goalsa: a, goalsb: b });
  const l = [m(1, '01', 1, 0), m(2, '02', 1, 0), m(3, '03', 0, 1), m(4, '04', 0, 1)];
  const form = (x) => JSON.stringify(new StatsCalculator(x, [], [], []).calculateRecentForm(2));
  expect(form([l[3], l[0], l[2], l[1]])).toBe(form(l));
  expect(form(l)).not.toBe(form(l.slice(0, 2)));
});
