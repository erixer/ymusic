import { useAuthContext } from "../app/providers/AuthProvider.jsx";
import { hasSupabase } from "../lib/supabase.js";
import {
  signInWithPassword,
  signUpWithPassword,
  requestPasswordReset,
  updateUserPassword,
  signOutUser
} from "../services/auth.service.js";

/**
 * Returns authentication state and actions from AuthProvider.
 */
export function useAuth() {
  const ctx = useAuthContext();
  if (ctx) return ctx;

  // Fallback when invoked outside AuthProvider (e.g., isolated tests)
  return {
    session: null,
    user: null,
    loading: false,
    isAuthenticated: false,
    isRecoveryMode: false,
    hasSupabase,
    signIn: (email, password) => signInWithPassword({ email, password }),
    signUp: (email, password) => signUpWithPassword({ email, password }),
    resetPassword: (email) => requestPasswordReset({ email }),
    updatePassword: (newPassword) => updateUserPassword(newPassword),
    signOut: () => signOutUser(),
    clearRecoveryMode: () => {}
  };
}
