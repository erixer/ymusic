import { generateCorrelationId } from "../utils/sanitize.js";
import { DEFAULT_REGION } from "../constants/app.constants.js";

/**
 * Performs a JSON GET request to the MusicFlow backend API with correlation ID propagation.
 * @param {string} path
 * @param {{ fetchImpl?: typeof fetch }} [options]
 */
export async function apiRequest(path, { fetchImpl = (input, init) => fetch(input, init) } = {}) {
  const response = await fetchImpl(path, {
    headers: {
      "X-Request-Id": generateCorrelationId()
    }
  });
  const data = await response.json().catch(() => ({}));
  if (!response.ok) {
    throw new Error(data.error || "Request gagal");
  }
  return data;
}

/**
 * @param {string} q
 * @param {string} [pageToken]
 */
export const searchMusic = (q, pageToken) => {
  const params = new URLSearchParams({ q });
  if (pageToken) params.set("pageToken", pageToken);
  return apiRequest(`/api/search?${params.toString()}`);
};

/**
 * @param {string} [region]
 */
export const getTrending = (region = DEFAULT_REGION) =>
  apiRequest(`/api/trending?region=${encodeURIComponent(region)}`);

/**
 * @param {string} seed
 */
export const getRecommendations = (seed) =>
  apiRequest(`/api/recommend?seed=${encodeURIComponent(seed)}`);

/**
 * Fetches curated music albums with ordered tracklists from the backend database.
 */
export const getAlbums = () => apiRequest("/api/albums");

/**
 * Fetches a single track by YouTube video ID for YMusic shared links (`GET /api/tracks/:id`).
 * @param {string} id
 */
export const getTrackById = (id) => apiRequest(`/api/tracks/${encodeURIComponent(id)}`);

/**
 * Records a track play in the authenticated user's listening history (`POST /api/history/play`).
 * @param {import("../types/music.types.js").Track & { genre?: string }} track
 * @param {string | null | undefined} accessToken
 */
export async function recordUserPlay(track, accessToken) {
  if (!track?.id || !track?.title || !accessToken) return null;
  try {
    const response = await fetch("/api/history/play", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${accessToken}`,
        "X-Request-Id": generateCorrelationId()
      },
      body: JSON.stringify({
        id: track.id,
        title: track.title,
        channelTitle: track.channelTitle || "Unknown artist",
        thumbnail: track.thumbnail || "",
        genre: track.genre || "Music"
      })
    });
    if (!response.ok) return null;
    return await response.json();
  } catch {
    return null;
  }
}

/**
 * Fetches personalized recommendations for the signed-in user (`GET /api/recommend/personalized`).
 * @param {string | null | undefined} accessToken
 */
export async function getPersonalizedRecommendations(accessToken) {
  if (!accessToken) return null;
  const response = await fetch("/api/recommend/personalized", {
    headers: {
      Authorization: `Bearer ${accessToken}`,
      "X-Request-Id": generateCorrelationId()
    }
  });
  if (!response.ok) return null;
  return await response.json();
}

/**
 * @param {{ videoId?: string, title: string, artist?: string, duration?: number }} params
 */
export const getLyrics = ({ videoId, title, artist, duration }) => {
  const params = new URLSearchParams({ title });
  if (videoId) params.set("videoId", videoId);
  if (artist) params.set("artist", artist);
  if (duration && duration > 0) params.set("duration", String(Math.round(duration)));
  return apiRequest(`/api/lyrics?${params.toString()}`);
};

/**
 * Persists a user-clicked track into the backend catalog database only if it does not exist yet.
 * Non-blocking: silently ignores transient network errors so playback is never interrupted.
 * @param {import("../types/music.types.js").Track} track
 */
export async function saveTrackToCatalog(track) {
  if (!track?.id || !track?.title) return null;
  try {
    const response = await fetch("/api/tracks/save", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "X-Request-Id": generateCorrelationId()
      },
      body: JSON.stringify({
        id: track.id,
        title: track.title,
        channelTitle: track.channelTitle || "Unknown artist",
        description: track.description || "",
        thumbnail: track.thumbnail || "",
        publishedAt: track.publishedAt || null,
        viewCount: track.viewCount ?? null,
        url: track.url || `https://www.youtube.com/watch?v=${track.id}`
      })
    });
    if (!response.ok) return null;
    return await response.json();
  } catch {
    return null;
  }
}
