# System Architecture

MusicFlow follows a layered, modular architecture separating UI presentation, React state hooks, pure business services, backend HTTP controllers/validators, external API integrations, and database security policies.

## High-Level System Architecture

```mermaid
flowchart LR
  subgraph Client["Frontend PWA (React + Vite)"]
    UI["App & Feature Components\nsrc/app/App.jsx, src/features/*"]
    Hooks["Custom Hooks\nuseAuth, useLibrary, useMusicDiscovery, usePlayer"]
    Services["Frontend Services\nmusic.service, library.service, auth.service"]
    AuditFE["Audit Service\nsrc/services/audit/*"]
    Local["LocalStorage\nsrc/lib/storage.js"]
    YTPlayer["YouTubePlayer\nsrc/components/YouTubePlayer.jsx"]
  end

  subgraph Backend["Backend API (Express — server/)"]
    MW["Security, CORS, Context, RateLimit, Auth, Zod"]
    MusicCtrl["Music Controller\nserver/controllers/music.controller.js"]
    AuditCtrl["Audit Controller\nserver/controllers/audit.controller.js"]
    YTService["YouTubeService + CacheService"]
    AuditBE["AuditService + AuditRepository"]
  end

  subgraph External["External & Managed Services"]
    YTData["YouTube Data API v3\n(Server-only API Key)"]
    YTIFrame["YouTube IFrame Player API\n(Browser Embed)"]
    SupaAuth["Supabase Auth"]
    SupaDB["Supabase PostgreSQL\n(RLS Enforced)"]
  end

  UI --> Hooks
  Hooks --> Services
  Hooks --> Local
  Hooks --> AuditFE
  UI --> YTPlayer

  Services -->|"/api/search, /trending, /recommend"| MW
  AuditFE -->|"POST /api/audit"| MW
  MW --> MusicCtrl --> YTService --> YTData
  MW --> AuditCtrl --> AuditBE --> SupaDB
  MW -.->|"JWT Verify"| SupaAuth

  Services -->|"Sign in / Sign up / Reset"| SupaAuth
  SupaAuth --> SupaDB
  YTPlayer -->|"Official Embed"| YTIFrame
```

## Request Lifecycle (Backend)

```mermaid
sequenceDiagram
  participant Browser
  participant Context as requestContext
  participant Sec as Helmet & CORS
  participant RL as RateLimiter
  participant Auth as optionalAuth / requireAuth
  participant Val as Zod validate()
  participant Ctrl as Controller
  participant Svc as Service / Cache
  participant Err as errorHandler

  Browser->>Context: HTTP Request
  Context->>Sec: Attach req.context.requestId & X-Request-Id
  Sec->>RL: Apply CSP, security headers, origin allowlist
  RL->>Auth: Check rate limit window
  Auth->>Val: Verify Bearer JWT (if present / required)
  Val->>Ctrl: Validate query/body/params via Zod
  Ctrl->>Svc: Execute YouTubeService or AuditService
  Svc-->>Browser: JSON Response + X-Request-Id
  Ctrl-->>Err: Forward errors via next(err)
  Err-->>Browser: Safe JSON error (no stack trace in prod)
```

## Repository Module Structure

### Frontend (`src/`)
- `src/app/App.jsx`: Root application shell composing hooks and feature components.
- `src/features/authentication/AuthModal.jsx`: Login, sign-up, and password reset modal.
- `src/features/music-search/SearchBar.jsx`: Search form component.
- `src/features/playlists/`: `CreatePlaylistModal.jsx` and `PlaylistSection.jsx`.
- `src/features/music-player/`: `PlayerBar.jsx` and `QueuePanel.jsx`.
- `src/components/`: `Sidebar.jsx`, `TrackCard.jsx`, `YouTubePlayer.jsx`, `shared/TrackGrid.jsx`, `shared/ErrorBoundary.jsx`.
- `src/hooks/`: `useAuth.js`, `useLibrary.js`, `useMusicDiscovery.js`, `usePlayer.js`.
- `src/services/`: `music.service.js`, `library.service.js`, `auth.service.js`, `audit/*`.
- `src/lib/`: `api.js`, `storage.js`, `supabase.js`.
- `src/schemas/music.schema.js`, `src/utils/sanitize.js`, `src/constants/app.constants.js`, `src/types/music.types.js`.

### Backend (`server/`)
- `server/index.js`: Process bootstrap and graceful shutdown (`SIGINT`, `SIGTERM`).
- `server/app.js`: Dependency-injectable `createApp()` factory for runtime and Supertest.
- `server/config/env.js`: Zod-validated environment configuration.
- `server/middleware/`: `requestContext.js`, `requestLogger.js`, `security.js`, `rateLimiter.js`, `auth.js`, `validate.js`, `errorHandler.js`.
- `server/routes/`: `index.js`, `music.routes.js`, `audit.routes.js`, `health.routes.js`.
- `server/controllers/`: `music.controller.js`, `audit.controller.js`, `health.controller.js`.
- `server/services/`: `youtube.service.js`, `cache.service.js`, `audit.service.js`.
- `server/repositories/audit.repository.js`: Supabase persistence + bounded memory fallback.
- `server/validators/`: `music.validator.js`, `audit.validator.js`.
- `server/utils/`: `errors.js`, `logger.js`, `sanitize.js`.
