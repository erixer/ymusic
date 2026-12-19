# Security Architecture & Threat Model

This document describes MusicFlow's verified defense-in-depth controls as implemented in `server/`, `src/`, `vite.config.js`, and `supabase/schema.sql`.

## 1. Threat Model

| Threat | Attack Vector | Mitigation Implemented |
| --- | --- | --- |
| API key theft & quota exhaustion | Exposing `YOUTUBE_API_KEY` in frontend bundle or unrestricted `/api` access | Key is server-only (`server/config/env.js`), never `VITE_`-prefixed; rate limiting (`server/middleware/rateLimiter.js`) + bounded TTL cache (`server/services/cache.service.js`). |
| Cross-user data access (IDOR) | Reading/modifying another user's playlists, tracks, favorites, or audit logs | PostgreSQL RLS (`supabase/schema.sql`), parent-playlist ownership `EXISTS` check on `playlist_tracks`, and backend JWT verification (`server/middleware/auth.js`) deriving `actor_user_id` strictly from `req.user.id`. |
| Audit log tampering / secret leakage | Users deleting audit trails or logging passwords/tokens in metadata | No `UPDATE`/`DELETE` RLS policies on `audit_logs`; recursive sensitive-key redaction in `server/utils/sanitize.js` and `src/utils/sanitize.js`. |
| XSS & malicious URL injection | Untrusted thumbnail URLs (`javascript:`) or injected scripts | React auto-escaping, `toSafeExternalUrl()` / `sanitizeExternalUrl()` (`https:` only), Helmet CSP (`server/middleware/security.js`), and `isValidVideoId()` validation before mounting YouTube IFrame. |
| Injection & malformed payloads | Oversized JSON bodies, SQL/NoSQL injection payloads, invalid query params | Strict Zod validation (`server/validators/*`, `src/schemas/music.schema.js`), parameterized Supabase SDK queries, `express.json({ limit: "16kb" })`. |
| CSRF & Cross-origin abuse | Unauthorized browser origins calling `/api` | Explicit CORS allowlist (`createCorsMiddleware`), Bearer token authentication (not cookie-based ambient auth), and `frame-ancestors 'self'`. |
| Private data leakage in PWA cache | Service worker caching `/api/` or Supabase responses | Explicit `NetworkOnly` Workbox rules for `/api/`, `*.supabase.co`, and YouTube media domains in `vite.config.js`. |
| Information disclosure via errors | Returning stack traces or raw upstream error internals | Centralized `server/middleware/errorHandler.js` omits stack traces and masks 5xx error messages in production. |

## 2. Security Architecture

- **HTTP Headers (`server/middleware/security.js`)**: Helmet sets `Content-Security-Policy` (allowing only `'self'`, YouTube IFrame/thumbnail origins, and configured Supabase origin), `X-Content-Type-Options: nosniff`, `Referrer-Policy: strict-origin-when-cross-origin`, and disables `X-Powered-By`.
- **CORS**: Only origins listed in `CLIENT_ORIGIN` (comma-separated) are allowed; unlisted browser origins receive `403 AUTHORIZATION_ERROR`.
- **Rate Limiting**: General `/api` routes default to 50 req/min; `/api/audit` defaults to 120 req/min.
- **Input Validation**: All query parameters and JSON bodies are validated with Zod before reaching controllers.
- **Error Boundaries**: `src/components/shared/ErrorBoundary.jsx` catches unhandled React UI errors and emits sanitized `system.exception` audit events.

## 3. Authentication & Authorization Model

- Authentication is handled by Supabase Auth (`src/services/auth.service.js`).
- Backend protected endpoints (`GET /api/audit/me`) verify Bearer JWTs via `supabase.auth.getUser(token)` (`server/middleware/auth.js`).
- Database access is governed by PostgreSQL RLS (`supabase/schema.sql`).

## 4. Secret Management

- `.env` and `.env.local` are excluded in `.gitignore`.
- **Server-only secrets**: `YOUTUBE_API_KEY`, `SUPABASE_SERVICE_ROLE_KEY`. Never prefix with `VITE_`.
- **Client-safe values**: `VITE_SUPABASE_URL`, `VITE_SUPABASE_ANON_KEY` (protected by Supabase RLS).
- Rotate `YOUTUBE_API_KEY` and `SUPABASE_SERVICE_ROLE_KEY` immediately if accidental exposure is suspected.

## 5. Incident Response Procedure

1. **Detect & Triage**: Review `security_audit` JSON logs (`server/utils/logger.js`) and `public.audit_logs` by `requestId` and `actor_user_id`.
2. **Contain**: Revoke/rotate compromised API keys in Google Cloud Console or Supabase Dashboard; restrict `CLIENT_ORIGIN` or tighten `RATE_LIMIT_MAX`.
3. **Eradicate & Recover**: Patch the root cause, verify with security tests (`tests/security/security.test.js`), and redeploy.
4. **Post-Incident**: Document the incident, root cause, and preventive controls in an ADR or `CHANGELOG.md`.

## 6. Security Verification Checklist

- [ ] `YOUTUBE_API_KEY` is absent from `src/` and `dist/` build output.
- [ ] `SUPABASE_SERVICE_ROLE_KEY` is never referenced in `src/`.
- [ ] `npm run lint`, `npm run typecheck`, `npm test`, and `npm run build` all pass.
- [ ] `npm audit` reviewed for actionable high/critical vulnerabilities.
- [ ] `supabase/schema.sql` RLS policies applied in Supabase project.
- [ ] `CLIENT_ORIGIN` set to exact production origin(s) before deployment.
