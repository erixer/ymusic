# API Documentation

Base URL (local development): `http://localhost:8787/api` (proxied through Vite at `/api`).

All responses include an `X-Request-Id` header for end-to-end correlation.

## Standard Error Format

```json
{
  "error": "Human-readable message",
  "code": "VALIDATION_ERROR",
  "requestId": "550e8400-e29b-41d4-a716-446655440000",
  "details": [{ "path": "q", "message": "Masukkan minimal 2 karakter untuk pencarian." }]
}
```

Internal stack traces are never returned to clients.

## Endpoints

### `GET /api/health`
Health check endpoint (not rate-limited by the YouTube catalog limiter).

- **Auth**: None
- **Response `200 OK`**:
```json
{
  "ok": true,
  "status": "healthy",
  "timestamp": "2026-12-19T16:00:00.000Z",
  "requestId": "...",
  "services": { "youtubeConfigured": true }
}
```

### `GET /api/search`
Searches YouTube videos in Music category (`videoCategoryId=10`, embeddable and syndicated).

- **Auth**: Optional Bearer JWT (`optionalAuth`)
- **Rate Limit**: `RATE_LIMIT_MAX` requests per `RATE_LIMIT_WINDOW_MS` (default 50 / 60s)
- **Query Parameters** (`server/validators/music.validator.js`):
  - `q` (required): string, trimmed, 2–120 characters
  - `pageToken` (optional): string matching `/^[a-zA-Z0-9_-]{1,64}$/`
- **Response `200 OK`**:
```json
{
  "items": [
    {
      "id": "jfKfPfyJRdk",
      "title": "Track Title",
      "channelTitle": "Artist Name",
      "description": "...",
      "thumbnail": "https://i.ytimg.com/vi/jfKfPfyJRdk/hqdefault.jpg",
      "publishedAt": "2022-07-12T00:00:00Z",
      "url": "https://www.youtube.com/watch?v=jfKfPfyJRdk"
    }
  ],
  "nextPageToken": null,
  "cached": false
}
```

### `GET /api/trending`
Returns embeddable trending music videos (`chart=mostPopular`, `videoCategoryId=10`).

- **Auth**: Optional Bearer JWT
- **Rate Limit**: General `/api` limiter
- **Query Parameters**:
  - `region` (optional, default `"ID"`): 2-letter uppercase ISO country code (`/^[A-Z]{2}$/`)
- **Response `200 OK`**: `{ "items": [ ... ], "cached": true|false }`

### `GET /api/recommend`
Returns music recommendations based on a search seed.

- **Auth**: Optional Bearer JWT
- **Rate Limit**: General `/api` limiter
- **Query Parameters**:
  - `seed` (optional, default `"popular music Indonesia"`): string, 2–100 characters
- **Response `200 OK`**: `{ "items": [ ... ], "cached": true|false }`

### `POST /api/tracks/save`
Saves a single user-clicked track into `public.youtube_tracks` only if its `video_id` does not already exist in the database.

- **Auth**: Optional Bearer JWT
- **Rate Limit**: General `/api` limiter
- **Request Body** (`server/validators/music.validator.js`): `{ id (11-char videoId), title, channelTitle?, description?, thumbnail?, publishedAt?, viewCount?, url? }`
- **Response**: `201 Created` (`{ "saved": true, "existed": false, "videoId": "..." }`) when newly inserted, or `200 OK` (`{ "saved": false, "existed": true, "videoId": "..." }`) when already present.

### `GET /api/lyrics`
Fetches synced (LRC) and plain lyrics from LRCLIB for the currently playing track with in-memory caching (`server/services/lyrics.service.js`).

- **Auth**: Optional Bearer JWT
- **Rate Limit**: General `/api` limiter
- **Query Parameters** (`server/validators/lyrics.validator.js`):
  - `title` (required): string, 1–200 characters (YouTube noise tags like `(Official Video)` are cleaned automatically)
  - `artist` (optional): string, max 120 characters
  - `duration` (optional): positive number in seconds
- **Response `200 OK`**:
```json
{
  "found": true,
  "trackName": "Hati-Hati di Jalan",
  "artistName": "Tulus",
  "syncedLyrics": "[00:10.00] ...",
  "plainLyrics": "...",
  "instrumental": false,
  "source": "lrclib",
  "cached": false
}
```

### `POST /api/audit`
Ingests a validated client-side security or user activity audit event.

- **Auth**: Optional Bearer JWT. `actor_user_id` is derived strictly from the verified JWT (`req.user?.id || null`), never from the request body.
- **Rate Limit**: `AUDIT_RATE_LIMIT_MAX` requests per window (default 120 / 60s)
- **Request Body** (`server/validators/audit.validator.js`, max `16kb`):
  - `action` (required): one of `CLIENT_AUDIT_ACTIONS`
  - `resourceType` (required): alphanumeric/underscore/dot/hyphen string (1–50 chars)
  - `resourceId` (optional): string or `null` (max 128 chars)
  - `status` (optional, default `"success"`): `"success" | "failure" | "error"`
  - `metadata` (optional): JSON object (sensitive keys are automatically redacted)
- **Response `202 Accepted`**: `{ "accepted": true, "id": "...", "requestId": "..." }`

### `GET /api/audit/me`
Returns up to 50 recent audit events belonging exclusively to the authenticated user.

- **Auth**: Required Bearer JWT (`requireAuth`). Returns `401 AUTHENTICATION_ERROR` when missing or invalid.
- **Response `200 OK`**: `{ "items": [ ... ] }`

### `GET /api/auth/me`
Verifies the caller's Supabase Bearer JWT on the server (`supabase.auth.getUser`) and returns the authenticated user's identity.

- **Auth**: Required Bearer JWT (`requireAuth`). Returns `401 AUTHENTICATION_ERROR` when missing or invalid.
- **Response `200 OK`**: `{ "authenticated": true, "user": { "id": "...", "email": "...", "role": "authenticated" }, "requestId": "..." }`
