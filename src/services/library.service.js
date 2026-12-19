import { playlistNameSchema } from "../schemas/music.schema.js";
import { generateCorrelationId } from "../utils/sanitize.js";

/**
 * Pure immutable business-logic operations for playlists, favorites, and playback queue.
 */

/**
 * @param {import("../types/music.types.js").Playlist[]} playlists
 * @param {string} rawName
 * @returns {{ playlists: import("../types/music.types.js").Playlist[], created: import("../types/music.types.js").Playlist }}
 */
export function createPlaylistItem(playlists, rawName) {
  const parsed = playlistNameSchema.safeParse(rawName);
  if (!parsed.success) {
    throw new Error(parsed.error.issues[0]?.message || "Invalid playlist name");
  }
  const created = {
    id: generateCorrelationId(),
    name: parsed.data,
    tracks: []
  };
  return {
    playlists: [created, ...playlists],
    created
  };
}

/**
 * @param {import("../types/music.types.js").Playlist[]} playlists
 * @param {string} playlistId
 */
export function deletePlaylistItem(playlists, playlistId) {
  return playlists.filter((p) => p.id !== playlistId);
}

/**
 * @param {import("../types/music.types.js").Playlist[]} playlists
 * @param {string} playlistId
 * @param {import("../types/music.types.js").Track} track
 */
export function addTrackToPlaylist(playlists, playlistId, track) {
  return playlists.map((p) => {
    if (p.id !== playlistId) return p;
    if (p.tracks.some((x) => x.id === track.id)) return p;
    return { ...p, tracks: [...p.tracks, track] };
  });
}

/**
 * @param {import("../types/music.types.js").Playlist[]} playlists
 * @param {string} playlistId
 * @param {string} trackId
 */
export function removeTrackFromPlaylist(playlists, playlistId, trackId) {
  return playlists.map((p) => {
    if (p.id !== playlistId) return p;
    return { ...p, tracks: p.tracks.filter((x) => x.id !== trackId) };
  });
}

/**
 * @param {import("../types/music.types.js").Track[]} favorites
 * @param {import("../types/music.types.js").Track} track
 * @returns {{ favorites: import("../types/music.types.js").Track[], added: boolean }}
 */
export function toggleFavoriteTrack(favorites, track) {
  const exists = favorites.some((x) => x.id === track.id);
  if (exists) {
    return {
      favorites: favorites.filter((x) => x.id !== track.id),
      added: false
    };
  }
  return {
    favorites: [track, ...favorites],
    added: true
  };
}

/**
 * @param {import("../types/music.types.js").Track[]} queue
 * @param {import("../types/music.types.js").Track} track
 */
export function enqueueTrack(queue, track) {
  if (queue.some((x) => x.id === track.id)) return queue;
  return [...queue, track];
}

/**
 * @param {import("../types/music.types.js").Track[]} queue
 * @param {number} index
 */
export function removeQueueTrack(queue, index) {
  return queue.filter((_, i) => i !== index);
}

/**
 * Selects the next track from the queue (honoring shuffle mode) and returns the remaining queue.
 * @param {import("../types/music.types.js").Track[]} queue
 * @param {boolean} shuffle
 * @param {() => number} [rng]
 * @returns {{ next: import("../types/music.types.js").Track | null, remaining: import("../types/music.types.js").Track[] }}
 */
export function selectNextTrack(queue, shuffle, rng = Math.random) {
  if (!queue.length) return { next: null, remaining: [] };
  const index = shuffle ? Math.floor(rng() * queue.length) : 0;
  return {
    next: queue[index],
    remaining: queue.filter((_, i) => i !== index)
  };
}
