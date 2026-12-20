import { useEffect, useRef, useState } from "react";
import { Lock, Mail, Music2, X } from "lucide-react";
import {
  googleClientId as configuredGoogleClientId,
  generateGoogleNoncePair,
  loadGoogleIdentityScript
} from "../../lib/googleIdentity.js";

export default function AuthModal({
  hasSupabase,
  initialMode = "login",
  googleClientId = configuredGoogleClientId,
  onSignIn,
  onSignInWithGoogle,
  onSignInWithGoogleIdToken,
  onSignUp,
  onResendVerification,
  onResetPassword,
  onUpdatePassword,
  onClose
}) {
  const [authMode, setAuthMode] = useState(initialMode);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [authMessage, setAuthMessage] = useState("");
  const [needsVerification, setNeedsVerification] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [gisFailed, setGisFailed] = useState(false);
  const googleBtnContainerRef = useRef(null);

  const showGoogleSection =
    authMode !== "update-password" &&
    authMode !== "reset" &&
    Boolean(onSignInWithGoogle || onSignInWithGoogleIdToken);
  const useGisButton = Boolean(
    showGoogleSection && googleClientId && onSignInWithGoogleIdToken && !gisFailed
  );

  useEffect(() => {
    if (!useGisButton || !googleBtnContainerRef.current) return undefined;

    let cancelled = false;
    const container = googleBtnContainerRef.current;

    async function mountGisButton() {
      try {
        const [googleId, { rawNonce, hashedNonce }] = await Promise.all([
          loadGoogleIdentityScript(),
          generateGoogleNoncePair()
        ]);
        if (cancelled || !container) return;

        googleId.initialize({
          client_id: googleClientId,
          nonce: hashedNonce,
          ux_mode: "popup",
          context: authMode === "signup" ? "signup" : "signin",
          callback: async (response) => {
            if (cancelled) return;
            if (!response?.credential) {
              setAuthMessage("Login Google dibatalkan atau token tidak diterima.");
              return;
            }
            setAuthMessage("");
            setSubmitting(true);
            try {
              const res = await onSignInWithGoogleIdToken(response.credential, rawNonce);
              if (res?.error) {
                setAuthMessage(res.error);
              } else {
                onClose?.();
              }
            } finally {
              setSubmitting(false);
            }
          }
        });

        container.innerHTML = "";
        googleId.renderButton(container, {
          theme: "filled_black",
          size: "large",
          shape: "rectangular",
          width: Math.min(340, container.offsetWidth || 320),
          text: authMode === "signup" ? "signup_with" : "continue_with"
        });
      } catch {
        if (!cancelled) {
          setGisFailed(true);
        }
      }
    }

    mountGisButton();

    return () => {
      cancelled = true;
    };
  }, [useGisButton, googleClientId, authMode, onSignInWithGoogleIdToken, onClose]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setAuthMessage("");
    setSubmitting(true);
    try {
      const result =
        authMode === "update-password"
          ? await onUpdatePassword?.(password)
          : authMode === "reset"
            ? await onResetPassword(email)
            : authMode === "signup"
              ? await onSignUp(email, password)
              : await onSignIn(email, password);
      setAuthMessage(result?.error || result?.message || "");
      setNeedsVerification(Boolean(result?.requiresVerification));
      if (authMode === "login" && result && !result.error) {
        onClose?.();
      }
    } finally {
      setSubmitting(false);
    }
  };

  const handleGoogleLogin = async () => {
    if (!onSignInWithGoogle) return;
    setAuthMessage("");
    setSubmitting(true);
    try {
      const res = await onSignInWithGoogle();
      if (res?.error || res?.message) {
        setAuthMessage(res.error || res.message);
      }
    } finally {
      setSubmitting(false);
    }
  };

  const handleResend = async () => {
    if (!onResendVerification || !email) return;
    setSubmitting(true);
    try {
      const res = await onResendVerification(email);
      setAuthMessage(res?.error || res?.message || "");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div className="modal" onClick={(e) => e.stopPropagation()} role="dialog" aria-modal="true">
        <button type="button" className="modal-close" onClick={onClose} aria-label="Close dialog">
          <X />
        </button>
        <div className="modal-logo">
          <Music2 />
        </div>
        <h2>
          {authMode === "update-password"
            ? "Set new password"
            : authMode === "login"
              ? "Welcome back"
              : authMode === "signup"
                ? "Create your account"
                : "Reset your password"}
        </h2>
        <p>
          {authMode === "update-password"
            ? "Choose a new password for your YMusic account."
            : authMode === "reset"
              ? "Enter your email address to receive a password reset link."
              : "Sign in with Google or email to sync your music library across devices."}
        </p>

        {showGoogleSection && (
          <>
            {useGisButton ? (
              <div
                ref={googleBtnContainerRef}
                className="google-gis-slot"
                data-testid="google-gis-button"
              />
            ) : (
              onSignInWithGoogle && (
                <button
                  type="button"
                  className="google-btn"
                  onClick={handleGoogleLogin}
                  disabled={submitting}
                >
                  <span className="google-g" aria-hidden="true">
                    G
                  </span>
                  Continue with Google
                </button>
              )
            )}
            <div className="auth-divider">
              <span>or continue with email</span>
            </div>
          </>
        )}

        <form onSubmit={handleSubmit}>
          {authMode !== "update-password" && (
            <label>
              <Mail size={16} />
              <input
                type="email"
                required
                placeholder="Email address"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
              />
            </label>
          )}
          {authMode !== "reset" && (
            <label>
              <Lock size={16} />
              <input
                type="password"
                minLength={6}
                required
                placeholder={
                  authMode === "update-password"
                    ? "New password (min. 6 characters)"
                    : "Password (min. 6 characters)"
                }
                value={password}
                onChange={(e) => setPassword(e.target.value)}
              />
            </label>
          )}
          <button className="primary-btn full" type="submit" disabled={submitting}>
            {authMode === "update-password"
              ? "Update password"
              : authMode === "login"
                ? "Sign in"
                : authMode === "signup"
                  ? "Create account"
                  : "Send reset link"}
          </button>
        </form>

        {authMessage && (
          <div className="auth-message" role="status">
            {authMessage}
          </div>
        )}

        {needsVerification && onResendVerification && (
          <button
            type="button"
            className="text-link centered"
            onClick={handleResend}
            disabled={submitting}
          >
            Resend verification email
          </button>
        )}

        {authMode !== "update-password" && (
          <button
            type="button"
            className="text-link centered"
            onClick={() => {
              setAuthMode(authMode === "login" ? "signup" : "login");
              setAuthMessage("");
              setNeedsVerification(false);
            }}
          >
            {authMode === "login"
              ? "New here? Create an account"
              : "Already have an account? Sign in"}
          </button>
        )}
        {authMode === "login" && (
          <button
            type="button"
            className="text-link centered"
            onClick={() => {
              setAuthMode("reset");
              setAuthMessage("");
            }}
          >
            Forgot password?
          </button>
        )}
        {!hasSupabase && (
          <small className="muted center">
            Demo mode: configure Supabase to enable real accounts.
          </small>
        )}
      </div>
    </div>
  );
}
