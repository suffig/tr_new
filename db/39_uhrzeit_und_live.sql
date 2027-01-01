-- ============================================================================
--  UHRZEIT AM SPIEL UND ZAEHLER LIVE AUF BEIDEN HANDYS
-- ============================================================================
--  Loescht und aendert nichts Bestehendes. Kann mehrfach laufen.
--
--  1. Spiele merken sich, wann sie eingetragen wurden. Bisher steht dort nur
--     der Tag; fuer „Promille und Ergebnis" in der Statistik braucht es die
--     Stunde. Alte Spiele bleiben ohne Uhrzeit, statt eine falsche zu bekommen:
--     deshalb kommt der Standardwert erst nach der Spalte.
--  2. Getraenke, Schnaps, Sterne und Blackjack erscheinen sofort auf dem
--     anderen Handy. Ohne diesen Teil dauert es bis zu 15 Sekunden.
-- ============================================================================

alter table public.matches add column if not exists eingetragen_am timestamptz;
alter table public.matches alter column eingetragen_am set default now();

comment on column public.matches.eingetragen_am is
  'Wann das Spiel eingetragen wurde. null = vor Januar 2027, Uhrzeit unbekannt.';

do $$
declare t text;
begin
  if exists (select 1 from pg_publication where pubname = 'supabase_realtime' and not puballtables) then
    foreach t in array array['abend_ereignisse', 'matches', 'transactions'] loop
      if not exists (select 1 from pg_publication_tables
                      where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = t) then
        execute format('alter publication supabase_realtime add table public.%I', t);
      end if;
    end loop;
  end if;
end $$;

notify pgrst, 'reload schema';

-- PRUEFUNG: muss eine Zeile mit „now()" zeigen.
select column_name, column_default from information_schema.columns
 where table_schema = 'public' and table_name = 'matches' and column_name = 'eingetragen_am';
