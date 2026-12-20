import { Home, Search, TrendingUp, Library, Heart, ListMusic, LogIn, Music2 } from "lucide-react";
import UserAvatar from "./shared/UserAvatar.jsx";

/** @type {Array<[string, import("lucide-react").LucideIcon]>} */
const nav = [
  ["Home", Home],
  ["Search", Search],
  ["Trending", TrendingUp],
  ["Your Library", Library],
  ["Favorites", Heart],
  ["Playlists", ListMusic]
];

export default function Sidebar({ page, setPage, user, profile = null, onAuth }) {
  const displayName =
    profile?.full_name || user?.user_metadata?.full_name || user?.email?.split("@")[0] || "Sign in";
  const avatarUrl = profile?.avatar_url || user?.user_metadata?.avatar_url || "";
  const subtitle = user
    ? profile?.favorite_genres?.length
      ? profile.favorite_genres.slice(0, 2).join(" · ")
      : "Edit profile & genres"
    : "Sync your library";

  return (
    <aside className="sidebar">
      <div className="brand">
        <span className="brand-mark">
          <Music2 size={21} />
        </span>{" "}
        musicflow
      </div>
      <div className="nav-label">MENU</div>
      <nav>
        {nav.map(([name, Icon]) => (
          <button
            key={name}
            type="button"
            className={page === name ? "nav-item selected" : "nav-item"}
            onClick={() => setPage(name)}
          >
            <Icon size={19} />
            {name}
          </button>
        ))}
      </nav>
      <div className="sidebar-bottom">
        <div className="mini-promo">
          <span className="promo-dot" />
          <b>Discover your sound</b>
          <p>Find your next favorite track.</p>
        </div>
        <button type="button" className="profile-button" onClick={onAuth}>
          <span className="avatar">
            <UserAvatar
              src={avatarUrl}
              name={displayName}
              fallbackIcon={!user ? <LogIn size={17} /> : null}
            />
          </span>
          <span className="profile-button-text">
            <b>{displayName}</b>
            <small>{subtitle}</small>
          </span>
        </button>
      </div>
    </aside>
  );
}
