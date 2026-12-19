# System Overview

MusicFlow is a Spotify-inspired Progressive Web Application (PWA) for discovering and playing music from YouTube.

## Core Capabilities

- **Music Discovery**: Search YouTube Music videos (`videoCategoryId=10`), browse regional trending music charts (`chart=mostPopular`, default `ID`), and explore relevance-based recommendations.
- **Official YouTube Playback**: Plays tracks via the official YouTube IFrame Player API (`src/components/YouTubePlayer.jsx`) with play/pause, replay, next, shuffle, repeat, and playback error reporting.
- **Personal Library**: Favorites, custom playlists (create, delete, add tracks), and an interactive playing queue persisted in `localStorage` (`src/lib/storage.js`) with a ready-to-connect Supabase PostgreSQL schema (`supabase/schema.sql`).
- **Authentication**: Optional Supabase email/password sign-in, sign-up with email verification redirect, password reset, and sign-out (`src/services/auth.service.js`, `src/hooks/useAuth.js`).
- **Security & Audit Foundation**: Helmet CSP headers, strict CORS allowlist, Zod input validation, rate limiting, JWT verification middleware, PostgreSQL Row Level Security (RLS), and centralized audit logging (`src/services/audit/`, `server/services/audit.service.js`).
- **Installable PWA**: Configured via `vite-plugin-pwa` in `vite.config.js` with `NetworkOnly` rules for API, Supabase, and YouTube media streams.

## Technology Stack

| Layer | Technology | Entry Point |
| --- | --- | --- |
| Frontend UI | React 18, Vite 6, `lucide-react` | `src/main.jsx`, `src/app/App.jsx` |
| Backend API | Node.js 20+, Express 4, Helmet, Zod | `server/index.js`, `server/app.js` |
| Music Catalog | YouTube Data API v3 (server-only key) | `server/services/youtube.service.js` |
| Playback | YouTube IFrame Player API | `src/components/YouTubePlayer.jsx` |
| Auth & Database | Supabase Auth & PostgreSQL (RLS) | `src/lib/supabase.js`, `supabase/schema.sql` |
| Quality & Tests | ESLint 9, Prettier, TypeScript (`checkJs`), Vitest, RTL, Supertest | `eslint.config.js`, `vitest.config.js` |

## Platform & Compliance Boundaries

- **YouTube Terms Compliance**: MusicFlow never downloads, proxies, or caches YouTube audio/video streams. The embedded YouTube player remains visible (`>= 200x200` CSS px) and user-gesture initiated.
- **Quota Conservation**: Backend responses for search, trending, and recommendations are cached in a bounded TTL memory cache (`server/services/cache.service.js`, default 5 minutes / 200 entries).
- **Privacy**: Service worker caching explicitly excludes `/api/*` and `*.supabase.co/*` (`vite.config.js`).
