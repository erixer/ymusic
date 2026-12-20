/**
 * Keyword hints per genre to match catalog tracks cleanly even when only title/channel is available.
 * @type {Record<string, string[]>}
 */
const GENRE_KEYWORDS = {
  "indonesian pop": ["pop", "indonesia", "nusantara", "tulus", "raim laode", "repvblik", "mahalini"],
  "dangdut koplo": ["koplo", "dangdut", "ambyar", "caknan", "asmara", "ajeng", "inka", "macan"],
  "acoustic live": ["acoustic", "akustik", "live", "unplugged", "cover", "galau"],
  "global pop": ["english", "global", "lany", "bruno mars", "billboard", "pop"],
  indie: ["indie", "senja", "folk", "enau", "lesmana", "bakuucakar"],
  rock: ["rock", "band", "metal", "punk", "alternative"],
  "lo-fi": ["lofi", "lo-fi", "chill", "study", "beats"],
  jazz: ["jazz", "soul", "bossa", "smooth"],
  "r&b": ["r&b", "rnb", "soul", "groove"],
  "hip-hop": ["hip hop", "hip-hop", "rap", "trap"]
};

/**
 * Checks whether a track matches a preferred genre via explicit genre field or metadata keywords.
 * @param {Record<string, any>} track
 * @param {string} genre
 */
export function trackMatchesGenre(track, genre) {
  const g = genre.toLowerCase().trim();
  if (!g) return false;
  if (String(track.genre || "").toLowerCase() === g) return true;
  const haystack = `${track.title || ""} ${track.channelTitle || ""} ${track.description || ""}`.toLowerCase();
  if (haystack.includes(g)) return true;
  const keywords = GENRE_KEYWORDS[g] || [];
  return keywords.some((kw) => haystack.includes(kw));
}

/**
 * Pure deterministic ranking engine for per-user personalized recommendations.
 * Combines:
 * 1. Frequently played tracks (play_count boost)
 * 2. Top played artists (artist affinity boost)
 * 3. User's selected favorite genres (genre preference boost)
 * @param {{
 *   history: Array<Record<string, any>>,
 *   favoriteGenres: string[],
 *   catalog: Array<Record<string, any>>,
 *   limit?: number
 * }} input
 */
export function rankPersonalizedTracks({ history = [], favoriteGenres = [], catalog = [], limit = 12 }) {
  /** @type {Map<string, number>} */
  const artistPlays = new Map();
  /** @type {Map<string, number>} */
  const trackPlays = new Map();
  let totalPlays = 0;

  for (const h of history) {
    const plays = Number(h.playCount || 1);
    totalPlays += plays;
    trackPlays.set(h.id, (trackPlays.get(h.id) || 0) + plays);
    const artistKey = String(h.channelTitle || "").toLowerCase().trim();
    if (artistKey && artistKey !== "unknown artist") {
      artistPlays.set(artistKey, (artistPlays.get(artistKey) || 0) + plays);
    }
  }

  // Merge unique candidates from history + catalog
  /** @type {Map<string, Record<string, any>>} */
  const merged = new Map();
  for (const t of [...history, ...catalog]) {
    if (!t?.id) continue;
    if (!merged.has(t.id)) {
      merged.set(t.id, t);
    }
  }

  const normalizedGenres = favoriteGenres.map((g) => g.trim()).filter(Boolean);

  const scored = [...merged.values()].map((track) => {
    let score = 0;
    const plays = trackPlays.get(track.id) || 0;
    if (plays > 0) {
      // Directly frequently-played tracks get strong boost
      score += Math.min(plays, 10) * 8;
    }

    const artistKey = String(track.channelTitle || "").toLowerCase().trim();
    const artistCount = artistPlays.get(artistKey) || 0;
    if (artistCount > 0) {
      score += Math.min(artistCount, 10) * 5;
    }

    for (const genre of normalizedGenres) {
      if (trackMatchesGenre(track, genre)) {
        score += 30;
      }
    }

    return { track, score };
  });

  scored.sort((a, b) => b.score - a.score);

  const topArtists = [...artistPlays.entries()]
    .sort((a, b) => b[1] - a[1])
    .slice(0, 3)
    .map(([name]) => name);

  return {
    items: scored.slice(0, limit).map((s) => s.track),
    basis: {
      topArtists,
      favoriteGenres: normalizedGenres,
      totalPlays
    }
  };
}

/**
 * Server-side PersonalizationService combining user listening history, preferred genres,
 * and database catalog tracks.
 */
export class PersonalizationService {
  /**
   * @param {{ repository: import("../repositories/personalization.repository.js").PersonalizationRepository }} deps
   */
  constructor({ repository }) {
    this.repository = repository;
  }

  /**
   * @param {string} userId
   * @param {{ id: string, title: string, channelTitle?: string, thumbnail?: string, genre?: string }} track
   */
  async recordPlay(userId, track) {
    return this.repository.recordPlay(userId, track);
  }

  /**
   * @param {string} userId
   * @param {number} [limit]
   */
  async getRecommendationsForUser(userId, limit = 12) {
    const [history, favoriteGenres, catalog] = await Promise.all([
      this.repository.getUserHistory(userId, 30),
      this.repository.getUserFavoriteGenres(userId),
      this.repository.getCatalogCandidates(60)
    ]);

    return rankPersonalizedTracks({ history, favoriteGenres, catalog, limit });
  }
}
