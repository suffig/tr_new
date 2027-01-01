import { beforeEach, describe, expect, it, vi } from 'vitest';

const db = vi.hoisted(() => ({ zeilen: [], kaputt: false }));
vi.mock('../src/utils/supabase', () => {
  const ruf = (fn) => async (...a) => (db.kaputt ? { data: null, error: { message: 'weg' } } : { data: fn(...a), error: null });
  return {
    supabaseDb: {
      select: ruf((_, __, o) => db.zeilen.filter((z) => !o.eq || z.name === o.eq.name)),
      insert: ruf((_, z) => { db.zeilen.push({ id: db.zeilen.length + 1, ...z }); }),
      update: ruf((_, z, id) => { Object.assign(db.zeilen.find((x) => x.id === id), z); }),
      delete: ruf((_, id) => { db.zeilen = db.zeilen.filter((x) => x.id !== id); }),
    },
  };
});

const speicher = new Map();
globalThis.localStorage = {
  getItem: (k) => speicher.get(k) ?? null, setItem: (k, v) => speicher.set(k, String(v)), removeItem: (k) => speicher.delete(k),
};
globalThis.window = { dispatchEvent: () => {} };

const { addTeam, getCatalog, holeKatalog, removeTeam, setRating } = await import('../src/utils/fc26Catalog');
const team = (n) => getCatalog().find((t) => t.name === n);
const anderesHandy = () => speicher.clear();

beforeEach(() => { speicher.clear(); db.zeilen = []; db.kaputt = false; });

describe('Team-Katalog', () => {
  it('bringt neue Teams und Sterne aufs andere Handy', async () => {
    const e = await addTeam({ name: 'FC Testdorf', rating: 2.5 });
    expect(e).toMatchObject({ ok: true, angelegt: true });
    await setRating('Real Madrid', 4);
    anderesHandy();
    await holeKatalog();
    expect(team('FC Testdorf').rating).toBe(2.5);
    expect(team('Real Madrid').rating).toBe(4);
  });

  it('nimmt die neuere Korrektur des anderen an', async () => {
    await setRating('Real Madrid', 4);
    db.zeilen[0].rating = 3;
    await holeKatalog();
    expect(team('Real Madrid').rating).toBe(3);
  });

  it('reicht nach, was ohne Verbindung geaendert wurde', async () => {
    db.kaputt = true;
    expect((await addTeam({ name: 'FC Funkloch', rating: 1 })).ok).toBe(false);
    await holeKatalog();
    expect(team('FC Funkloch').rating).toBe(1);
    db.kaputt = false;
    await holeKatalog();
    expect(db.zeilen.map((z) => z.name)).toEqual(['FC Funkloch']);
    expect(team('FC Funkloch').rating).toBe(1);
  });

  it('legt kein zweites Team an, wenn nur die Schreibweise abweicht', async () => {
    const vorher = getCatalog().length;
    const e = await addTeam({ name: 'real madrid', rating: 1 });
    expect(e).toMatchObject({ angelegt: false, name: 'Real Madrid' });
    expect(getCatalog()).toHaveLength(vorher);
    expect(team('Real Madrid').rating).toBe(1);
  });

  it('laesst Entferntes weg', async () => {
    await addTeam({ name: 'FC Weg', rating: 1 });
    await removeTeam('FC Weg');
    await holeKatalog();
    expect(team('FC Weg')).toBeUndefined();
  });
});
