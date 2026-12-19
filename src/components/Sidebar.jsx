import { Home, Search, TrendingUp, Library, Heart, ListMusic, LogIn, Music2 } from "lucide-react";

/** @type {Array<[string, import("lucide-react").LucideIcon]>} */
const nav = [
  ["Home", Home], ["Search", Search], ["Trending", TrendingUp],
  ["Your Library", Library], ["Favorites", Heart], ["Playlists", ListMusic]
];
export default function Sidebar({ page, setPage, user, onAuth }) {
  return <aside className="sidebar">
    <div className="brand"><span className="brand-mark"><Music2 size={21}/></span> musicflow</div>
    <div className="nav-label">MENU</div>
    <nav>{nav.map(([name, Icon]) => <button key={name} className={page === name ? "nav-item selected" : "nav-item"} onClick={() => setPage(name)}><Icon size={19}/>{name}</button>)}</nav>
    <div className="sidebar-bottom">
      <div className="mini-promo"><span className="promo-dot"/><b>Discover your sound</b><p>Find your next favorite track.</p></div>
      <button className="profile-button" onClick={onAuth}>
        <span className="avatar">{user?.email?.[0]?.toUpperCase() || <LogIn size={17}/>}</span>
        <span><b>{user?.email ? user.email.split("@")[0] : "Sign in"}</b><small>{user ? "Your account" : "Sync your library"}</small></span>
      </button>
    </div>
  </aside>;
}
