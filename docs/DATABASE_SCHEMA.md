# Database Schema & Row Level Security

Source of truth: [supabase/schema.sql](../supabase/schema.sql).

## Entity Relationship Diagram

```mermaid
erDiagram
  AUTH_USERS ||--o{ PLAYLISTS : owns
  AUTH_USERS ||--o{ PLAYLIST_TRACKS : owns
  AUTH_USERS ||--o{ FAVORITES : owns
  AUTH_USERS ||--o{ AUDIT_LOGS : triggers
  PLAYLISTS ||--o{ PLAYLIST_TRACKS : contains

  PLAYLISTS {
    uuid id PK
    uuid user_id FK
    text name
    timestamptz created_at
  }

  PLAYLIST_TRACKS {
    uuid id PK
    uuid playlist_id FK
    uuid user_id FK
    text video_id
    text title
    text channel_title
    text thumbnail
    timestamptz created_at
  }

  FAVORITES {
    uuid id PK
    uuid user_id FK
    text video_id
    text title
    text channel_title
    text thumbnail
    timestamptz created_at
  }

  AUDIT_LOGS {
    uuid id PK
    uuid actor_user_id FK
    text action
    text resource_type
    text resource_id
    text status
    inet ip_address
    text user_agent
    jsonb metadata
    timestamptz created_at
  }
```

## Tables & Constraints

### `public.playlists`
- `id`: `uuid primary key default gen_random_uuid()`
- `user_id`: `uuid not null references auth.users(id) on delete cascade`
- `name`: `text not null check (char_length(trim(name)) between 1 and 80)`
- `created_at`: `timestamptz not null default now()`
- Index: `idx_playlists_user_id_created_at (user_id, created_at desc)`

### `public.playlist_tracks`
- `id`: `uuid primary key default gen_random_uuid()`
- `playlist_id`: `uuid not null references public.playlists(id) on delete cascade`
- `user_id`: `uuid not null references auth.users(id) on delete cascade`
- `video_id`: `text not null check (video_id ~ '^[a-zA-Z0-9_-]{11}$')`
- `title`: `text not null check (char_length(trim(title)) between 1 and 300)`
- `channel_title`: `text check (channel_title is null or char_length(channel_title) <= 200)`
- `thumbnail`: `text check (thumbnail is null or thumbnail ~ '^https://')`
- `created_at`: `timestamptz not null default now()`
- Unique constraint: `(playlist_id, video_id)`
- Indexes: `idx_playlist_tracks_playlist_id`, `idx_playlist_tracks_user_id`

### `public.favorites`
- `id`: `uuid primary key default gen_random_uuid()`
- `user_id`: `uuid not null references auth.users(id) on delete cascade`
- `video_id`: `text not null check (video_id ~ '^[a-zA-Z0-9_-]{11}$')`
- `title`: `text not null check (char_length(trim(title)) between 1 and 300)`
- `channel_title`: `text check (channel_title is null or char_length(channel_title) <= 200)`
- `thumbnail`: `text check (thumbnail is null or thumbnail ~ '^https://')`
- `created_at`: `timestamptz not null default now()`
- Unique constraint: `(user_id, video_id)`
- Index: `idx_favorites_user_id_created_at (user_id, created_at desc)`

### `public.audit_logs`
- `id`: `uuid primary key default gen_random_uuid()`
- `actor_user_id`: `uuid references auth.users(id) on delete set null`
- `action`: `text not null check (char_length(action) between 3 and 100)`
- `resource_type`: `text not null check (char_length(resource_type) between 1 and 60)`
- `resource_id`: `text check (resource_id is null or char_length(resource_id) <= 128)`
- `status`: `text not null check (status in ('success', 'failure', 'error'))`
- `ip_address`: `inet`
- `user_agent`: `text check (user_agent is null or char_length(user_agent) <= 300)`
- `metadata`: `jsonb not null default '{}'::jsonb`
- `created_at`: `timestamptz not null default now()`
- Indexes: `idx_audit_logs_actor_created_at`, `idx_audit_logs_action_created_at`, `idx_audit_logs_created_at`

### `public.youtube_tracks`
Deduplicated persistent YouTube track metadata (`video_id` primary key prevents duplicate tracks):
- `video_id`: `text primary key check (video_id ~ '^[a-zA-Z0-9_-]{11}$')`
- `title`, `channel_title`, `description`, `thumbnail`, `published_at`, `view_count`, `url`, `created_at`
- GIN full-text index: `idx_youtube_tracks_title`

### `public.youtube_query_cache`
Persistent query-to-track-IDs mapping (`cache_key` primary key prevents re-fetching stored queries from YouTube):
- `cache_key`: `text primary key` (e.g. `search:lofi:`, `trending:ID`, `recommend:...`)
- `query_type`: `text not null check (query_type in ('search', 'trending', 'recommend'))`
- `query_value`, `video_ids text[]`, `next_page_token`, `created_at`
- RLS: Public `SELECT` allowed; writes restricted to server-only `service_role`.

## Row Level Security (RLS) Policies

RLS is enabled on all four tables:

1. **`playlists`**: `authenticated` users can `SELECT/INSERT/UPDATE/DELETE` only rows where `auth.uid() = user_id`.
2. **`playlist_tracks`**: `authenticated` users can manage rows only where `auth.uid() = user_id` **AND** the parent `playlists.id = playlist_id` also belongs to `auth.uid()`. This prevents cross-user playlist injection.
3. **`favorites`**: `authenticated` users can manage only rows where `auth.uid() = user_id`.
4. **`audit_logs`**: `authenticated` users can only `SELECT` rows where `auth.uid() = actor_user_id` and `INSERT` rows where `auth.uid() = actor_user_id`. `UPDATE` and `DELETE` policies are intentionally omitted so ordinary users cannot tamper with or delete audit records.

## Retention Policy

`public.purge_expired_audit_logs(retention_days integer default 90)` removes audit rows older than `greatest(retention_days, 30)` days. Execution permissions are revoked from `public`, `authenticated`, and `anon` roles so only privileged administrative/cron tasks can invoke it.
