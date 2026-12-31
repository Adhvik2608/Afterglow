-- Run once in the Afterglow project's SQL editor after deploying the API.
-- Use the correct project URL and Pages origin for your deployment.
create extension if not exists pg_cron;
create extension if not exists http with schema extensions;

select cron.schedule('afterglow-room-health', '12 1,7,13,19 * * *', $job$
do $check$
declare
  reply extensions.http_response;
begin
  -- An all-zero invite can never match a UUIDv4 room. The sync path
  -- checks the live database before replying that the room is closed.
  perform extensions.http_set_curlopt('CURLOPT_TIMEOUT_MS', '15000');
  reply := extensions.http(row(
    'POST',
    'https://qcqsszgeowozrvhclggq.supabase.co/functions/v1/afterglow/race',
    array[extensions.http_header('Origin','https://adhvik2608.github.io')],
    'application/json',
    jsonb_build_object('action','sync','code',repeat('0',32),
      'token',repeat('0',32),'host',true,'notifyClosed',true)::text
  )::extensions.http_request);
  if reply.status is distinct from 200 or
     reply.content::jsonb is distinct from '{"closed":true}'::jsonb then
    raise exception 'Afterglow room check failed (HTTP %)', reply.status;
  end if;
end
$check$;
$job$);
