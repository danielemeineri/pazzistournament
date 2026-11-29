-- Eseguire una volta nel SQL Editor di Supabase.
BEGIN;
CREATE EXTENSION IF NOT EXISTS pg_cron;

-- Il job nominato viene aggiornato se lo script viene rieseguito.
SELECT cron.schedule(
  'pazzitournament-pulizia-accessi',
  '17 3 * * *',
  $job$
    DELETE FROM public."VisitaSito"
    WHERE "ultimaAttivitaIl" < (CURRENT_TIMESTAMP AT TIME ZONE 'UTC') - INTERVAL '2 months';
    DELETE FROM public."VisitaEsterna"
    WHERE "ultimaAttivitaIl" < (CURRENT_TIMESTAMP AT TIME ZONE 'UTC') - INTERVAL '2 months';
  $job$
);
COMMIT;
