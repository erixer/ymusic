import { sanitizeText } from "../utils/sanitize.js";

const NOISE_BRACKETS_RE =
  /\s*[[(]\s*(official\s*(music\s*)?video|official\s*audio|official\s*lyric\s*video|lyric(s)?\s*video|lyrics?|audio|mv|hd|4k|hq|visualizer|live|remastered|explicit|clean|prod\.?[^)\]]*|ft\.?[^)\]]*|feat\.?[^)\]]*)[^)\]]*[\])]/gi;

const CHANNEL_SUFFIX_RE = /\s*(-\s*topic|vevo|official(\s*channel|\s*music)?|music)$/i;

/**
 * Extracts clean artist and track name from a YouTube video title and channel name.
 * @param {string} rawTitle
 * @param {string} [rawChannel]
 * @returns {{ artist: string, trackName: string }}
 */
export function parseTrackMetadata(rawTitle, rawChannel = "") {
  let cleanedTitle = sanitizeText(rawTitle, 200)
    .replace(NOISE_BRACKETS_RE, "")
    .replace(/\s*\|\s*.*$/, "")
    .replace(/\s+/g, " ")
    .trim();

  let artist = sanitizeText(rawChannel, 120).replace(CHANNEL_SUFFIX_RE, "").trim();
  let trackName = cleanedTitle;

  // Common YouTube pattern: "Artist - Song Title"
  const dashSplit = cleanedTitle.split(/\s+[-–—]\s+/);
  if (dashSplit.length >= 2 && dashSplit[0].length >= 2 && dashSplit[1].length >= 2) {
    artist = dashSplit[0].trim();
    trackName = dashSplit.slice(1).join(" - ").trim();
  }

  // Strip trailing "ft. ..." or "feat. ..." from trackName for better lyrics matching
  trackName = trackName.replace(/\s+(ft\.?|feat\.?)\s+.*$/i, "").trim();

  return {
    artist: artist || "Unknown",
    trackName: trackName || sanitizeText(rawTitle, 200)
  };
}

/**
 * Service fetching synced (LRC) and plain lyrics from LRCLIB with caching.
 */
export class LyricsService {
  /**
   * @param {{ cache: import("./cache.service.js").CacheService, fetchImpl?: typeof fetch }} options
   */
  constructor({ cache, fetchImpl = fetch }) {
    this.cache = cache;
    this.fetchImpl = fetchImpl;
  }

  /**
   * @param {{ title: string, artist?: string, duration?: number }} params
   */
  async getLyrics({ title, artist = "", duration }) {
    const parsed = parseTrackMetadata(title, artist);
    const cacheKey = `lyrics:${parsed.artist.toLowerCase()}:${parsed.trackName.toLowerCase()}`;
    const hit = this.cache.get(cacheKey);
    if (hit) return { ...hit, cached: true };

    // 1. Try exact match endpoint first
    let match = await this.fetchExact(parsed.trackName, parsed.artist, duration);

    // 2. Fall back to search endpoint for YouTube titles with slight variations
    if (!match) {
      match = await this.fetchSearch(`${parsed.artist} ${parsed.trackName}`.trim());
    }

    // 3. Final fallback using trackName only if artist wasn't matched
    if (!match && parsed.trackName) {
      match = await this.fetchSearch(parsed.trackName);
    }

    const result = match
      ? {
          found: true,
          trackName: match.trackName || parsed.trackName,
          artistName: match.artistName || parsed.artist,
          syncedLyrics: match.syncedLyrics || null,
          plainLyrics: match.plainLyrics || null,
          instrumental: Boolean(match.instrumental),
          source: "lrclib"
        }
      : {
          found: false,
          trackName: parsed.trackName,
          artistName: parsed.artist,
          syncedLyrics: null,
          plainLyrics: null,
          instrumental: false,
          source: "lrclib"
        };

    this.cache.set(cacheKey, result);
    return result;
  }

  /**
   * @param {string} trackName
   * @param {string} artistName
   * @param {number | undefined} duration
   */
  async fetchExact(trackName, artistName, duration) {
    try {
      const url = new URL("https://lrclib.net/api/get");
      url.searchParams.set("track_name", trackName);
      if (artistName && artistName !== "Unknown") {
        url.searchParams.set("artist_name", artistName);
      }
      if (duration) {
        url.searchParams.set("duration", String(Math.round(duration)));
      }
      const res = await this.fetchImpl(url, {
        headers: { "User-Agent": "MusicFlow-PWA/1.1.0" }
      });
      if (!res.ok) return null;
      const data = await res.json();
      if (data && (data.syncedLyrics || data.plainLyrics || data.instrumental)) {
        return data;
      }
      return null;
    } catch {
      return null;
    }
  }

  /**
   * @param {string} query
   */
  async fetchSearch(query) {
    try {
      const url = new URL("https://lrclib.net/api/search");
      url.searchParams.set("q", query);
      const res = await this.fetchImpl(url, {
        headers: { "User-Agent": "MusicFlow-PWA/1.1.0" }
      });
      if (!res.ok) return null;
      const items = await res.json();
      if (!Array.isArray(items) || !items.length) return null;
      // Prefer synced lyrics over plain lyrics
      return (
        items.find((i) => i?.syncedLyrics) ||
        items.find((i) => i?.plainLyrics) ||
        items[0] ||
        null
      );
    } catch {
      return null;
    }
  }
}
