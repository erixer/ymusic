import { STORAGE_KEYS } from "../constants/app.constants.js";

/**
 * Safely reads JSON array data from LocalStorage.
 * @template T
 * @param {string} key
 * @param {T} fallback
 * @returns {T}
 */
function read(key, fallback) {
  try {
    const raw = localStorage.getItem(key);
    return raw ? JSON.parse(raw) : fallback;
  } catch {
    return fallback;
  }
}

/**
 * Safely writes JSON data to LocalStorage (ignoring quota/private-mode errors).
 * @param {string} key
 * @param {unknown} value
 */
function write(key, value) {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // Ignore storage quota or private browsing errors
  }
}

export const localStore = {
  getFavorites: () => read(STORAGE_KEYS.FAVORITES, []),
  setFavorites: (v) => write(STORAGE_KEYS.FAVORITES, v),
  getPlaylists: () => read(STORAGE_KEYS.PLAYLISTS, []),
  setPlaylists: (v) => write(STORAGE_KEYS.PLAYLISTS, v),
  getQueue: () => read(STORAGE_KEYS.QUEUE, []),
  setQueue: (v) => write(STORAGE_KEYS.QUEUE, v),
  getRecentlyPlayed: () => read(STORAGE_KEYS.RECENTLY_PLAYED, []),
  setRecentlyPlayed: (v) => write(STORAGE_KEYS.RECENTLY_PLAYED, v)
};
