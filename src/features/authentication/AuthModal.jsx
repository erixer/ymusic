import { useState } from "react";
import { Lock, Mail, Music2, X } from "lucide-react";

export default function AuthModal({ hasSupabase, onSignIn, onSignUp, onResetPassword, onClose }) {
  const [authMode, setAuthMode] = useState("login");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [authMessage, setAuthMessage] = useState("");
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setAuthMessage("");
    setSubmitting(true);
    try {
      const result =
        authMode === "reset"
          ? await onResetPassword(email)
          : authMode === "signup"
            ? await onSignUp(email, password)
            : await onSignIn(email, password);
      setAuthMessage(result.error || result.message || "");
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
          {authMode === "login"
            ? "Welcome back"
            : authMode === "signup"
              ? "Create your account"
              : "Reset your password"}
        </h2>
        <p>
          {authMode === "reset"
            ? "Enter your email address to receive a password reset link."
            : "Sign in to sync your music library across devices."}
        </p>
        <form onSubmit={handleSubmit}>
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
          {authMode !== "reset" && (
            <label>
              <Lock size={16} />
              <input
                type="password"
                minLength={6}
                required
                placeholder="Password (min. 6 characters)"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
              />
            </label>
          )}
          <button className="primary-btn full" type="submit" disabled={submitting}>
            {authMode === "login"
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
        <button
          type="button"
          className="text-link centered"
          onClick={() => {
            setAuthMode(authMode === "login" ? "signup" : "login");
            setAuthMessage("");
          }}
        >
          {authMode === "login"
            ? "New here? Create an account"
            : "Already have an account? Sign in"}
        </button>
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
