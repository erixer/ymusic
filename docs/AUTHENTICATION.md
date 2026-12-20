# Authentication & Authorization

MusicFlow uses **Supabase Authentication** for email/password accounts while gracefully supporting local-only usage when Supabase environment variables are not configured.

## Flows Implemented

1. **Email/Password Sign-Up** (`src/services/auth.service.js` → `signUpWithPassword`):
   - Validates email and minimum 6-character password with `authCredentialsSchema` (`src/schemas/music.schema.js`).
   - Calls `supabase.auth.signUp()` with `emailRedirectTo: window.location.origin` to support email verification.
   - Emits `auth.register` audit event (`success` or `failure`).
2. **Email/Password Sign-In** (`signInWithPassword`):
   - Validates credentials with Zod.
   - Calls `supabase.auth.signInWithPassword()`.
   - Emits `auth.login_success` or `auth.login_failure` audit event (never logging passwords or tokens).
3. **Password Reset** (`requestPasswordReset`):
   - Validates email via `passwordResetSchema`.
   - Calls `supabase.auth.resetPasswordForEmail()` with `redirectTo: window.location.origin`.
   - Emits `auth.password_reset_request` audit event and returns a non-enumerating status message.
4. **Session Tracking & Expiration** (`src/hooks/useAuth.js`):
   - Loads initial session via `supabase.auth.getSession()` and subscribes to `supabase.auth.onAuthStateChange()`.
   - Detects expired sessions on failed token refresh and emits `auth.session_expired`.
5. **Sign-Out** (`signOutUser`):
   - Calls `supabase.auth.signOut()`, clears local user state, and emits `auth.logout`.

## Backend JWT Verification

Never trust frontend authorization alone. Protected backend endpoints use `server/middleware/auth.js`:

- **`optionalAuth`**: If an `Authorization: Bearer <token>` header is present, verifies it via `supabase.auth.getUser(token)`. Rejects invalid/expired tokens with `401` and records `auth.token_invalid`.
- **`requireAuth`**: Enforces a verified `req.user` (used on `GET /api/audit/me` and any future protected backend routes). Unauthenticated requests receive `401 AUTHENTICATION_ERROR` and record `auth.unauthorized_access`.

## Authorization Model

- **Frontend (`AuthProvider` + `ProtectedRoute`)**: `src/app/providers/AuthProvider.jsx` manages session state and detects `PASSWORD_RECOVERY` links (opening `AuthModal` in `"update-password"` mode). `src/components/shared/ProtectedRoute.jsx` gates `Your Library`, `Favorites`, and `Playlists` when Supabase Auth is configured.
- **Backend (`requireAuth`)**: Protected routes (`GET /api/auth/me`, `GET /api/audit/me`) verify Bearer JWTs via `supabase.auth.getUser(token)` and derive `actor_user_id` strictly from `req.user.id` (never trusting `user_metadata` or client payloads).
- **Database (RLS)**: PostgreSQL RLS in `supabase/schema.sql` enforces strict per-user isolation using `(select auth.uid()) = user_id` on `playlists`, `playlist_tracks`, `favorites`, and `audit_logs`.
