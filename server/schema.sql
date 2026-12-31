-- Dedicated Supabase project. Only the server connects to this schema.
create schema afterglow;
revoke all on schema afterglow from public, anon, authenticated;
create unlogged table afterglow.vesper_rooms (
  code text collate "C" primary key, expires bigint not null,
  settings text not null, h_key text not null, g_key text,
  h_seen bigint not null, g_seen bigint,
  h_frame text, g_frame text, h_sdp text, g_sdp text
) with (fillfactor=70,autovacuum_vacuum_scale_factor=0.05);
create index vesper_rooms_expiry on afterglow.vesper_rooms(expires);
create table afterglow.vesper_backups (
  handle text primary key, payload text not null check (octet_length(payload)<=192000),
  updated bigint not null
);
alter table afterglow.vesper_rooms enable row level security;
alter table afterglow.vesper_backups enable row level security;
revoke all on all tables in schema afterglow from public, anon, authenticated;
