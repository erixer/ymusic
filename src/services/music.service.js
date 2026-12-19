import { searchMusic, getTrending, getRecommendations } from "../lib/api.js";
import { searchInputSchema } from "../schemas/music.schema.js";
import { DEFAULT_RECOMMEND_SEED, DEFAULT_REGION } from "../constants/app.constants.js";

/**
 * Validates and executes a music search query against the backend API.
 * @param {string} rawQuery
 * @param {string} [pageToken]
 */
export async function searchCatalog(rawQuery, pageToken) {
  const parsed = searchInputSchema.safeParse(rawQuery);
  if (!parsed.success) {
    throw new Error(parsed.error.issues[0]?.message || "Invalid search query");
  }
  return searchMusic(parsed.data, pageToken);
}

/**
 * Fetches trending music videos for the given ISO region code.
 * @param {string} [region]
 */
export async function fetchTrendingTracks(region = DEFAULT_REGION) {
  return getTrending(region);
}

/**
 * Fetches recommended music tracks for a given seed phrase.
 * @param {string} [seed]
 */
export async function fetchRecommendedTracks(seed = DEFAULT_RECOMMEND_SEED) {
  return getRecommendations(seed);
}
