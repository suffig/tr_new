// Protokoll auf dem Geraet gegen eine nachgebaute Datenbank.
import { beforeEach, expect, it, vi } from 'vitest';

const db = vi.hoisted(() => ({ zeilen: {}, nr: 0, netz: true }));
vi.mock('../src/utils/supabase', () => {
  const frage = (tabelle) => {
    const f = { filter: [], tun: 'select' };
    const lauf = () => {
      if (!db.netz) return { data: null, error: new Error('Failed to fetch') };
      const alle = (db.zeilen[tabelle] ||= []);
      if (f.tun === 'insert') { const z = { id: ++db.nr, ...f.daten }; alle.push(z); return { data: z, error: null }; }
      const treffer = alle.filter((z) => f.filter.every((p) => p(z)));
      if (f.tun === 'update') treffer.forEach((z) => Object.assign(z, f.daten));
      if (f.tun === 'delete') db.zeilen[tabelle] = alle.filter((z) => !treffer.includes(z));
      return { data: treffer.map((z) => ({ ...z })), error: null };
    };
    const q = {
      select: () => q, order: () => q, range: () => q, limit: () => q, single: () => q,
      insert: (d) => { f.tun = 'insert'; f.daten = d; return q; },
      update: (d) => { f.tun = 'update'; f.daten = d; return q; },
      delete: () => { f.tun = 'delete'; return q; },
      eq: (s, w) => { f.filter.push((z) => z[s] === w); return q; },
      in: (s, w) => { f.filter.push((z) => w.includes(z[s])); return q; },
      then: (ok, nein) => Promise.resolve().then(lauf).then(ok, nein),
    };
    return q;
  };
  return { usingFallback: false, supabase: { from: frage, auth: { getSession: async () => ({ data: { session: {} } }) } }, supabaseDb: {} };
});
vi.mock('../src/utils/fifaVersionManager', () => ({ getCurrentFifaVersion: () => 'FC27' }));
vi.mock('../src/utils/push', () => ({ sendePush() {} }));
vi.mock('../src/utils/teamCollection', () => ({ loadPulls: () => [] }));
const speicher = new Map();
vi.stubGlobal('localStorage', { getItem: (k) => speicher.get(k) ?? null, setItem: (k, v) => speicher.set(k, v), removeItem: (k) => speicher.delete(k) });
vi.stubGlobal('window', { dispatchEvent() {} });

const A = await import('../src/utils/abende');
const { merkeGlas } = await import('../src/utils/glas');
const oben = () => db.zeilen.abend_ereignisse || [];

beforeEach(() => { speicher.clear(); Object.assign(db, { zeilen: {}, netz: true }); });

it('schreibt das gewählte Glas an den Eintrag', async () => {
  merkeGlas({ bier: { ml: 330, prozent: 4.9 }, schnaps: { ml: 40, prozent: 38 } });
  await A.erfasse({ person: 'philip', art: 'bier' });
  await A.erfasse({ person: 'philip', art: 'shot20' });
  await A.erfasse({ person: 'philip', art: 'stern', menge: 2 });
  expect(oben().map((z) => z.info)).toEqual([{ ml: 330, prozent: 4.9 }, { ml: 40, prozent: 20 }, null]);
});

it('Rückgängig trifft auch, wenn der Abgleich die id inzwischen getauscht hat', async () => {
  const { ereignis, fertig } = A.erfasseSofort({ person: 'philip', art: 'schnaps' });
  await fertig;
  await A.synchronisiere();
  expect(A.ladeLokal()[0].id).not.toBe(ereignis.id);
  await A.entferne(ereignis);
  expect(A.ladeLokal()).toEqual([]);
  expect(oben()).toEqual([]);
});

it('Rückgängig während des Hochladens lässt oben nichts zurück', async () => {
  const { ereignis, fertig } = A.erfasseSofort({ person: 'philip', art: 'schnaps' });
  await A.entferne(ereignis);
  await fertig;
  expect(oben()).toEqual([]);
});

it('geänderte Uhrzeit kommt in der Datenbank an, auch ohne Netz und während des Hochladens', async () => {
  const neu = new Date(Date.now() - 3600_000).toISOString();
  const eins = A.erfasseSofort({ person: 'philip', art: 'bier' });
  const waehrend = A.aendereZeit(eins.ereignis, neu);
  await Promise.all([eins.fertig, waehrend]);
  expect(oben()[0].created_at).toBe(neu);

  db.netz = false;
  const spaeter = new Date(Date.now() - 1800_000).toISOString();
  expect((await A.aendereZeit(eins.ereignis, spaeter)).ok).toBe(false);
  expect(A.ladeLokal()[0].ts).toBe(spaeter);
  db.netz = true;
  await A.synchronisiere();
  expect(oben()[0].created_at).toBe(spaeter);
  expect(A.ladeLokal()).toHaveLength(1);
  expect(A.ladeLokal()[0].ts).toBe(spaeter);
});

it('Uhrzeit vor sechs gehört zum nächsten Morgen', () => {
  expect(A.uhrzeitAmAbend('2026-12-31', '23:40')).toEqual(new Date(2026, 11, 31, 23, 40));
  expect(A.uhrzeitAmAbend('2026-12-31', '01:10')).toEqual(new Date(2027, 0, 1, 1, 10));
});
