import { useAuthContext } from "../app/providers/AuthProvider.jsx";
import { hasSupabase } from "../lib/supabase.js";
import {
  signInWithPassword,
  signInWithGoogle,
  signInWithGoogleIdToken,
  signUpWithPassword,
  resendVerificationEmail,
  requestPasswordReset,
  updateUserPassword,
  signOutUser
} from "../services/auth.service.js";

/**
 * Returns authentication state, user profile, and actions from AuthProvider.
 */
export function useAuth() {
  const ctx = useAuthContext();
  if (ctx) return ctx;

  return {
    session: null,
    user: null,
    profile: null,
    loading: false,
    isAuthenticated: false,
    isRecoveryMode: false,
    hasSupabase,
    signIn: (email, password) => signInWithPassword({ email, password }),
    signInWithGoogle: () => signInWithGoogle(),
    signInWithGoogleIdToken: (idToken, nonce) => signInWithGoogleIdToken(idToken, nonce),
    signUp: (email, password) => signUpWithPassword({ email, password }),
    resendVerification: (email) => resendVerificationEmail(email),
    resetPassword: (email) => requestPasswordReset({ email }),
    updatePassword: (newPassword) => updateUserPassword(newPassword),
    updateProfile: async () => ({ error: "Supabase belum dikonfigurasi." }),
    signOut: () => signOutUser(),
    clearRecoveryMode: () => {}
  };
}
