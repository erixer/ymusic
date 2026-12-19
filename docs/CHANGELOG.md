# Changelog

All notable changes to MusicFlow are documented in this file using [Semantic Versioning](https://semver.org/).

## [1.2.0] - 2026-12-19

### Added
- **Live Player Timeline & Volume Controls**: Real-time playback progress (`250ms` polling from YouTube IFrame Player API), interactive seek timeline slider with `mm:ss` timestamps, volume slider, mute toggle, and two-way YouTube embed play/pause state synchronization (`src/hooks/usePlayer.js`, `src/features/music-player/PlayerBar.jsx`).
- **Spotify-Style Now Playing & Synced Lyrics**: Added `GET /api/lyrics` (`server/services/lyrics.service.js` with LRCLIB lookup, YouTube title cleaning, Zod validation, and caching), LRC parser (`src/utils/lyrics.js`), `useLyrics` hook, and responsive `NowPlayingView.jsx` with auto-scrolling synced lyrics and click-to-seek.
- **Universal Add-to-Playlist Picker**: Added persistent "Add to playlist" buttons on every `TrackCard`, `PlayerBar` (desktop & mobile), and `NowPlayingView`, backed by `AddToPlaylistModal.jsx` (multi-playlist checkmark toggle + inline create-and-add).
- **Spotify-Inspired Enhancements**: Added Recently Played ("Jump back in") section on Home, true Previous Track playback history (`previousTrack`), Playback Speed selector (`0.75x`–`1.5x`), Sleep Timer (`15m`–`60m`), Track Share/Copy Link, per-track removal inside opened playlists, and Toast feedback (`Toast.jsx`).
- **Responsive Mobile Bottom Navbar**: Replaced the mobile left sidebar with a dedicated Spotify-style bottom navigation bar (`src/components/MobileNavbar.jsx`) on mobile viewports (`<= 768px`) while keeping the left `Sidebar` on desktop/web viewports.
- **Persistent Deduplicated YouTube Catalog Database**: Added `public.youtube_tracks` and `public.youtube_query_cache` in `supabase/schema.sql` and `server/repositories/catalog.repository.js` (with automatic local persistent JSON DB fallback when `SUPABASE_SERVICE_ROLE_KEY` is not configured). Once fetched, tracks and queries are served directly from the database without calling the YouTube API again and without duplicating `video_id` entries.

## [1.1.0] - 2026-12-19

### Added
- **Documentation Suite**: Created complete `docs/` engineering documentation (18 files + `docs/ADR/`) with Mermaid architecture and ER diagrams.
- **Modular Backend Architecture (`server/`)**: Separated Express app into `config/`, `middleware/`, `validators/`, `controllers/`, `services/`, `repositories/`, `routes/`, and `utils/` with injectable `createApp()` factory.
- **Security Controls**: Added `helmet` with YouTube/Supabase-compatible CSP, strict CORS allowlist, `16kb` JSON payload cap, Zod request/query validation, Supabase JWT verification middleware (`optionalAuth`, `requireAuth`), URL/videoId sanitization, and React `ErrorBoundary`.
- **Centralized Audit System**: Implemented `src/services/audit/*`, `server/services/audit.service.js`, `server/repositories/audit.repository.js`, `POST /api/audit`, `GET /api/audit/me`, `public.audit_logs` table with immutable RLS policies, and `purge_expired_audit_logs` retention function.
- **Frontend Refactoring**: Extracted custom hooks (`useAuth`, `useLibrary`, `useMusicDiscovery`, `usePlayer`), pure services (`music.service`, `library.service`, `auth.service`), and feature components (`AuthModal` with password reset, `SearchBar`, `CreatePlaylistModal`, `PlaylistSection` with playlist delete, `PlayerBar`, `QueuePanel`).
- **PWA Security**: Added Workbox `NetworkOnly` rules for `/api/`, `*.supabase.co`, and YouTube media domains in `vite.config.js`.
- **Code Quality & Automated Testing**: Configured ESLint 9, Prettier, TypeScript `checkJs` (`jsconfig.json`), Husky, lint-staged, Vitest, React Testing Library, and Supertest with unit, component, API, and security test suites.

### Security
- Hardened `public.playlist_tracks` RLS policy in `supabase/schema.sql` to verify ownership of the parent `playlists.id`.
- Added automatic recursive redaction of passwords, tokens, API keys, and secrets across application logs and audit logs.
- Suppressed internal stack traces and raw 5xx error internals in production responses.

## [1.0.0] - 2026-12-19

### Added
- Initial MusicFlow PWA release with React + Vite, Express backend proxy for YouTube Data API v3, YouTube IFrame Player integration, LocalStorage library, and initial Supabase schema/auth UI.
