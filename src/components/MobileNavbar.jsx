import { Heart, Home, ListMusic, Search, TrendingUp } from "lucide-react";
import { NAV_PAGES } from "../constants/app.constants.js";

/** @type {Array<[string, string, import("lucide-react").LucideIcon]>} */
const mobileNavItems = [
  [NAV_PAGES.HOME, "Home", Home],
  [NAV_PAGES.SEARCH, "Search", Search],
  [NAV_PAGES.TRENDING, "Trending", TrendingUp],
  [NAV_PAGES.FAVORITES, "Favorites", Heart],
  [NAV_PAGES.PLAYLISTS, "Playlists", ListMusic]
];

/**
 * Bottom navigation bar displayed exclusively on mobile viewports.
 * Desktop viewports continue using the left Sidebar.
 */
export default function MobileNavbar({ page, setPage }) {
  return (
    <nav className="mobile-navbar" aria-label="Mobile navigation">
      {mobileNavItems.map(([targetPage, label, Icon]) => {
        const selected = page === targetPage;
        return (
          <button
            key={targetPage}
            type="button"
            className={selected ? "mobile-nav-item selected" : "mobile-nav-item"}
            onClick={() => setPage(targetPage)}
            aria-current={selected ? "page" : undefined}
          >
            <Icon size={20} />
            <span>{label}</span>
          </button>
        );
      })}
    </nav>
  );
}
