import { beforeEach, describe, expect, it, vi } from 'vitest';

// Eine Datenbank im Speicher, die sich auf Zuruf weigert.
const { db, lage } = vi.hoisted(() => ({ db: {}, lage: { scheitert: () => false } }));
vi.mock('../src/utils/supabase', () => {
  let id = 1000;
  const ok = (data) => ({ data: structuredClone(data), error: null });
  const nein = { data: null, error: new Error('Netz weg') };
  const supabaseDb = {
    async select(t, _q, { eq = {} } = {}) {
      if (lage.scheitert('select', t)) return nein;
      return ok((db[t] || []).filter((z) => Object.entries(eq).every(([k, v]) => z[k] === v)));
    },
    async insert(t, z) {
      if (lage.scheitert('insert', t)) return nein;
      const neu = { id: ++id, ...structuredClone(z) };
      (db[t] ||= []).push(neu);
      return ok(neu);
    },
    async update(t, w, zid) {
      if (lage.scheitert('update', t)) return nein;
      return ok(Object.assign(db[t].find((z) => z.id === zid), w));
    },
    async delete(t, zid) {
      if (lage.scheitert('delete', t)) return nein;
      db[t] = db[t].filter((z) => z.id !== zid);
      return ok([{ id: zid }]);
    },
  };
  return { supabaseDb, usingFallback: false, supabase: {}, oderWirf: async (v) => { const r = await v; if (r.error) throw r.error; return r.data; } };
});
vi.mock('../src/utils/alcoholCalculatorPersistence', () => ({ addShotsFromNewMatch: () => {} }));
vi.mock('../src/utils/fifaVersionManager', () => ({ getCurrentFifaVersion: () => 'FC27' }));

const { MatchBusinessLogic } = await import('../src/utils/matchBusinessLogic');
const { deleteMatch } = await import('../src/services/matchService');
const { buche, loescheBuchung } = await import('../src/services/buchung');

const konto = (team, v = 'FC27') => db.finances.find((f) => f.team === team && f.fifa_version === v);
const spiel = (mehr = {}) => ({
  date: '2026-12-31', goalsa: 1, goalsb: 3,
  goalslista: [{ player: 'Anton', count: 1 }], goalslistb: [{ player: 'Bruno', count: 2 }], ownGoalsA: 1,
  manofthematch: 'Bruno', ...mehr,
});

beforeEach(() => {
  lage.scheitert = () => false;
  for (const k of Object.keys(db)) delete db[k];
  Object.assign(db, {
    finances: [
      { id: 1, team: 'AEK', balance: 200_000, debt: 0, fifa_version: 'FC27' },
      { id: 2, team: 'Real', balance: 1_000_000, debt: 4, fifa_version: 'FC27' },
      { id: 3, team: 'AEK', balance: 9_000_000, debt: 0, fifa_version: 'FC26' },
      { id: 4, team: 'Real', balance: 9_000_000, debt: 0, fifa_version: 'FC26' },
    ],
    players: [
      { id: 1, name: 'Anton', team: 'AEK', goals: 5, fifa_version: 'FC27' },
      { id: 2, name: 'Bruno', team: 'Real', goals: 5, fifa_version: 'FC27' },
      { id: 3, name: 'Anton', team: 'AEK', goals: 50, fifa_version: 'FC26' },
      { id: 4, name: 'Bruno', team: 'Real', goals: 50, fifa_version: 'FC26' },
    ],
    bans: [{ id: 1, totalgames: 3, matchesserved: 0, fifa_version: 'FC27' }],
    matches: [], transactions: [], spieler_des_spiels: [],
  });
});

describe('Spiel eintragen', () => {
  it('bucht Geld, Tore, SdS und Sperre — und speichert das Eigentor', async () => {
    const r = await MatchBusinessLogic.submitMatch(spiel());
    expect(r.warnungen).toEqual([]);
    expect(db.matches[0].goalslistb).toContainEqual({ player: 'Eigentore_AEK', count: 1 });
    expect(konto('AEK').balance).toBe(0);
    expect(konto('Real').balance).toBe(1_000_000 + 950_000 + 100_000);
    expect(db.players.map((p) => p.goals)).toEqual([6, 7, 50, 50]);
    expect(db.bans[0].matchesserved).toBe(1);
  });

  it('bricht ab, bevor etwas geschrieben ist, wenn das Konto nicht lesbar ist', async () => {
    const vorher = structuredClone(db);
    lage.scheitert = (art, t) => art === 'select' && t === 'finances';
    await expect(MatchBusinessLogic.submitMatch(spiel())).rejects.toThrow('Netz weg');
    expect(db).toEqual(vorher);
  });

  it('meldet eine fehlgeschlagene Buchung, ohne das Spiel für verloren zu erklären', async () => {
    lage.scheitert = (art, t) => art === 'update' && t === 'finances';
    const r = await MatchBusinessLogic.submitMatch(spiel());
    expect(r.success).toBe(true);
    expect(r.warnungen).toHaveLength(2); // je Konto eine
  });
});

describe('Löschen und Bearbeiten', () => {
  it('Löschen stellt Konten, Tore und SdS wieder her', async () => {
    const vorher = structuredClone({ f: db.finances, p: db.players });
    const { matchId } = await MatchBusinessLogic.submitMatch(spiel());
    await deleteMatch(matchId);
    expect({ f: db.finances, p: db.players }).toEqual(vorher);
    expect(db.transactions).toEqual([]);
    expect(db.spieler_des_spiels[0].count).toBe(0);
  });

  it('Bearbeiten ohne Änderung ändert nichts — auch keine Sperre', async () => {
    const { matchId } = await MatchBusinessLogic.submitMatch(spiel());
    const vorher = structuredClone({ f: db.finances, p: db.players, b: db.bans });
    await MatchBusinessLogic.submitMatch(spiel({ editId: matchId }));
    expect({ f: db.finances, p: db.players, b: db.bans }).toEqual(vorher);
    expect(db.matches).toHaveLength(1);
  });

  it('ein altes Spiel bleibt in seiner Saison, mit Konten und Toren', async () => {
    db.matches.push({ id: 7, date: '2026-01-01', goalsa: 0, goalsb: 1, goalslista: [], goalslistb: [{ player: 'Bruno', count: 1 }], fifa_version: 'FC26' });
    const fc27 = structuredClone([konto('AEK'), konto('Real')]);
    await MatchBusinessLogic.submitMatch(spiel({ editId: 7 }));
    expect(db.matches[0].fifa_version).toBe('FC26');
    expect([konto('AEK'), konto('Real')]).toEqual(fc27);
    expect(db.players.map((p) => p.goals)).toEqual([5, 5, 51, 51]);
  });

  it('bricht das Neueintragen ab, klappt der zweite Versuch', async () => {
    const { matchId } = await MatchBusinessLogic.submitMatch(spiel());
    lage.scheitert = (art, t) => art === 'insert' && t === 'matches';
    await expect(MatchBusinessLogic.submitMatch(spiel({ editId: matchId, editVersion: 'FC27' }))).rejects.toThrow();
    lage.scheitert = () => false;
    await MatchBusinessLogic.submitMatch(spiel({ editId: matchId, editVersion: 'FC27' }));
    expect(db.matches).toHaveLength(1);
  });
});

it('Buchung eintragen und löschen lässt das Konto, wie es war — auch gekappt', async () => {
  const { buchung, gekappt } = await buche({ team: 'AEK', type: 'Spielerkauf', amount: -900_000, info: 'Kauf', date: '2026-12-31' });
  expect(gekappt).toBe(700_000);
  expect(konto('AEK').balance).toBe(0);
  await loescheBuchung(buchung);
  expect(konto('AEK').balance).toBe(200_000);
});
