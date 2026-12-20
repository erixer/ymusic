import { useState } from "react";
import { CheckCircle2, LogOut, Sparkles, User, X } from "lucide-react";
import { MUSIC_GENRES } from "../../constants/app.constants.js";
import UserAvatar from "../../components/shared/UserAvatar.jsx";

/**
 * Logged-in user profile modal allowing display name update, HTTPS avatar update,
 * preferred music genre selection (for personalized recommendations), and logout.
 */
export default function ProfileModal({ user, profile, onUpdateProfile, onSignOut, onClose }) {
  const initialName =
    profile?.full_name || user?.user_metadata?.full_name || user?.email?.split("@")[0] || "";
  const initialAvatar = profile?.avatar_url || user?.user_metadata?.avatar_url || "";
  const initialGenres = Array.isArray(profile?.favorite_genres) ? profile.favorite_genres : [];

  const [fullName, setFullName] = useState(initialName);
  const [avatarUrl, setAvatarUrl] = useState(initialAvatar);
  const [selectedGenres, setSelectedGenres] = useState(initialGenres);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState("");

  const providerLabel = profile?.auth_provider === "google" ? "Google Account" : "Email Account";
  const isVerified = Boolean(profile?.email_verified || user?.email_confirmed_at);

  const toggleGenre = (genre) => {
    setSelectedGenres((prev) =>
      prev.includes(genre) ? prev.filter((g) => g !== genre) : [...prev, genre]
    );
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setMessage("");
    setSaving(true);
    try {
      const res = await onUpdateProfile({
        fullName,
        avatarUrl,
        favoriteGenres: selectedGenres
      });
      setMessage(res?.error || res?.message || "Profil diperbarui.");
    } finally {
      setSaving(false);
    }
  };

  const handleLogout = async () => {
    await onSignOut();
    onClose();
  };

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div
        className="modal profile-modal"
        onClick={(e) => e.stopPropagation()}
        role="dialog"
        aria-modal="true"
        aria-label="User profile settings"
      >
        <button type="button" className="modal-close" onClick={onClose} aria-label="Close dialog">
          <X />
        </button>

        <div className="profile-header">
          <div className="avatar profile-avatar-lg">
            <UserAvatar src={avatarUrl} name={fullName || user?.email || "U"} />
          </div>
          <div className="profile-header-info">
            <h2>{fullName || "MusicFlow Listener"}</h2>
            <small>{user?.email}</small>
            <div className="profile-badges">
              <span className="profile-badge">{providerLabel}</span>
              {isVerified && (
                <span className="profile-badge verified">
                  <CheckCircle2 size={11} /> Verified
                </span>
              )}
            </div>
          </div>
        </div>

        <form onSubmit={handleSubmit}>
          <label>
            <User size={15} />
            <input
              type="text"
              required
              maxLength={80}
              placeholder="Display name"
              aria-label="Display name"
              value={fullName}
              onChange={(e) => setFullName(e.target.value)}
            />
          </label>

          <label>
            <Sparkles size={15} />
            <input
              type="url"
              placeholder="Avatar URL (https://...)"
              aria-label="Avatar URL"
              value={avatarUrl}
              onChange={(e) => setAvatarUrl(e.target.value)}
            />
          </label>

          <div className="genre-picker-block">
            <span className="eyebrow">PREFERRED MUSIC GENRES</span>
            <div className="genre-chips" role="group" aria-label="Preferred music genres">
              {MUSIC_GENRES.map((genre) => {
                const active = selectedGenres.includes(genre);
                return (
                  <button
                    key={genre}
                    type="button"
                    className={active ? "genre-chip active" : "genre-chip"}
                    onClick={() => toggleGenre(genre)}
                    aria-pressed={active}
                  >
                    {genre}
                  </button>
                );
              })}
            </div>
          </div>

          <button className="primary-btn full" type="submit" disabled={saving}>
            {saving ? "Saving..." : "Save Profile & Genres"}
          </button>
        </form>

        {message && (
          <div className="auth-message" role="status">
            {message}
          </div>
        )}

        <button type="button" className="logout-btn-full" onClick={handleLogout}>
          <LogOut size={15} /> Sign out
        </button>
      </div>
    </div>
  );
}
