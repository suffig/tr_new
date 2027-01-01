/* global process */
// Die woechentliche Sicherung (db/38), gegen echtes Postgres.
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { readFileSync } from 'node:fs';
import pg from 'pg';
import { GRUPPEN, TABELLEN } from '../src/utils/sicherung';

// Der echte Client braucht einen Browser.
vi.mock('../src/utils/supabase', () => ({ supabase: {}, supabaseDb: {}, tabelleFehlt: () => false }));

const ORT = process.env.PG_TEST;
const PORT = Number(process.env.PGPORT || 5432);

// Wer eine Tabelle dazulegt und eine der Listen vergisst, merkt es sonst erst,
// wenn beim Zurueckholen etwas fehlt.
describe('Liste der Tabellen', () => {
  const ausSql = (datei) => [...readFileSync(new URL(`../db/${datei}`, import.meta.url), 'utf8')
    .match(/constant text\[\] := array\[([^\]]+)\]/)[1].matchAll(/'(\w+)'/g)].map((m) => m[1]).sort();
  const soll = [...TABELLEN].sort();
  it('ist in App, Einspielen und Automatik dieselbe', () => {
    expect(GRUPPEN.flatMap((g) => g.tabellen).sort()).toEqual(soll);
    expect(ausSql('37_sicherung_einspielen.sql')).toEqual(soll);
    expect(ausSql('38_automatische_sicherung.sql')).toEqual(soll);
  });
});

describe.skipIf(!ORT)('Automatische Sicherung', () => {
  let k;
  const als = async (mail, sql, werte) => {
    await k.query('begin');
    try {
      await k.query("select set_config('request.jwt.claims', $1, true)", [JSON.stringify({ email: mail })]);
      await k.query('set local role authenticated');
      const r = await k.query(sql, werte);
      await k.query('commit');
      return r.rows;
    } catch (e) { await k.query('rollback'); throw e; }
  };
  const ADMIN = 'philip-melchert@live.de';
  beforeEach(async () => {
    const name = `a${Date.now()}${Math.floor(Math.random() * 1e6)}`;
    const v = new pg.Client({ host: ORT, port: PORT, user: 'postgres', database: 'postgres' });
    await v.connect();
    await v.query(`create database ${name} template vorlage`);
    await v.end();
    k = new pg.Client({ host: ORT, port: PORT, user: 'postgres', database: name });
    await k.connect();
  });
  afterEach(() => k.end());

  it('legt beim Einrichten die erste an und behaelt acht', async () => {
    expect((await k.query('select count(*)::int n from sicherungen')).rows[0].n).toBe(1);
    for (let i = 0; i < 9; i += 1) await k.query('select sichere_daten()');
    const { rows } = await k.query('select id::int from sicherungen order by id');
    expect(rows.map((r) => r.id)).toEqual([3, 4, 5, 6, 7, 8, 9, 10]);
  });

  it('laesst sich genau so wieder einspielen', async () => {
    await k.query("insert into matches(date, teama, teamb, goalsa, goalsb, fifa_version) values ('2026-12-01','AEK','Real',1,2,'FC27')");
    await k.query('select sichere_daten()');
    await k.query('delete from matches; update finances set balance = 7');
    const [{ daten, zeilen }] = await als(ADMIN, 'select daten, zeilen from sicherungen order by id desc limit 1');
    expect(zeilen).toBe(Object.values(daten).reduce((n, z) => n + z.length, 0));
    const ein = 'select spiele_sicherung_ein($1, $2, $3) r';
    const [{ r }] = await als(ADMIN, ein, [JSON.stringify(daten), true, null]);
    expect(r.matches).toMatchObject({ neu: 1, weg: 0 });
    await als(ADMIN, ein, [JSON.stringify(daten), false, JSON.stringify(r)]);
    expect((await k.query('select goalsb from matches')).rows).toEqual([{ goalsb: 2 }]);
    expect((await k.query("select balance from finances where team = 'AEK'")).rows[0].balance).toBe(200000);
  });

  it('zeigt sie nur dem Admin, und niemand schreibt oder loest sie aus', async () => {
    expect(await als(ADMIN, 'select id from sicherungen')).toHaveLength(1);
    expect(await als('wer@anders.de', 'select id from sicherungen')).toHaveLength(0);
    await expect(als(ADMIN, 'delete from sicherungen')).rejects.toThrow(/permission denied/);
    await expect(als(ADMIN, 'select sichere_daten()')).rejects.toThrow(/permission denied/);
  });
});
