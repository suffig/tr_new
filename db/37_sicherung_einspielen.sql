-- ============================================================================
--  SICHERUNG EINSPIELEN
-- ============================================================================
--  Legt EINE Funktion an. Aendert selbst keine Daten. Wiederholbar.
--  Im Supabase SQL-Editor einmal komplett ausfuehren.
--
--  spiele_sicherung_ein(daten, nur_pruefen, erwartet)
--    daten        { "matches": [zeilen], ... } aus der Sicherungsdatei
--    nur_pruefen  true: nur zaehlen, was sich aendern wuerde
--    erwartet     Ergebnis der Pruefung. Hat sich seither etwas geaendert,
--                 bricht die Funktion ab, statt etwas Ungesehenes zu tun.
--
--  Jede uebergebene Tabelle steht danach genau wie in der Datei: Fehlendes
--  kommt dazu, Geaendertes zurueck, spaeter Eingetragenes faellt weg. Alles in
--  einer Transaktion: scheitert eine Zeile, bleibt alles, wie es war.
--  Ausnahme fifa_versions: Saisons werden nie geloescht, weil andere Tabellen
--  an ihnen haengen.
--
--  SECURITY DEFINER, damit die Zaehler der id-Spalten mitgezogen werden
--  koennen. Deshalb prueft die Funktion selbst, wer ruft.
-- ============================================================================

create or replace function public.spiele_sicherung_ein(
  daten jsonb, nur_pruefen boolean default true, erwartet jsonb default null)
returns jsonb
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  -- Eltern vor Kindern. Geloescht wird in umgekehrter Folge.
  folge constant text[] := array[
    'fifa_versions', 'manager', 'people', 'players', 'matches', 'finances', 'bans', 'transactions',
    'spieler_des_spiels', 'spieler_wechsel', 'draft_sessions', 'draft_picks', 'papierkorb',
    'fc26_team_catalog', 'team_pull_events', 'abende', 'abend_ereignisse',
    'bier_kategorien', 'bier_katalog', 'bierboersen', 'bier_verkostungen', 'bierboerse_einstellungen'];
  t text;
  i integer;
  schluessel jsonb := '{}'::jsonb;   -- Tabelle -> Spalte des Primaerschluessels
  pk text;
  spalten text;
  setze text;
  fehlend text[];
  zahl integer;
  soll integer;
  pruefung jsonb := '{}'::jsonb;
  neu integer; geaendert integer; weg integer;
  neu_proben jsonb; weg_proben jsonb;
  folge_name text;
begin
  if coalesce(auth.jwt() ->> 'email', '') <> 'philip-melchert@live.de' then
    raise exception 'Nur der Admin darf eine Sicherung einspielen.' using errcode = '42501';
  end if;
  if jsonb_typeof(daten) is distinct from 'object' then
    raise exception 'Das ist keine Sicherung.' using errcode = '22023';
  end if;
  for t in select jsonb_object_keys(daten) loop
    if not (t = any (folge)) then
      raise exception 'Tabelle % ist hier nicht erlaubt', t using errcode = '42501';
    end if;
    if to_regclass('public.' || t) is null then
      raise exception 'Die Tabelle % gibt es in der Datenbank nicht.', t using errcode = '42P01';
    end if;
    -- Zwischen Pruefen und Schreiben darf niemand dazwischenkommen.
    if not nur_pruefen then
      execute format('lock table public.%I in share row exclusive mode', t);
    end if;
  end loop;

  -- Die Datei als Tabelle, mit Statistik: sonst vergleicht Postgres jede Zeile
  -- mit jeder und laeuft in das Zeitlimit.
  drop table if exists pg_temp.einspiel;
  create temp table einspiel (tabelle text, k text, zeile jsonb) on commit drop;
  foreach t in array folge loop
    continue when not daten ? t;
    select a.attname into strict pk
      from pg_index x join pg_attribute a on a.attrelid = x.indrelid and a.attnum = x.indkey[0]
     where x.indrelid = ('public.' || t)::regclass and x.indisprimary;
    schluessel := schluessel || jsonb_build_object(t, pk);
    insert into pg_temp.einspiel select t, e ->> pk, e from jsonb_array_elements(daten -> t) e;
  end loop;
  create index on pg_temp.einspiel (tabelle, k);
  analyze pg_temp.einspiel;

  -- 1) Zaehlen, was sich aendern wuerde.
  foreach t in array folge loop
    continue when not daten ? t;
    pk := schluessel ->> t;
    -- Spalten, die es erst nach der Sicherung gab, bleiben aussen vor.
    select coalesce(array_agg(a.attname::text), '{}') into fehlend
      from pg_attribute a
     where a.attrelid = ('public.' || t)::regclass and a.attnum > 0 and not a.attisdropped
       and not (coalesce(daten -> t -> 0, '{}'::jsonb) ? a.attname);

    execute format('select count(*) from pg_temp.einspiel e left join public.%1$I z on z.%2$I::text = e.k
                     where e.tabelle = %3$L and z.%2$I is null', t, pk, t)
      into neu;
    execute format('select coalesce(jsonb_agg(zeile), ''[]'') from (
                      select e.zeile from pg_temp.einspiel e left join public.%1$I z on z.%2$I::text = e.k
                       where e.tabelle = %3$L and z.%2$I is null order by e.k limit 5) x', t, pk, t)
      into neu_proben;
    -- Ueber den Zeilentyp vergleichen: 2.50 und 2.5 sind derselbe Wert.
    execute format('select count(*) from pg_temp.einspiel e
                      join public.%1$I z on z.%2$I::text = e.k
                      cross join lateral jsonb_populate_record(null::public.%1$I, e.zeile) r
                     where e.tabelle = %3$L and to_jsonb(z) - $1 <> to_jsonb(r) - $1', t, pk, t)
      into geaendert using fehlend;
    weg := 0; weg_proben := '[]'::jsonb;
    if t <> 'fifa_versions' then
      execute format('select count(*) from public.%1$I z left join pg_temp.einspiel e
                        on e.tabelle = %3$L and e.k = z.%2$I::text where e.k is null', t, pk, t) into weg;
      execute format('select coalesce(jsonb_agg(p), ''[]'') from (
                        select to_jsonb(z) p from public.%1$I z left join pg_temp.einspiel e
                          on e.tabelle = %3$L and e.k = z.%2$I::text where e.k is null
                         order by z.%2$I desc limit 5) x', t, pk, t) into weg_proben;
    end if;
    pruefung := pruefung || jsonb_build_object(t, jsonb_build_object(
      'neu', neu, 'geaendert', geaendert, 'weg', weg, 'neu_proben', neu_proben, 'weg_proben', weg_proben));
  end loop;

  if nur_pruefen then return pruefung; end if;
  if erwartet is null or erwartet <> pruefung then
    raise exception 'Seit der Vorschau hat sich etwas geändert. Bitte noch einmal prüfen.' using errcode = 'PT409';
  end if;

  -- 2) Spaeter Eingetragenes entfernen, Kinder zuerst.
  for i in reverse array_length(folge, 1)..1 loop
    t := folge[i];
    continue when not daten ? t or t = 'fifa_versions';
    execute format('delete from public.%1$I z where not exists (
                      select 1 from pg_temp.einspiel e where e.tabelle = %3$L and e.k = z.%2$I::text)',
                   t, schluessel ->> t, t);
  end loop;

  -- 3) Fehlendes und Geaendertes schreiben, Eltern zuerst.
  foreach t in array folge loop
    continue when not daten ? t or jsonb_array_length(daten -> t) = 0;
    pk := schluessel ->> t;
    soll := jsonb_array_length(daten -> t);
    select string_agg(quote_ident(a.attname), ', '),
           string_agg(format('%1$I = excluded.%1$I', a.attname), ', ') filter (where a.attname <> pk)
      into spalten, setze
      from pg_attribute a
     where a.attrelid = ('public.' || t)::regclass and a.attnum > 0 and not a.attisdropped
       and a.attgenerated = '' and (daten -> t -> 0) ? a.attname;
    execute format('insert into public.%1$I (%2$s) overriding system value
                    select %2$s from jsonb_populate_recordset(null::public.%1$I, $1)
                    on conflict (%3$I) do update set %4$s', t, spalten, pk, setze)
      using daten -> t;
    get diagnostics zahl = row_count;
    if zahl <> soll then raise exception 'Nicht alle Zeilen von % geschrieben.', t; end if;
    -- Die naechste neue id muss ueber allen eingespielten liegen.
    folge_name := pg_get_serial_sequence('public.' || t, pk);
    if folge_name is not null then
      execute format('select setval(%1$L, greatest((select max(%2$I) from public.%3$I), (select last_value from %1$s)))',
                     folge_name, pk, t);
    end if;
  end loop;
  return pruefung;
end $$;

revoke execute on function public.spiele_sicherung_ein(jsonb, boolean, jsonb) from public, anon;
grant execute on function public.spiele_sicherung_ein(jsonb, boolean, jsonb) to authenticated;

notify pgrst, 'reload schema';

-- PRUEFUNG: select proname from pg_proc where proname = 'spiele_sicherung_ein';   -- eine Zeile
-- ZURUECK:  drop function public.spiele_sicherung_ein(jsonb, boolean, jsonb);
