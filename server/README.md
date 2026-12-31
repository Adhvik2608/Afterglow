# Afterglow multiplayer service

The [public game](https://adhvik2608.github.io/Afterglow/) uses a dedicated Supabase project in Mumbai. The game and service run independently of ChatGPT. Downloaded HTML works offline for solo play. A local Node preview has its own temporary rooms.

## How it works

- `relay.js` selects the service for the GitHub Pages hostname. Race and convoy setup, leaving and encrypted backups use HTTPS. Players can also exchange movement directly over WebRTC.
- Frequent game requests share one WebSocket per active tab. Each message pairs a numeric request ID with a room request. Replies carry the ID, status and response. Sockets rotate before the [free function lifetime](https://supabase.com/docs/guides/functions/limits). HTTPS takes over during connection setup or interruption. The client never automatically resends an uncertain write.
- `index.ts` checks the browser origin and forwards requests to the existing `room-worker.js`. Room invites and private seat tokens authorize game actions. Anyone with a room link can try joining. Keep save codes private.
- `postgres.js` translates fixed game queries and binds player values separately. Temporary rooms expire and may be lost on a database restart. The encrypted backup table persists independently. Neither table is available through the public data API.
- The [free plan](https://supabase.com/pricing) has usage limits and pauses inactive projects after a week. Check the project dashboard before an event and restore it if paused. HTTPS-only sessions use more function invocations than WebSockets. No TURN subscription is required for this server relay.

## Room health check

The hosted project runs [room-health.sql](room-health.sql) through Supabase Cron at 01:12, 07:12, 13:12 and 19:12 UTC. It makes four HTTPS calls a day, even if the game and all players' computers are off. The check asks the live race API to look up an impossible room ID and verifies the closed-room response. It never opens a room, reads a player's save or needs a private key.

For a new deployment, edit the URL and origin in the SQL file, then run it once in the project's SQL editor after deploying the service. Reapplying it updates the same named job. Check the latest runs in Supabase Cron or use the query below. A failed request or wrong response fails the job. The next run is automatic while the database is online.

```sql
select r.start_time, r.end_time, r.status
from cron.job_run_details r join cron.job j using (jobid)
where j.jobname='afterglow-room-health'
order by r.start_time desc limit 8;
```

To stop the check, run `select cron.unschedule('afterglow-room-health');`. [Supabase's inactivity policy](https://supabase.com/kb/faqs/platform/free-project-pausing) gives no guarantee for free projects. Cron runs inside the project and cannot restore it if it pauses.

## Rebuild the service

1. Use an empty Supabase project and run `server/schema.sql` once in its SQL editor. Skip this step for an existing installation. Keep row-level security enabled and the schema private.
2. If moving the game, update the allowed origin in `server/index.ts` and both the hostname and function URL in `relay.js`. Update the live QA host in `duel-check.mjs` too. Keep database credentials, CLI tokens and service keys out of the game and Git.
3. From the repository root, use the Supabase CLI signed into the destination account. Stage these five files together in a clean deployment directory. Set `PROJECT_REF` to the selected project reference.

```sh
stage=$(mktemp -d)
mkdir -p "$stage/supabase/functions/afterglow"
cp server/index.ts server/postgres.js room-worker.js cone-flight.js turn-issuer.js "$stage/supabase/functions/afterglow/"
(cd "$stage" && supabase functions deploy afterglow --project-ref "$PROJECT_REF" --no-verify-jwt --use-api)
```

The function accepts anonymous players and uses the game's own seat and save authorization. Supabase supplies the database URL inside the function. Never expose that URL to browsers. Redeploy the service whenever a staged file changes.

4. Run `npm ci`, `npm test` and `npm run export`. Publish the updated source and index.html to Pages. Open a private convoy and use its invite in an independent browser profile. Check driving, leaving the vehicle and departing the room. For a full HTTPS race with simulated delay and dropped motion updates, run the following with Chrome installed.

```sh
RACE_URL=https://adhvik2608.github.io/Afterglow/ node duel-check.mjs reports/live --relay --jitter
```

## Moving from the earlier site

Use fresh invites from the GitHub version. Browser profiles, rooms and encrypted backups from another domain or database do not migrate automatically. Keep the original installation available until you have preserved any progress you need.
