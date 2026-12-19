import { useCallback, useEffect, useRef, useState } from "react";
import { supabase, hasSupabase } from "../lib/supabase.js";
import {
  signInWithPassword,
  signUpWithPassword,
  requestPasswordReset,
  signOutUser
} from "../services/auth.service.js";
import { auditService } from "../services/audit/audit.service.js";
import { AUDIT_ACTIONS, AUDIT_RESOURCES, AUDIT_STATUS } from "../services/audit/audit.constants.js";

/**
 * Manages Supabase authentication state, session expiration detection, and auth actions.
 */
export function useAuth() {
  const [user, setUser] = useState(null);
  const hadSessionRef = useRef(false);

  useEffect(() => {
    if (!hasSupabase || !supabase) return undefined;

    supabase.auth.getSession().then(({ data }) => {
      const currentUser = data.session?.user || null;
      hadSessionRef.current = Boolean(currentUser);
      setUser(currentUser);
    });

    const { data: listener } = supabase.auth.onAuthStateChange((event, session) => {
      const nextUser = session?.user || null;
      if (event === "TOKEN_REFRESHED" && !nextUser && hadSessionRef.current) {
        auditService.logEvent({
          action: AUDIT_ACTIONS.AUTH_SESSION_EXPIRED,
          resourceType: AUDIT_RESOURCES.SESSION,
          status: AUDIT_STATUS.FAILURE
        });
      }
      hadSessionRef.current = Boolean(nextUser);
      setUser(nextUser);
    });

    return () => {
      listener.subscription.unsubscribe();
    };
  }, []);

  const signIn = useCallback((email, password) => signInWithPassword({ email, password }), []);
  const signUp = useCallback((email, password) => signUpWithPassword({ email, password }), []);
  const resetPassword = useCallback((email) => requestPasswordReset({ email }), []);
  const signOut = useCallback(async () => {
    await signOutUser();
    setUser(null);
  }, []);

  return { user, hasSupabase, signIn, signUp, resetPassword, signOut };
}
