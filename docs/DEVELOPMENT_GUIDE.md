# Development Guide

## Prerequisites

- Node.js `>= 20.0.0` (LTS recommended)
- npm `>= 10`
- YouTube Data API v3 key (for live music discovery)
- Optional: Supabase project (for authentication and PostgreSQL persistence)

## Quick Start

```bash
npm install
cp .env.example .env
# Edit .env and add YOUTUBE_API_KEY (and optional Supabase keys)
npm run dev
```

- Frontend: `http://localhost:5173`
- Backend API health: `http://localhost:8787/api/health`

## Available Scripts

| Command | Description |
| --- | --- |
| `npm run dev` | Runs Express API (`--watch`) and Vite dev server concurrently |
| `npm run build` | Builds production PWA bundle into `dist/` |
| `npm start` | Starts Express API server (`server/index.js`) |
| `npm run lint` | Runs ESLint across `src/`, `server/`, and `tests/` |
| `npm run format` | Formats repository files with Prettier |
| `npm run typecheck` | Runs TypeScript `checkJs` verification via `jsconfig.json` |
| `npm test` | Executes Vitest unit, component, API, and security suites |
| `npm run test:coverage` | Runs tests with V8 coverage report |

## Standardized 8-Step Feature Development Workflow

Every new feature or architectural change must follow this process:

1. **Requirements**: Define user need, business rules, and technical dependencies.
2. **Impact Analysis**: Identify affected modules, database tables, API contracts, security implications, and backward compatibility risks.
3. **Design**: Document data structures, Zod schemas, API contracts, and component boundaries (add an ADR in `docs/ADR/` for major decisions).
4. **Implementation**: Follow [CODING_STANDARDS.md](./CODING_STANDARDS.md); reuse existing services and hooks; preserve working behavior.
5. **Testing**: Add unit, component, API, and security tests as appropriate.
6. **Documentation**: Update affected docs (`API_DOCUMENTATION.md`, `DATABASE_SCHEMA.md`, `ARCHITECTURE.md`, `CHANGELOG.md`).
7. **Review**: Verify code quality, security posture, performance, and backward compatibility.
8. **Release**: Bump Semantic Version, update `CHANGELOG.md`, and run the full quality gate.

## Mandatory Quality Gate

Before merging or releasing:

```bash
npm run lint && npm run typecheck && npm test && npm run build
```

All four checks must pass with zero errors and no secrets staged in git.
