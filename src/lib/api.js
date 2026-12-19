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
 * @param {{ title: string, artist?: string, duration?: number }} params
 */
export const getLyrics = ({ title, artist, duration }) => {
  const params = new URLSearchParams({ title });
  if (artist) params.set("artist", artist);
  if (duration && duration > 0) params.set("duration", String(Math.round(duration)));
  return apiRequest(`/api/lyrics?${params.toString()}`);
};
