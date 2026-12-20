export const NAV_PAGES = Object.freeze({
  HOME: "Home",
  SEARCH: "Search",
  TRENDING: "Trending",
  LIBRARY: "Your Library",
  FAVORITES: "Favorites",
  PLAYLISTS: "Playlists"
});

export const STORAGE_KEYS = Object.freeze({
  FAVORITES: "mf:favorites",
  PLAYLISTS: "mf:playlists",
  QUEUE: "mf:queue",
  RECENTLY_PLAYED: "mf:recent"
});

export const MAX_RECENTLY_PLAYED = 12;
export const PLAYBACK_RATES = Object.freeze([0.75, 1, 1.25, 1.5]);
export const SLEEP_TIMER_OPTIONS = Object.freeze([0, 15, 30, 45, 60]);
export const MUSIC_GENRES = Object.freeze([
  "Indonesian Pop",
  "Dangdut Koplo",
  "Acoustic Live",
  "Global Pop",
  "Indie",
  "Rock",
  "Lo-fi",
  "Jazz",
  "R&B",
  "Hip-Hop"
]);

export const DEFAULT_REGION = "ID";
export const DEFAULT_RECOMMEND_SEED = "popular music Indonesia official audio";
export const MIN_SEARCH_QUERY_LENGTH = 2;
export const MAX_SEARCH_QUERY_LENGTH = 120;
export const MAX_PLAYLIST_NAME_LENGTH = 80;
