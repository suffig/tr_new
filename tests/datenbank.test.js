/* global process */
// Dieselbe Buchungslogik gegen ein echtes Postgres mit db/35.
//
// Laeuft nur mit PG_TEST=<Rechner oder Socket-Verzeichnis>, sonst
// uebersprungen. Die Datenbank `vorlage` legt tests/datenbank/aufsetzen.sh an.
// Jeder Test bekommt eine frische Kopie davon.
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import pg from 'pg';

const ORT = process.env.PG_TEST;
const PORT = Number(process.env.PGPORT || 5432);

pg.types.setTypeParser(20, Number);
pg.types.setTypeParser(1700, Number);
pg.types.setTypeParser(1082, String);
const ADMIN = 'philip-melchert@live.de';
const c = vi.hoisted(() => ({ k: null, mail: '', antwortWeg: false, davor: null }));

vi.mock('../src/utils/supabase', () => {
  // Wie PostgREST: eine Transaktion je Anfrage, mit der Rolle des Nutzers.
  const alsNutzer = async (sql, p) => {
    await c.k.query('begin');
    try {
      await c.k.query("select set_config('request.jwt.claims', $1, true)", [JSON.stringify({ email: c.mail })]);
      await c.k.query('set local role authenticated');
      const r = await c.k.query(sql, p);
      await c.k.query('commit');
      return { data: r.rows, error: null };
    } catch (e) {
      await c.k.query('rollback');
      return { data: null, error: e };
    }
  };
  return {
    usingFallback: false,
    supabase: {},
    oderWirf: async (v) => { const r = await v; if (r.error) throw r.error; return r.data; },
    supabaseDb: {
      select(t, _q, { eq = {} } = {}) {
        const e = Object.entries(eq);
        const wo = e.length ? ` where ${e.map(([f], i) => `${f} = $${i + 1}`).join(' and ')}` : '';
        return alsNutzer(`select * from ${t}${wo} order by id`, e.map((x) => x[1]));
      },
      async stapel(schritte, vorgang) {
        if (c.davor) { const f = c.davor; c.davor = null; await f(); }
        const r = await alsNutzer('select buche_stapel($1, $2) r', [JSON.stringify(schritte), vorgang]);
        if (c.antwortWeg) { c.antwortWeg = false; return { data: null, error: new Error('Failed to fetch') }; }
        return r.error ? r : { data: r.data[0].r, error: null };
      },
    },
  };
});
vi.mock('../src/utils/fifaVersionManager', () => ({ getCurrentFifaVersion: () => 'FC27' }));
vi.mock('../src/constants/teams', () => ({ getTeamDisplay: (t) => t }));
vi.stubGlobal('window', { dispatchEvent() {} });

const { MatchBusinessLogic } = await import('../src/utils/matchBusinessLogic');
const { deleteMatch } = await import('../src/services/matchService');
const { buche, bucheSchuld, loescheBuchung } = await import('../src/services/buchung');
const { loescheSpieler, stelleWiederHer } = await import('../src/utils/papierkorb');

const TABELLEN = ['finances', 'players', 'bans', 'matches', 'transactions', 'spieler_des_spiels'];
const alles = async () => {
  const r = {};
  for (const t of TABELLEN) r[t] = (await c.k.query(`select * from ${t} order by id`)).rows;
  return r;
};
const spiel = (mehr = {}) => ({
  date: '2026-12-31', goalsa: 1, goalsb: 3,
  goalslista: [{ player: 'Anton', count: 1 }], goalslistb: [{ player: 'Bruno', count: 2 }], ownGoalsA: 1,
  manofthematch: 'Bruno', ...mehr,
});

describe.skipIf(!ORT)('gegen echtes Postgres', () => {
  beforeEach(async () => {
    Object.assign(c, { mail: ADMIN, antwortWeg: false, davor: null });
    const name = `t${Date.now()}${Math.floor(Math.random() * 1e6)}`;
    const verwalter = new pg.Client({ host: ORT, port: PORT, user: 'postgres', database: 'postgres' });
    await verwalter.connect();
    await verwalter.query(`create database ${name} template vorlage`);
    await verwalter.end();
    c.k = new pg.Client({ host: ORT, port: PORT, user: 'postgres', database: name });
    await c.k.connect();
  });
  afterEach(() => c.k.end());

  it('trägt ein Spiel mit allem Drum und Dran ein', async () => {
    const { matchId, warnungen } = await MatchBusinessLogic.submitMatch(spiel());
    const a = await alles();
    expect(warnungen).toEqual([]);
    expect(a.matches[0].id).toBe(matchId);
    expect(a.finances.map((f) => f.balance)).toEqual([0, 2_050_000]);
    expect(a.players.map((p) => p.goals)).toEqual([6, 7]);
    expect(a.transactions.length).toBeGreaterThan(2);
    expect(a.transactions.every((t) => t.match_id === matchId)).toBe(true);
    expect(a.bans[0].matchesserved).toBe(1);
  });

  it('Löschen und Wiederherstellen ergibt exakt den alten Stand', async () => {
    const { matchId } = await MatchBusinessLogic.submitMatch(spiel());
    const vorher = await alles();
    const eintrag = await deleteMatch(matchId);
    expect((await alles()).matches).toEqual([]);
    await stelleWiederHer(eintrag);
    expect(await alles()).toEqual(vorher);
    await expect(stelleWiederHer(eintrag)).rejects.toThrow('nicht mehr im Papierkorb');
  });

  it('Rückgängig direkt nach dem Eintragen gibt auch abgesessene Sperren zurück', async () => {
    const vorher = await alles();
    const { matchId, sperren } = await MatchBusinessLogic.submitMatch(spiel());
    expect(sperren).toHaveLength(1);
    await deleteMatch(matchId, sperren);
    const danach = await alles();
    for (const t of ['finances', 'players', 'bans', 'matches', 'transactions']) expect(danach[t]).toEqual(vorher[t]);
  });

  it('merkt sich die Uhrzeit; Bearbeiten ändert sie nicht, auch wenn sie fehlt', async () => {
    const { matchId } = await MatchBusinessLogic.submitMatch(spiel());
    const zeile = async () => (await c.k.query('select id, eingetragen_am from matches')).rows[0];
    expect(Math.abs(Date.now() - new Date((await zeile()).eingetragen_am))).toBeLessThan(60_000);
    await c.k.query("update matches set eingetragen_am = '2026-12-31T21:00:00Z'");
    const zweite = await MatchBusinessLogic.submitMatch(spiel({ editId: matchId, goalsb: 4 }));
    expect(new Date((await zeile()).eingetragen_am).toISOString()).toBe('2026-12-31T21:00:00.000Z');
    await c.k.query('update matches set eingetragen_am = null');
    await MatchBusinessLogic.submitMatch(spiel({ editId: zweite.matchId }));
    expect((await zeile()).eingetragen_am).toBe(null);
  });

  it('ein ohne Netz eingetragenes Spiel behält seine Uhrzeit', async () => {
    await MatchBusinessLogic.submitMatch(spiel());
    const { matchId } = await MatchBusinessLogic.submitMatch(spiel({ am: '2026-12-31T20:15:00.000Z' }));
    const { rows } = await c.k.query('select eingetragen_am from matches where id = $1', [matchId]);
    expect(new Date(rows[0].eingetragen_am).toISOString()).toBe('2026-12-31T20:15:00.000Z');
  });

  it('Blackjack als Rechnung: erst verrechnen, dann schulden, und wieder zurück', async () => {
    await c.k.query("update finances set debt = 5 where team = 'AEK' and fifa_version = 'FC27'");
    const schulden = async () => Object.fromEntries((await c.k.query("select team, debt from finances where fifa_version = 'FC27'")).rows.map((r) => [r.team, r.debt]));
    const start = await schulden();
    const b = await bucheSchuld({ schuldner: 'Real', betrag: 8, info: 'Blackjack', date: '2026-12-31' });
    expect(await schulden()).toEqual({ AEK: 0, Real: start.Real + 3 });
    expect(b.map((x) => [x.team, x.amount])).toEqual([['Real', 3], ['AEK', -5]]);
    for (const x of b) await loescheBuchung(x);
    expect(await schulden()).toEqual(start);
  });

  it('Bearbeiten ohne Änderung lässt Konten, Tore und Sperren stehen', async () => {
    const { matchId } = await MatchBusinessLogic.submitMatch(spiel());
    const vorher = await alles();
    await MatchBusinessLogic.submitMatch(spiel({ editId: matchId }));
    const nachher = await alles();
    for (const t of ['finances', 'players', 'bans', 'spieler_des_spiels']) expect(nachher[t]).toEqual(vorher[t]);
    expect(nachher.matches).toHaveLength(1);
    expect(nachher.transactions).toHaveLength(vorher.transactions.length);
  });

  it('bucht nur einmal, wenn die Antwort verloren ging und erneut gesendet wird', async () => {
    const daten = spiel({ vorgang: '11111111-1111-4111-a111-111111111111' });
    c.antwortWeg = true;
    await expect(MatchBusinessLogic.submitMatch(daten)).rejects.toMatchObject({ netz: true });
    const vorher = await alles();
    expect(vorher.matches).toHaveLength(1);
    const { matchId } = await MatchBusinessLogic.submitMatch(daten);
    expect(matchId).toBe(vorher.matches[0].id);
    expect(await alles()).toEqual(vorher);
  });

  it('lässt bei einem Fehler mittendrin nichts zurück', async () => {
    await c.k.query('alter table bans add constraint probe check (matchesserved = 0)');
    const vorher = await alles();
    await expect(MatchBusinessLogic.submitMatch(spiel())).rejects.toThrow('probe');
    expect(await alles()).toEqual(vorher);
  });

  it('lässt nur den Admin schreiben', async () => {
    c.mail = 'jemand@example.com';
    const vorher = await alles();
    await expect(MatchBusinessLogic.submitMatch(spiel())).rejects.toThrow('row-level security');
    expect(await alles()).toEqual(vorher);
  });

  it('rechnet neu, wenn das andere Gerät dazwischen gebucht hat', async () => {
    c.davor = () => c.k.query("update finances set balance = balance + 1000000 where team = 'AEK'");
    await MatchBusinessLogic.submitMatch(spiel());
    const a = await alles();
    expect(a.finances[0].balance).toBe(1_200_000 - 650_000);
    expect(a.matches).toHaveLength(1);
  });

  it('löscht einen Spieler samt Sperre und holt beide zurück', async () => {
    const vorher = await alles();
    const eintrag = await loescheSpieler({ id: 1 });
    expect((await alles()).bans).toEqual([]);
    await stelleWiederHer(eintrag);
    expect(await alles()).toEqual(vorher);
  });

  it('löscht eine gekappte Buchung und holt sie zurück', async () => {
    const vorher = await alles();
    const { buchung } = await buche({ team: 'AEK', type: 'Spielerkauf', amount: -900_000, info: 'Kauf', date: '2026-12-31' });
    const gebucht = await alles();
    const eintrag = await loescheBuchung(buchung);
    expect(await alles()).toEqual(vorher);
    await stelleWiederHer(eintrag);
    expect(await alles()).toEqual(gebucht);
  });
});
