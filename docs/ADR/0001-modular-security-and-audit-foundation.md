# ADR-0001: Modular Security, Validation, and Audit Foundation

- **Date**: 2026-12-19
- **Status**: Accepted

## Context

MusicFlow v1.0.0 was structured as two monolithic files (`src/App.jsx` and `server/index.js`) without automated tests, linting, schema validation, security headers, or audit trails. Scaling features safely required a clean separation of concerns, verifiable security controls, and an immutable audit system while preserving all existing user-facing behavior.

## Decision

1. **Dependency-Injectable Express App (`server/app.js`)**: Extract the Express application factory from `server/index.js` and organize routes, controllers, services, repositories, validators, and middleware into dedicated modules so Supertest can test all HTTP and security paths deterministically without binding a network port.
2. **Zod Input Validation**: Validate all backend query/body payloads (`server/validators/`) and frontend user inputs (`src/schemas/music.schema.js`) using Zod.
3. **Defense-in-Depth Security**: Enforce Helmet CSP, strict CORS allowlists, `16kb` JSON payload limits, Supabase JWT verification (`server/middleware/auth.js`), hardened PostgreSQL RLS (including parent-playlist ownership verification on `playlist_tracks`), and Workbox `NetworkOnly` rules for `/api/`, Supabase, and YouTube media streams.
4. **Centralized Audit System**: Introduce `src/services/audit/*`, `server/services/audit.service.js`, `POST /api/audit`, `GET /api/audit/me`, and an append-only `public.audit_logs` table with automatic sensitive-key redaction and log-stream separation (`application` vs `security_audit`).
5. **Incremental Frontend Refactoring**: Extract hooks (`useAuth`, `useLibrary`, `useMusicDiscovery`, `usePlayer`), pure services, and feature components while re-exporting `src/app/App.jsx` from `src/App.jsx` for full backward compatibility.

## Alternatives Considered

- **Full TypeScript rewrite**: Rejected to avoid disruptive churn on an existing JS/JSX codebase; instead enabled `tsc -p jsconfig.json --noEmit` (`checkJs: true`) with JSDoc types for zero-friction type safety.
- **Direct browser-to-Supabase audit writes only**: Rejected because unauthenticated events (e.g., failed login attempts, rate-limited requests, server errors) and IP/request-ID correlation require a server-side audit pipeline.

## Consequences

- Every API route, security policy, and business service is now independently testable via Vitest, React Testing Library, and Supertest.
- New features must follow the 8-step development workflow and pass `lint`, `typecheck`, `test`, and `build` quality gates.
- Future cloud-sync integration can swap LocalStorage persistence inside `useLibrary` with Supabase repositories without rewriting UI components.
