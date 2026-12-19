# Coding Standards

## Core Engineering Principles

1. **Single Responsibility**: Keep UI components focused on rendering; place state orchestration in hooks (`src/hooks/`) and pure business rules in services (`src/services/`).
2. **No API Calls in UI Components**: All HTTP requests go through `src/lib/api.js` and `src/services/`.
3. **Immutable State Updates**: Use pure functions (`src/services/library.service.js`) returning new arrays/objects instead of mutating React state.
4. **Centralized Configuration & Constants**: Avoid magic strings; use `src/constants/app.constants.js` and `server/config/env.js`.
5. **Explicit Error Handling**: Use typed `AppError` subclasses on the backend (`server/utils/errors.js`) and forward async errors via `next(err)`.
6. **Zero Dead Code**: Remove unused imports, variables, and unreachable code (enforced by ESLint `no-unused-vars`).

## Naming Conventions

| Artifact | Convention | Example |
| --- | --- | --- |
| React Components | `PascalCase.jsx` | `TrackCard.jsx`, `AuthModal.jsx` |
| Custom Hooks | `camelCase` with `use` prefix | `useLibrary.js`, `usePlayer.js` |
| Functions & Variables | `camelCase` | `toggleFavoriteTrack`, `createApp` |
| Constants | `UPPER_SNAKE_CASE` | `NAV_PAGES`, `AUDIT_ACTIONS` |
| Database Tables & Columns | `snake_case` | `playlist_tracks`, `actor_user_id` |
| API Routes | Lowercase REST nouns | `/api/search`, `/api/audit/me` |

## Automated Quality Tooling

- **ESLint 9** (`eslint.config.js`): Enforces JS + React + React Hooks rules across `src/`, `server/`, and `tests/`.
- **Prettier** (`.prettierrc`): Consistent formatting (`printWidth: 100`, double quotes, semicolons).
- **TypeScript JSDoc Checking** (`jsconfig.json`): `npm run typecheck` runs `tsc -p jsconfig.json --noEmit` with `checkJs: true`.
- **Husky & lint-staged** (`.husky/pre-commit`, `package.json`): Automatically lints and formats staged files before commit (once initialized with `git init && npm run prepare`).
- **Conventional Commits**: Prefix commits with `feat:`, `fix:`, `docs:`, `refactor:`, `security:`, `test:`, or `chore:`.
