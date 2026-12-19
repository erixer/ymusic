# Audit Logging System

MusicFlow provides a centralized, non-blocking audit system spanning the frontend (`src/services/audit/`), backend (`server/services/audit.service.js`, `server/repositories/audit.repository.js`), and Supabase PostgreSQL (`public.audit_logs`).

## Design Principles

1. **Centralized Services**: UI components and hooks call `auditService.logEvent(...)` (`src/services/audit/audit.service.js`); backend controllers and middlewares call `auditService.record(...)` (`server/services/audit.service.js`).
2. **Log Stream Separation**: Application logs emit with `"stream": "application"`, while security audit logs emit with `"stream": "security_audit"` (`server/utils/logger.js`).
3. **Correlation IDs**: Every request carries an `X-Request-Id` UUID (`server/middleware/requestContext.js`, `src/services/audit/audit.repository.js`) stored in `metadata.requestId`.
4. **UTC Timestamps**: All timestamps use `new Date().toISOString()` (UTC) and PostgreSQL `timestamptz`.
5. **Sensitive Data Redaction**: Both client (`src/utils/sanitize.js`) and server (`server/utils/sanitize.js`) recursively redact any key matching `password`, `token`, `secret`, `api_key`, `authorization`, `cookie`, `credential`, `service_role`, or `private_key`.
6. **Immutability**: `public.audit_logs` RLS allows authenticated users only `SELECT` and `INSERT` for their own `actor_user_id`; `UPDATE` and `DELETE` are prohibited.

## Audit Event Catalog

| Category | Action | Resource Type | Emitted By |
| --- | --- | --- | --- |
| Authentication | `auth.login_success` | `auth` | `src/services/auth.service.js` |
| Authentication | `auth.login_failure` | `auth` | `src/services/auth.service.js` |
| Authentication | `auth.logout` | `session` | `src/services/auth.service.js` |
| Authentication | `auth.register` | `auth` | `src/services/auth.service.js` |
| Authentication | `auth.password_reset_request` | `auth` | `src/services/auth.service.js` |
| Authentication | `auth.session_expired` | `session` | `src/hooks/useAuth.js` |
| Authentication | `auth.token_invalid` | `session` | `server/middleware/auth.js` |
| Authentication | `auth.unauthorized_access` | `api` | `server/middleware/auth.js` |
| User Activity | `music.search` | `youtube_catalog` | `server/controllers/music.controller.js` |
| User Activity | `playlist.create` | `playlist` | `src/hooks/useLibrary.js` |
| User Activity | `playlist.delete` | `playlist` | `src/hooks/useLibrary.js` |
| User Activity | `playlist.track_add` | `playlist` | `src/hooks/useLibrary.js` |
| User Activity | `playlist.track_remove` | `playlist` | `src/hooks/useLibrary.js` |
| User Activity | `favorite.add` / `favorite.remove` | `favorite` | `src/hooks/useLibrary.js` |
| User Activity | `queue.modify` | `queue` | `src/hooks/useLibrary.js` |
| System | `system.api_error` | `api` | `server/middleware/errorHandler.js` |
| System | `system.exception` | `application` | `src/components/shared/ErrorBoundary.jsx` |

## Retention Policy

`supabase/schema.sql` defines `public.purge_expired_audit_logs(retention_days integer default 90)` with a 30-day minimum floor. Schedule it via Supabase `pg_cron` or an administrative job using the service role.
