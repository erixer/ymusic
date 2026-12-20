import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from "react";
import { supabase, hasSupabase } from "../../lib/supabase.js";
import {
  signInWithPassword,
  signInWithGoogle,
  signInWithGoogleIdToken,
  signUpWithPassword,
  resendVerificationEmail,
  requestPasswordReset,
  updateUserPassword,
  fetchUserProfile,
  updateUserProfile,
  signOutUser
} from "../../services/auth.service.js";
import { auditService } from "../../services/audit/audit.service.js";
import { AUDIT_ACTIONS, AUDIT_RESOURCES, AUDIT_STATUS } from "../../services/audit/audit.constants.js";

/** @type {import("react").Context<any>} */
const AuthContext = createContext(null);

/**
 * Provides Supabase Authentication state (Email + Google OAuth), `user_profiles` sync,
 * session lifecycle, password recovery detection, and auth actions across the React tree.
 */
export function AuthProvider({ children }) {
  const [session, setSession] = useState(null);
  const [user, setUser] = useState(null);
  const [profile, setProfile] = useState(null);
  const [loading, setLoading] = useState(Boolean(hasSupabase && supabase));
  const [isRecoveryMode, setIsRecoveryMode] = useState(false);
  const hadSessionRef = useRef(false);

  useEffect(() => {
    if (!hasSupabase || !supabase) return undefined;

    let mounted = true;
    supabase.auth.getSession().then(({ data }) => {
      if (!mounted) return;
      const currentSession = data.session || null;
      const currentUser = currentSession?.user || null;
      hadSessionRef.current = Boolean(currentUser);
      setSession(currentSession);
      setUser(currentUser);
      setLoading(false);
    });

    const { data: listener } = supabase.auth.onAuthStateChange((event, nextSession) => {
      if (!mounted) return;
      const nextUser = nextSession?.user || null;

      if (event === "SIGNED_IN" && typeof window !== "undefined") {
        const currentUrl = new URL(window.location.href);
        if (currentUrl.searchParams.has("code")) {
          currentUrl.searchParams.delete("code");
          window.history.replaceState({}, document.title, currentUrl.pathname + currentUrl.search);
        }
      }

      if (event === "PASSWORD_RECOVERY") {
        setIsRecoveryMode(true);
      }

      if (event === "TOKEN_REFRESHED" && !nextUser && hadSessionRef.current) {
        auditService.logEvent({
          action: AUDIT_ACTIONS.AUTH_SESSION_EXPIRED,
          resourceType: AUDIT_RESOURCES.SESSION,
          status: AUDIT_STATUS.FAILURE
        });
      }

      hadSessionRef.current = Boolean(nextUser);
      setSession(nextSession || null);
      setUser(nextUser);
      setLoading(false);
    });

    return () => {
      mounted = false;
      listener.subscription.unsubscribe();
    };
  }, []);

  // Load synced profile from public.user_profiles when signed in
  useEffect(() => {
    if (!user?.id) {
      return undefined;
    }
    let active = true;
    fetchUserProfile(user.id).then((row) => {
      if (active) setProfile(row);
    });
    return () => {
      active = false;
    };
  }, [user?.id]);

  const signIn = useCallback((email, password) => signInWithPassword({ email, password }), []);
  const googleSignIn = useCallback(() => signInWithGoogle(), []);
  const googleIdTokenSignIn = useCallback(
    (idToken, nonce) => signInWithGoogleIdToken(idToken, nonce),
    []
  );
  const signUp = useCallback((email, password) => signUpWithPassword({ email, password }), []);
  const resendVerification = useCallback((email) => resendVerificationEmail(email), []);
  const resetPassword = useCallback((email) => requestPasswordReset({ email }), []);
  const updatePassword = useCallback(async (newPassword) => {
    const res = await updateUserPassword(newPassword);
    if (!res.error) setIsRecoveryMode(false);
    return res;
  }, []);
  const updateProfile = useCallback(
    async (input) => {
      if (!user?.id) return { error: "Anda belum login." };
      const res = await updateUserProfile(user.id, input);
      if (res.profile) {
        setProfile(res.profile);
      }
      return res;
    },
    [user]
  );
  const signOut = useCallback(async () => {
    await signOutUser();
    setSession(null);
    setUser(null);
    setProfile(null);
    setIsRecoveryMode(false);
  }, []);
  const clearRecoveryMode = useCallback(() => setIsRecoveryMode(false), []);

  const activeProfile = user?.id ? profile : null;

  const value = useMemo(
    () => ({
      session,
      user,
      profile: activeProfile,
      loading,
      isAuthenticated: Boolean(user),
      isRecoveryMode,
      hasSupabase,
      signIn,
      signInWithGoogle: googleSignIn,
      signInWithGoogleIdToken: googleIdTokenSignIn,
      signUp,
      resendVerification,
      resetPassword,
      updatePassword,
      updateProfile,
      signOut,
      clearRecoveryMode
    }),
    [
      session,
      user,
      activeProfile,
      loading,
      isRecoveryMode,
      signIn,
      googleSignIn,
      googleIdTokenSignIn,
      signUp,
      resendVerification,
      resetPassword,
      updatePassword,
      updateProfile,
      signOut,
      clearRecoveryMode
    ]
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuthContext() {
  return useContext(AuthContext);
}
