# Feature Roadmap

## Completed (v1.1.0 — Engineering Foundation)
- Modular frontend & backend architecture
- Defense-in-depth API, Auth, PWA, and PostgreSQL RLS security
- Centralized client + server + database audit logging
- ESLint, Prettier, JSDoc typechecking, Vitest, RTL, and Supertest suites
- Comprehensive technical documentation & ADR workflow

## Short-Term (v1.2.0)
- **Cloud Library Sync**: Connect `useLibrary` to Supabase `playlists`, `playlist_tracks`, and `favorites` tables when authenticated, with local-to-cloud migration.
- **Search Pagination**: Expose `nextPageToken` "Load more" button in the Search view.
- **Playlist Management**: Add track removal from playlists and playlist selector dropdown on `TrackCard`.

## Medium-Term (v1.3.0)
- **Enhanced Playback Controls**: Wire volume slider and seek/progress bar to YouTube IFrame Player API methods (`setVolume`, `getCurrentTime`, `getDuration`, `seekTo`).
- **Music-Only Filtering**: Improve ranking/filtering for official audio/music channels and add a "Hide track" user preference.
- **CI/CD Pipeline**: Add GitHub Actions workflow running `lint`, `typecheck`, `test`, `build`, and `npm audit`.

## Long-Term (v2.0.0)
- **Multi-Device Queue Sync & Listening History**
- **Collaborative & Shareable Playlists** (with explicit opt-in visibility policies)
- **Observability Dashboard** for aggregated `security_audit` and application metrics
