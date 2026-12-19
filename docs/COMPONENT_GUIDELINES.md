# Component Guidelines

## Component Categories

- **App Shell** (`src/app/App.jsx`): Composes layout, hooks, and feature modules.
- **Feature Components** (`src/features/<feature>/`): Domain-specific interactive UI (`AuthModal`, `SearchBar`, `CreatePlaylistModal`, `PlaylistSection`, `PlayerBar`, `QueuePanel`).
- **Shared & Base Components** (`src/components/`): Reusable presentational or infrastructure components (`Sidebar`, `TrackCard`, `YouTubePlayer`, `shared/TrackGrid`, `shared/ErrorBoundary`).

## Best Practices

1. **Button Types**: Always specify `type="button"` on non-submit buttons inside forms or interactive cards to prevent unintended form submissions.
2. **Accessibility**: Provide `aria-label` on icon-only buttons, `role="dialog" aria-modal="true"` on modals, `role="search"` on search forms, and `role="alert"` on error banners.
3. **Safe External URLs**: Pass external thumbnail URLs through `toSafeExternalUrl()` (`src/utils/sanitize.js`) before rendering `<img src={...} />`.
4. **YouTube Player Compliance**: `YouTubePlayer.jsx` validates `track.id` via `isValidVideoId()` before loading the IFrame API, handles `onError` gracefully, and preserves the visible dock (`>= 200x200` CSS px).
5. **Error Resilience**: Keep the root `<App />` wrapped in `<ErrorBoundary>` (`src/main.jsx`) so render errors degrade safely and emit a `system.exception` audit event.
