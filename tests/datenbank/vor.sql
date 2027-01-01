-- Was Supabase mitbringt und ein nacktes Postgres nicht.
create role anon;
create role authenticated;
create role service_role;
create schema auth;
grant usage on schema auth, public to authenticated, anon;
create function auth.jwt() returns jsonb language sql stable as $$ select coalesce(nullif(current_setting('request.jwt.claims',true),''),'{}')::jsonb $$;
create function auth.uid() returns uuid language sql stable as $$ select (auth.jwt() ->> 'sub')::uuid $$;
create publication supabase_realtime;
