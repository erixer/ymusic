-- ============================================================================
-- MusicFlow PostgreSQL Schema & Row Level Security (Supabase)
-- Run this SQL in Supabase Dashboard -> SQL Editor.
-- All personal library tables are private to their authenticated owner.
-- Audit logs are append-only for users and immutable via RLS.
-- ============================================================================

-- 1. Playlists
create table if not exists public.playlists (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  name text not null check (char_length(trim(name)) between 1 and 80),
  created_at timestamptz not null default now()
);

create index if not exists idx_playlists_user_id_created_at
  on public.playlists (user_id, created_at desc);

-- 2. Playlist Tracks
create table if not exists public.playlist_tracks (
  id uuid primary key default gen_random_uuid(),
  playlist_id uuid not null references public.playlists(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  video_id text not null check (video_id ~ '^[a-zA-Z0-9_-]{11}$'),
  title text not null check (char_length(trim(title)) between 1 and 300),
  channel_title text check (channel_title is null or char_length(channel_title) <= 200),
  thumbnail text check (thumbnail is null or thumbnail ~ '^https://'),
  created_at timestamptz not null default now(),
  unique (playlist_id, video_id)
);

create index if not exists idx_playlist_tracks_playlist_id
  on public.playlist_tracks (playlist_id, created_at desc);

create index if not exists idx_playlist_tracks_user_id
  on public.playlist_tracks (user_id);

-- 3. Favorites
create table if not exists public.favorites (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  video_id text not null check (video_id ~ '^[a-zA-Z0-9_-]{11}$'),
  title text not null check (char_length(trim(title)) between 1 and 300),
  channel_title text check (channel_title is null or char_length(channel_title) <= 200),
  thumbnail text check (thumbnail is null or thumbnail ~ '^https://'),
  created_at timestamptz not null default now(),
  unique (user_id, video_id)
);

create index if not exists idx_favorites_user_id_created_at
  on public.favorites (user_id, created_at desc);

-- 4. Centralized Security & Activity Audit Logs
create table if not exists public.audit_logs (
  id uuid primary key default gen_random_uuid(),
  actor_user_id uuid references auth.users(id) on delete set null,
  action text not null check (char_length(action) between 3 and 100),
  resource_type text not null check (char_length(resource_type) between 1 and 60),
  resource_id text check (resource_id is null or char_length(resource_id) <= 128),
  status text not null check (status in ('success', 'failure', 'error')),
  ip_address inet,
  user_agent text check (user_agent is null or char_length(user_agent) <= 300),
  metadata jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);

create index if not exists idx_audit_logs_actor_created_at
  on public.audit_logs (actor_user_id, created_at desc);

create index if not exists idx_audit_logs_action_created_at
  on public.audit_logs (action, created_at desc);

create index if not exists idx_audit_logs_created_at
  on public.audit_logs (created_at desc);

-- 5. Persistent YouTube Catalog Tracks (Deduplicated by primary key video_id)
create table if not exists public.youtube_tracks (
  video_id text primary key check (video_id ~ '^[a-zA-Z0-9_-]{11}$'),
  title text not null check (char_length(trim(title)) between 1 and 300),
  channel_title text not null default 'Unknown artist' check (char_length(channel_title) <= 200),
  description text not null default '',
  thumbnail text not null default '' check (thumbnail = '' or thumbnail ~ '^https://'),
  published_at timestamptz,
  view_count text,
  url text not null check (url ~ '^https://www\.youtube\.com/watch\?v=[a-zA-Z0-9_-]{11}$'),
  created_at timestamptz not null default now()
);

create index if not exists idx_youtube_tracks_title
  on public.youtube_tracks using gin (to_tsvector('simple', title || ' ' || channel_title));

-- 6. Persistent YouTube Query Cache (Prevents re-fetching already stored queries)
create table if not exists public.youtube_query_cache (
  cache_key text primary key check (char_length(cache_key) between 3 and 250),
  query_type text not null check (query_type in ('search', 'trending', 'recommend')),
  query_value text not null default '',
  video_ids text[] not null default '{}',
  next_page_token text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_youtube_query_cache_type
  on public.youtube_query_cache (query_type, created_at desc);

-- 7. Persistent Track Lyrics (Deduplicated by primary key video_id)
create table if not exists public.track_lyrics (
  video_id text primary key check (video_id ~ '^[a-zA-Z0-9_-]{11}$'),
  track_name text not null check (char_length(trim(track_name)) between 1 and 300),
  artist_name text not null default 'Unknown' check (char_length(artist_name) <= 200),
  found boolean not null default false,
  synced_lyrics text,
  plain_lyrics text,
  instrumental boolean not null default false,
  source text not null default 'lrclib',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- ============================================================================
-- Row Level Security (RLS)
-- ============================================================================

alter table public.playlists enable row level security;
alter table public.playlist_tracks enable row level security;
alter table public.favorites enable row level security;
alter table public.audit_logs enable row level security;
alter table public.youtube_tracks enable row level security;
alter table public.youtube_query_cache enable row level security;
alter table public.track_lyrics enable row level security;

-- Drop legacy policies if re-running migration
drop policy if exists "Users manage own playlists" on public.playlists;
drop policy if exists "Users manage own playlist tracks" on public.playlist_tracks;
drop policy if exists "Users manage own favorites" on public.favorites;
drop policy if exists "Users read own audit logs" on public.audit_logs;
drop policy if exists "Users insert own audit logs" on public.audit_logs;
drop policy if exists "Public read cached youtube tracks" on public.youtube_tracks;
drop policy if exists "Public read cached youtube queries" on public.youtube_query_cache;
drop policy if exists "Public read cached track lyrics" on public.track_lyrics;

-- Playlists: strict owner-only CRUD using (select auth.uid()) for initPlan performance
create policy "Users manage own playlists"
  on public.playlists
  for all
  to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

-- Playlist Tracks: owner-only CRUD AND verifies parent playlist ownership
create policy "Users manage own playlist tracks"
  on public.playlist_tracks
  for all
  to authenticated
  using (
    (select auth.uid()) = user_id
    and exists (
      select 1 from public.playlists p
      where p.id = playlist_id and p.user_id = (select auth.uid())
    )
  )
  with check (
    (select auth.uid()) = user_id
    and exists (
      select 1 from public.playlists p
      where p.id = playlist_id and p.user_id = (select auth.uid())
    )
  );

-- Favorites: strict owner-only CRUD
create policy "Users manage own favorites"
  on public.favorites
  for all
  to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

-- Audit Logs: users may ONLY read their own records and append records for themselves.
-- UPDATE and DELETE are intentionally omitted so ordinary users cannot alter or erase audit history.
create policy "Users read own audit logs"
  on public.audit_logs
  for select
  to authenticated
  using ((select auth.uid()) = actor_user_id);

create policy "Users insert own audit logs"
  on public.audit_logs
  for insert
  to authenticated
  with check ((select auth.uid()) = actor_user_id);

-- YouTube Catalog Cache: read-only for clients; writes are server-only via service_role
create policy "Public read cached youtube tracks"
  on public.youtube_tracks
  for select
  to anon, authenticated
  using (true);

create policy "Public read cached youtube queries"
  on public.youtube_query_cache
  for select
  to anon, authenticated
  using (true);

create policy "Public read cached track lyrics"
  on public.track_lyrics
  for select
  to anon, authenticated
  using (true);

-- Least-privilege table grants for Supabase Data API (RLS enforced on all tables)
revoke all on public.playlists from anon, authenticated;
revoke all on public.playlist_tracks from anon, authenticated;
revoke all on public.favorites from anon, authenticated;
revoke all on public.audit_logs from anon, authenticated;
revoke all on public.youtube_tracks from anon, authenticated;
revoke all on public.youtube_query_cache from anon, authenticated;
revoke all on public.track_lyrics from anon, authenticated;

grant select, insert, update, delete on public.playlists to authenticated;
grant select, insert, update, delete on public.playlist_tracks to authenticated;
grant select, insert, update, delete on public.favorites to authenticated;
grant select, insert on public.audit_logs to authenticated;
grant select on public.youtube_tracks to anon, authenticated;
grant select on public.youtube_query_cache to anon, authenticated;
grant select on public.track_lyrics to anon, authenticated;

grant select, insert, update, delete on public.playlists to service_role;
grant select, insert, update, delete on public.playlist_tracks to service_role;
grant select, insert, update, delete on public.favorites to service_role;
grant select, insert, update, delete on public.audit_logs to service_role;
grant select, insert, update, delete on public.youtube_tracks to service_role;
grant select, insert, update, delete on public.youtube_query_cache to service_role;
grant select, insert, update, delete on public.track_lyrics to service_role;

-- ============================================================================
-- Retention Policy Helper (90-day default retention for audit_logs)
-- Invoke via pg_cron or scheduled administrative job using service_role.
-- ============================================================================
create or replace function public.purge_expired_audit_logs(retention_days integer default 90)
returns integer
language plpgsql
security definer
set search_path = public
as $$
declare
  deleted_count integer;
begin
  delete from public.audit_logs
  where created_at < now() - make_interval(days => greatest(retention_days, 30));
  get diagnostics deleted_count = row_count;
  return deleted_count;
end;
$$;

revoke all on function public.purge_expired_audit_logs(integer) from public;
revoke all on function public.purge_expired_audit_logs(integer) from authenticated;
revoke all on function public.purge_expired_audit_logs(integer) from anon;
