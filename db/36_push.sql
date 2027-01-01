-- ============================================================================
--  PUSH BEI GESCHLOSSENER APP
-- ============================================================================
--  NICHT-DESTRUKTIV: legt zwei Tabellen an. Wiederholbar.
--  Gehoert zur Edge Function supabase/functions/push — siehe
--  docs/push-notifications-setup.md.
--
--  push_abos         je Geraet eine Zeile. Jeder sieht und aendert nur seine.
--  push_schluessel   Signaturschluessel, den die Function beim ersten Aufruf
--                    selbst erzeugt. Ueber die App nicht lesbar: keine
--                    Richtlinie, keine Rechte.
-- ============================================================================

create table if not exists public.push_abos (
  id        bigint generated always as identity primary key,
  user_id   uuid not null default auth.uid(),
  endpoint  text not null unique,
  p256dh    text not null,
  auth      text not null,
  am        timestamptz not null default now()
);

create table if not exists public.push_schluessel (
  id           integer primary key check (id = 1),
  oeffentlich  text not null,
  privat       text not null
);

alter table public.push_abos enable row level security;
alter table public.push_schluessel enable row level security;

drop policy if exists push_abos_eigene on public.push_abos;
create policy push_abos_eigene on public.push_abos for all to authenticated
  using (user_id = auth.uid()) with check (user_id = auth.uid());

revoke all on public.push_abos, public.push_schluessel from anon, authenticated;
grant select, insert, update, delete on public.push_abos to authenticated;
grant select, insert, update, delete on public.push_abos, public.push_schluessel to service_role;

notify pgrst, 'reload schema';

-- PRUEFUNG: nach dem Einschalten im Profil steht hier eine Zeile je Geraet.
--   select id, user_id, left(endpoint, 40) as wohin, am from public.push_abos;
