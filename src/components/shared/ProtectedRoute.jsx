import { Lock } from "lucide-react";

/**
 * Protects private user views (Your Library, Favorites, Playlists) when Supabase Auth is enabled.
 * Note: Frontend protection is for UX only; actual data authorization is enforced by
 * Supabase PostgreSQL RLS (`(select auth.uid()) = user_id`) and Express `requireAuth`.
 */
export default function ProtectedRoute({
  isAuthenticated,
  loading = false,
  requireAuth = true,
  title = "Sign in to access your library",
  description = "Your playlists and favorites are protected by your account.",
  onRequestAuth,
  children
}) {
  if (!requireAuth) {
    return children;
  }

  if (loading) {
    return (
      <div className="empty-state" role="status">
        <b>Checking session…</b>
        <span>Verifying your authentication state.</span>
      </div>
    );
  }

  if (!isAuthenticated) {
    return (
      <div className="empty-state protected-gate" role="region" aria-label="Authentication required">
        <span className="protected-lock">
          <Lock size={22} />
        </span>
        <b>{title}</b>
        <span>{description}</span>
        <button type="button" className="primary-btn small" onClick={onRequestAuth}>
          Sign in to continue
        </button>
      </div>
    );
  }

  return children;
}
