/* global process */
// Einspielen einer Sicherung gegen echtes Postgres, siehe datenbank.test.js.
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import pg from 'pg';

const ORT = process.env.PG_TEST;
const PORT = Number(process.env.PGPORT || 5432);
const ADMIN = 'philip-melchert@live.de';
let k;

const ruf = async (daten, { nurPruefen = true, erwartet = null, mail = ADMIN } = {}) => {
  await k.query('begin');
  try {
    await k.query("select set_config('request.jwt.claims', $1, true)", [JSON.stringify({ email: mail })]);
    await k.query('set local role authenticated');
    const r = await k.query('select spiele_sicherung_ein($1, $2, $3) r', [JSON.stringify(daten), nurPruefen, erwartet && JSON.stringify(erwartet)]);
    await k.query('commit');
    return r.rows[0].r;
  } catch (e) { await k.query('rollback'); throw e; }
};
const TABELLEN = ['players', 'matches', 'finances', 'transactions', 'bans', 'fifa_versions', 'team_pull_events', 'bierboersen', 'bier_katalog', 'bier_verkostungen', 'abende', 'abend_ereignisse'];
// Wie die App sichert: als JSON.
const sichere = async () => {
  const r = {};
  for (const t of TABELLEN) r[t] = (await k.query(`select coalesce(jsonb_agg(to_jsonb(z) order by id::text), '[]') j from ${t} z`)).rows[0].j;
  return r;
};

describe.skipIf(!ORT)('Sicherung einspielen', () => {
  beforeEach(async () => {
    const name = `e${Date.now()}${Math.floor(Math.random() * 1e6)}`;
    const v = new pg.Client({ host: ORT, port: PORT, user: 'postgres', database: 'postgres' });
    await v.connect();
    await v.query(`create database ${name} template vorlage`);
    await v.end();
    k = new pg.Client({ host: ORT, port: PORT, user: 'postgres', database: name });
    await k.connect();
    await k.query(`
      insert into fifa_versions(id, teams) values ('FC27', '{}') on conflict do nothing;
      insert into matches(date, teama, teamb, goalsa, goalsb, fifa_version) values ('2026-12-01','AEK','Real',1,2,'FC27');
      insert into transactions(date, type, team, amount, match_id, fifa_version) values ('2026-12-01','Preisgeld','AEK',-5,1,'FC27');
      insert into team_pull_events(person, team_name, rating, fifa_version) values ('Philip','Arsenal',5,'FC27')`.replace(", fifa_version) values ('Philip','Arsenal',5,'FC27')", ") values ('Philip','Arsenal',5)"));
  });
  afterEach(() => k.end());

  it('meldet ohne Aenderung nichts', async () => {
    const r = await ruf(await sichere());
    for (const t of Object.values(r)) expect(t).toMatchObject({ neu: 0, geaendert: 0, weg: 0 });
  });

  it('stellt genau den alten Stand her, und neue Eintraege gehen danach weiter', async () => {
    const alt = await sichere();
    await k.query(`
      delete from bans; delete from players where id = 1; delete from matches where id = 1;
      update finances set balance = 7 where team = 'AEK';
      insert into matches(date, teama, teamb, goalsa, goalsb) values ('2026-12-05','AEK','Real',9,9);
      delete from team_pull_events`);
    const v = await ruf(alt);
    expect(v.matches).toMatchObject({ neu: 1, weg: 1 });
    expect(v.matches.weg_proben[0].goalsa).toBe(9);
    expect(v.finances).toMatchObject({ geaendert: 1 });
    expect((await k.query('select count(*)::int n from matches where id = 1')).rows[0].n).toBe(0);
    await ruf(alt, { nurPruefen: false, erwartet: v });
    expect(await sichere()).toEqual(alt);
    expect((await k.query('select count from team_collection')).rows).toEqual([{ count: 1 }]);
    await k.query("insert into players(name, team) values ('Neu','AEK')");
    await k.query("insert into matches(date, teama, teamb, goalsa, goalsb) values ('2026-12-06','AEK','Real',0,0)");
  });

  it('zieht den id-Zaehler mit, auch in einer leeren Datenbank', async () => {
    const alt = await sichere();
    alt.players.push({ ...alt.players[0], id: 500, name: 'Spaet' });
    await ruf(alt, { nurPruefen: false, erwartet: await ruf(alt) });
    const r = await k.query("insert into players(name, team) values ('Neu','AEK') returning id::int");
    expect(r.rows[0].id).toBe(501);
  });

  it('bricht ab, wenn sich seit der Vorschau etwas geaendert hat', async () => {
    const alt = await sichere();
    await k.query('update finances set balance = 7');
    const v = await ruf(alt);
    await k.query("insert into matches(date, teama, teamb, goalsa, goalsb) values ('2026-12-05','AEK','Real',9,9)");
    await expect(ruf(alt, { nurPruefen: false, erwartet: v })).rejects.toThrow(/Seit der Vorschau/);
    await expect(ruf(alt, { nurPruefen: false })).rejects.toThrow(/Seit der Vorschau/);
    expect((await k.query('select min(balance) b from finances')).rows[0].b).toBe(7);
  });

  it('laesst alles, wie es war, wenn eine Zeile nicht passt', async () => {
    const alt = await sichere();
    alt.finances[0].balance = 1;
    alt.bans[0].player_id = 999;
    await expect(ruf(alt, { nurPruefen: false, erwartet: await ruf(alt) })).rejects.toThrow(/foreign key/);
    expect((await k.query('select balance from finances where id = 1')).rows[0].balance).toBe(200000);
  });

  it('weist andere Nutzer und fremde Tabellen ab', async () => {
    await expect(ruf({ matches: [] }, { mail: 'wer@anders.de' })).rejects.toThrow(/Nur der Admin/);
    await expect(ruf({ push_schluessel: [] })).rejects.toThrow(/nicht erlaubt/);
  });
});
