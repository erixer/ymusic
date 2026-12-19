# Changelog

All notable changes to MusicFlow are documented in this file using [Semantic Versioning](https://semver.org/).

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
