import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from "react";
import { supabase, hasSupabase } from "../../lib/supabase.js";
import {
  signInWithPassword,
  signUpWithPassword,
  requestPasswordReset,
  updateUserPassword,
  signOutUser
} from "../../services/auth.service.js";
import { auditService } from "../../services/audit/audit.service.js";
import { AUDIT_ACTIONS, AUDIT_RESOURCES, AUDIT_STATUS } from "../../services/audit/audit.constants.js";

/** @type {import("react").Context<any>} */
const AuthContext = createContext(null);

/**
 * Provides Supabase Authentication state, session lifecycle, password recovery detection,
 * and auth actions across the entire React tree.
 */
export function AuthProvider({ children }) {
  const [session, setSession] = useState(null);
  const [user, setUser] = useState(null);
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

  const signIn = useCallback((email, password) => signInWithPassword({ email, password }), []);
  const signUp = useCallback((email, password) => signUpWithPassword({ email, password }), []);
  const resetPassword = useCallback((email) => requestPasswordReset({ email }), []);
  const updatePassword = useCallback(async (newPassword) => {
    const res = await updateUserPassword(newPassword);
    if (!res.error) setIsRecoveryMode(false);
    return res;
  }, []);
  const signOut = useCallback(async () => {
    await signOutUser();
    setSession(null);
    setUser(null);
    setIsRecoveryMode(false);
  }, []);
  const clearRecoveryMode = useCallback(() => setIsRecoveryMode(false), []);

  const value = useMemo(
    () => ({
      session,
      user,
      loading,
      isAuthenticated: Boolean(user),
      isRecoveryMode,
      hasSupabase,
      signIn,
      signUp,
      resetPassword,
      updatePassword,
      signOut,
      clearRecoveryMode
    }),
    [
      session,
      user,
      loading,
      isRecoveryMode,
      signIn,
      signUp,
      resetPassword,
      updatePassword,
      signOut,
      clearRecoveryMode
    ]
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuthContext() {
  return useContext(AuthContext);
}
