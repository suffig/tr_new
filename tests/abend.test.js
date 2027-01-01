import { describe, expect, it } from 'vitest';
import { heuteLokal } from '../src/utils/datum';
import { fuehreZusammen } from '../src/utils/abendAbgleich';

it('heuteLokal rechnet in Ortszeit, nicht in UTC', () => {
  expect(heuteLokal(new Date(2027, 0, 1, 0, 30))).toBe('2027-01-01');
});

describe('Abgleich Gerät und Datenbank', () => {
  const ts = '2026-12-31T21:00:00.000Z';
  const basis = { person: 'philip', art: 'schnaps', menge: 1, datum: '2026-12-31', ts, fifa_version: 'FC27' };
  const start = new Date(ts).getTime() + 60_000;
  const rufe = (lokal, db) => fuehreZusammen({ lokal, db, saison: 'FC27', start });

  it('reicht nach, was nur auf dem Gerät steht', () => {
    const r = rufe([{ ...basis, id: 'tmp_1' }], []);
    expect(r.hochladen).toHaveLength(1);
    expect(r.liste).toHaveLength(1);
  });
  it('legt nicht doppelt an, was oben schon steht', () => {
    const r = rufe([{ ...basis, id: 'tmp_1' }], [{ ...basis, id: 'db_1', dbId: 1 }]);
    expect(r.hochladen).toEqual([]);
    expect(r.liste).toHaveLength(1);
  });
  it('belebt nicht wieder, was woanders gelöscht wurde', () => {
    expect(rufe([{ ...basis, id: 'db_1', dbId: 1 }], []).liste).toEqual([]);
  });
});
