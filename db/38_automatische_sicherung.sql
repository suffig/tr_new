-- ============================================================================
--  AUTOMATISCHE SICHERUNG, JEDE WOCHE
-- ============================================================================
--  Legt EINE Tabelle, EINE Funktion und EINEN Zeitplan an. An den vorhandenen
--  Daten aendert sich nichts. Wiederholbar.
--  Im Supabase SQL-Editor einmal komplett ausfuehren.
--
--  Jeden Montag um 05:00 UTC kopiert die Datenbank alle Tabellen der App in
--  eine Zeile von `sicherungen`. Die letzten acht bleiben, aeltere fallen weg.
--  Zurueckgeholt wird in der App: Verwaltung, Datensicherung (braucht db/37).
--
--  GRENZE: die Kopien liegen im selben Supabase-Projekt. Sie helfen, wenn
--  etwas geloescht oder verstellt wurde, nicht, wenn das Projekt selbst weg
--  ist. Dafuer bleibt die Datei, die man in der App herunterlaedt.
-- ============================================================================

create table if not exists public.sicherungen (
  id        bigint generated always as identity primary key,
  erstellt  timestamptz not null default now(),
  zeilen    integer not null,
  daten     jsonb not null
);

-- Lesen nur der Admin, schreiben niemand ueber die App.
alter table public.sicherungen enable row level security;
revoke all on public.sicherungen from public, anon, authenticated;
grant select on public.sicherungen to authenticated;
drop policy if exists sicherungen_lesen_admin on public.sicherungen;
create policy sicherungen_lesen_admin on public.sicherungen for select to authenticated
  using ((auth.jwt() ->> 'email') = 'philip-melchert@live.de');

create or replace function public.sichere_daten()
returns bigint
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  -- Dieselben Tabellen wie in src/utils/sicherung.js und db/37.
  tabellen constant text[] := array[
    'fifa_versions', 'manager', 'people', 'players', 'matches', 'finances', 'bans', 'transactions',
    'spieler_des_spiels', 'spieler_wechsel', 'draft_sessions', 'draft_picks', 'papierkorb',
    'fc26_team_catalog', 'team_pull_events', 'abende', 'abend_ereignisse',
    'bier_kategorien', 'bier_katalog', 'bierboersen', 'bier_verkostungen', 'bierboerse_einstellungen'];
  t text;
  abfrage text := '';
  inhalt jsonb;
  anzahl integer;
  neue bigint;
begin
  -- EINE Abfrage ueber alle Tabellen: so stammt alles aus demselben
  -- Augenblick, auch wenn gerade jemand ein Spiel eintraegt.
  foreach t in array tabellen loop
    continue when to_regclass('public.' || t) is null;
    abfrage := abfrage || case when abfrage = '' then '' else ' union all ' end
      || format('select %1$L as t, coalesce(jsonb_agg(to_jsonb(z)), ''[]''::jsonb) as j, count(*) as n from public.%1$I z', t);
  end loop;
  execute 'select jsonb_object_agg(t, j), sum(n) from (' || abfrage || ') x' into inhalt, anzahl;

  insert into public.sicherungen (zeilen, daten) values (anzahl, inhalt) returning id into neue;
  delete from public.sicherungen
   where id not in (select id from public.sicherungen order by id desc limit 8);
  return neue;
end $$;

-- Nur der Zeitplan ruft sie auf.
revoke execute on function public.sichere_daten() from public, anon, authenticated;

-- Die erste gleich jetzt, damit man sieht, dass es klappt.
do $$ begin
  if not exists (select 1 from public.sicherungen) then perform public.sichere_daten(); end if;
end $$;

-- Derselbe Name ersetzt den alten Zeitplan, statt einen zweiten anzulegen.
do $$ begin
  if not exists (select 1 from pg_available_extensions where name = 'pg_cron') then
    raise warning 'pg_cron gibt es hier nicht: es wird nicht von selbst gesichert.';
    return;
  end if;
  create extension if not exists pg_cron;
  perform cron.schedule('90proof-sicherung', '0 5 * * 1', 'select public.sichere_daten()');
end $$;

notify pgrst, 'reload schema';

-- PRUEFUNG: eine Zeile je Sicherung.
select id, erstellt, zeilen from public.sicherungen order by id desc;

-- Zeitplan ansehen:  select jobname, schedule, active from cron.job;
-- Letzte Laeufe:     select status, return_message, start_time from cron.job_run_details order by start_time desc limit 5;
-- ZURUECK:           select cron.unschedule('90proof-sicherung');
--                    drop function public.sichere_daten(); drop table public.sicherungen;
