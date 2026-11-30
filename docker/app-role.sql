-- The account the web server and the worker sign in with (docs/02 §4). It reads
-- and writes the rows of the app's tables and the job queue's. It can't make,
-- change or drop a table, so it can't switch off the triggers that keep the
-- history append-only, and it has no way to what the release step notes of
-- itself. Run it with psql as the owner after each release step, which may have
-- made new tables. APP_DATABASE_PASSWORD holds the account's password, used when
-- the account is first made: none is written here. Safe to run again.
\getenv app_password APP_DATABASE_PASSWORD
\if :{?app_password}
\else
  DO $$ BEGIN RAISE EXCEPTION 'Set APP_DATABASE_PASSWORD to the app account''s password.'; END $$;
\endif

SELECT format('CREATE ROLE travelkind_app LOGIN PASSWORD %L', :'app_password')
WHERE NOT EXISTS (SELECT FROM pg_roles WHERE rolname = 'travelkind_app')
\gexec

DO $$
DECLARE
  space text;
BEGIN
  FOREACH space IN ARRAY ARRAY['public', 'pgboss'] LOOP
    EXECUTE format('GRANT USAGE ON SCHEMA %I TO travelkind_app', space);
    EXECUTE format(
      'GRANT SELECT, INSERT, UPDATE, DELETE ON ALL TABLES IN SCHEMA %I TO travelkind_app', space);
    EXECUTE format('GRANT USAGE ON ALL SEQUENCES IN SCHEMA %I TO travelkind_app', space);
  END LOOP;
END $$;
