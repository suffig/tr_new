-- ============================================================================
--  BUCHUNGEN AM STUECK, PAPIERKORB, LIVE-SPIEL
-- ============================================================================
--  NICHT-DESTRUKTIV: legt drei Tabellen und eine Funktion an. Bestehende
--  Tabellen, Daten und Richtlinien bleiben, wie sie sind. Wiederholbar.
--
--  Im Supabase SQL-Editor einmal komplett ausfuehren.
--
--  buche_stapel    fuehrt alle Schritte eines Spiels in EINER Transaktion aus.
--                  Scheitert einer, bleibt alles beim Alten. Laeuft mit den
--                  Rechten des Aufrufers: deine Richtlinien gelten weiter.
--  papierkorb      haelt Geloeschtes fest, damit es zurueckkann.
--  live_spiel      genau eine Zeile: der Stand des laufenden Spiels.
-- ============================================================================

create table if not exists public.buchungs_vorgaenge (
  id        uuid primary key,
  ergebnis  jsonb,
  am        timestamptz not null default now()
);

create table if not exists public.papierkorb (
  id            bigint generated always as identity primary key,
  art           text not null,
  titel         text not null,
  saison        text,
  daten         jsonb not null,
  geloescht_am  timestamptz not null default now()
);

create table if not exists public.live_spiel (
  id         integer primary key default 1 check (id = 1),
  aktiv      boolean not null default false,
  daten      jsonb not null default '{}'::jsonb,
  geaendert  timestamptz not null default now()
);
insert into public.live_spiel (id) values (1) on conflict do nothing;

-- --- Rechte -----------------------------------------------------------------
-- Wie in db/32: lesen alle Angemeldeten, schreiben nur der Admin.
do $$
declare
  t text;
  admin_mail constant text := 'philip-melchert@live.de';
begin
  foreach t in array array['buchungs_vorgaenge', 'papierkorb', 'live_spiel'] loop
    execute format('alter table public.%I enable row level security', t);
    execute format('drop policy if exists %I on public.%I', t || '_lesen_angemeldet', t);
    execute format('drop policy if exists %I on public.%I', t || '_schreiben_admin', t);
    execute format('create policy %I on public.%I for select to authenticated using (true)',
                   t || '_lesen_angemeldet', t);
    execute format($f$create policy %I on public.%I for all to authenticated
                      using ((auth.jwt() ->> 'email') = %L)
                      with check ((auth.jwt() ->> 'email') = %L)$f$,
                   t || '_schreiben_admin', t, admin_mail, admin_mail);
    execute format('revoke all on public.%I from anon', t);
    execute format('grant select, insert, update, delete on public.%I to authenticated', t);
  end loop;
end $$;

-- --- Die Funktion -------------------------------------------------------------
create or replace function public.buche_stapel(schritte jsonb, vorgang uuid)
returns jsonb
language plpgsql
security invoker
set search_path = public, pg_temp
as $$
declare
  erlaubt constant text[] := array['matches', 'players', 'transactions', 'finances',
                                   'bans', 'spieler_des_spiels', 'papierkorb'];
  s jsonb;
  t text;
  d jsonb;
  spalten text;
  setze text;
  neue_id bigint;
  ids jsonb := '{}'::jsonb;
  fertig jsonb;
  n integer;
begin
  -- Derselbe Vorgang zum zweiten Mal (Antwort ging unterwegs verloren):
  -- nichts tun, das alte Ergebnis liefern.
  insert into buchungs_vorgaenge (id) values (vorgang) on conflict do nothing;
  if not found then
    select ergebnis into fertig from buchungs_vorgaenge where id = vorgang;
    return fertig;
  end if;

  for s in select * from jsonb_array_elements(schritte) loop
    t := s ->> 'tabelle';
    if t is null or not (t = any (erlaubt)) then
      raise exception 'Tabelle % ist hier nicht erlaubt', t using errcode = '42501';
    end if;
    d := coalesce(s -> 'daten', '{}'::jsonb);

    if s ->> 'art' = 'neu' then
      -- Platzhalter ("neu:1") durch die inzwischen vergebene id ersetzen.
      select jsonb_object_agg(key, case when jsonb_typeof(value) = 'string' and (value #>> '{}') ~ '^neu:[0-9]+$'
                                        then ids -> (value #>> '{}') else value end)
        into d from jsonb_each(d);
      select string_agg(quote_ident(k), ', ') into spalten from jsonb_object_keys(d) k;
      -- overriding: beim Wiederherstellen behaelt die Zeile ihre alte id.
      execute format('insert into public.%I (%s) overriding system value
                      select %s from jsonb_populate_record(null::public.%I, $1) returning id',
                     t, spalten, spalten, t)
        into neue_id using d;
      ids := ids || jsonb_build_object(s ->> 'ref', neue_id);

    elsif s ->> 'art' = 'aendern' then
      select string_agg(format('%1$I = r.%1$I', k), ', ') into setze from jsonb_object_keys(d) k;
      execute format('update public.%I z set %s from jsonb_populate_record(null::public.%I, $1) r
                      where z.id = $2 and to_jsonb(z) @> $3', t, setze, t)
        using d, (s ->> 'id')::bigint, coalesce(s -> 'erwartet', '{}'::jsonb);
      get diagnostics n = row_count;
      if n <> 1 then
        raise exception 'Der Stand hat sich inzwischen geändert (%), oder dir fehlt die Berechtigung.', t
          using errcode = 'PT409';
      end if;

    elsif s ->> 'art' = 'loeschen' then
      execute format('delete from public.%I where id = $1', t) using (s ->> 'id')::bigint;
      get diagnostics n = row_count;
      if n <> 1 then
        raise exception 'Schon gelöscht (%), oder dir fehlt die Berechtigung.', t using errcode = 'PT409';
      end if;

    else
      raise exception 'Unbekannter Schritt: %', s ->> 'art';
    end if;
  end loop;

  fertig := jsonb_build_object('ids', ids);
  update buchungs_vorgaenge set ergebnis = fertig where id = vorgang;
  return fertig;
end $$;

revoke execute on function public.buche_stapel(jsonb, uuid) from public, anon;
grant execute on function public.buche_stapel(jsonb, uuid) to authenticated;

-- --- Live-Stand sofort auf das andere Geraet ----------------------------------
do $$
begin
  if exists (select 1 from pg_publication where pubname = 'supabase_realtime')
     and not exists (select 1 from pg_publication_tables
                      where pubname = 'supabase_realtime' and schemaname = 'public'
                        and tablename = 'live_spiel') then
    alter publication supabase_realtime add table public.live_spiel;
  end if;
end $$;

notify pgrst, 'reload schema';

-- ============================================================================
--  PRUEFUNG
-- ============================================================================
--  select count(*) from public.live_spiel;                          -- 1
--  select proname, prosecdef from pg_proc where proname = 'buche_stapel';  -- f
--
--  ZURUECK (die App arbeitet dann wieder Schritt fuer Schritt):
--  drop function public.buche_stapel(jsonb, uuid);
--  drop table public.papierkorb, public.buchungs_vorgaenge, public.live_spiel;
-- ============================================================================
