import { isValidYouTubeVideoId, sanitizeText } from "../utils/sanitize.js";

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

  const dashSplit = cleanedTitle.split(/\s+[-–—]\s+/);
  if (dashSplit.length >= 2 && dashSplit[0].length >= 2 && dashSplit[1].length >= 2) {
    artist = dashSplit[0].trim();
    trackName = dashSplit.slice(1).join(" - ").trim();
  }

  trackName = trackName.replace(/\s+(ft\.?|feat\.?)\s+.*$/i, "").trim();

  return {
    artist: artist || "Unknown",
    trackName: trackName || sanitizeText(rawTitle, 200)
  };
}

/**
 * Selects the best LRCLIB candidate from search results:
 * 1. Strongly prefers synced LRC lyrics over plain-only lyrics.
 * 2. When `targetDuration` (seconds) is known, picks the candidate with the closest duration
 *    so studio vs live/MV versions stay tightly aligned with vocals.
 * @param {Array<Record<string, any>>} items
 * @param {number | undefined} [targetDuration]
 */
export function pickBestLyricsMatch(items, targetDuration) {
  if (!Array.isArray(items) || !items.length) return null;

  const synced = items.filter((i) => Boolean(i?.syncedLyrics));
  const pool = synced.length > 0 ? synced : items.filter((i) => Boolean(i?.plainLyrics));
  if (!pool.length) return items[0] || null;

  if (!targetDuration || !Number.isFinite(targetDuration) || targetDuration <= 0) {
    return pool[0];
  }

  return [...pool].sort((a, b) => {
    const diffA =
      typeof a.duration === "number" ? Math.abs(a.duration - targetDuration) : Number.MAX_SAFE_INTEGER;
    const diffB =
      typeof b.duration === "number" ? Math.abs(b.duration - targetDuration) : Number.MAX_SAFE_INTEGER;
    return diffA - diffB;
  })[0];
}

/**
 * Service fetching synced (LRC) and plain lyrics from LRCLIB with DB-first persistence
 * (`public.track_lyrics`) and automatic background prefetch for newly added tracks.
 */
export class LyricsService {
  /**
   * @param {{
   *   cache: import("./cache.service.js").CacheService,
   *   lyricsRepository?: import("../repositories/lyrics.repository.js").LyricsRepository,
   *   fetchImpl?: typeof fetch
   * }} options
   */
  constructor({ cache, lyricsRepository, fetchImpl = fetch }) {
    this.cache = cache;
    this.lyricsRepository = lyricsRepository || null;
    this.fetchImpl = fetchImpl;
  }

  /**
   * Looks up lyrics DB-first (when `videoId` is given), falling back to LRCLIB and persisting.
   * @param {{ videoId?: string, title: string, artist?: string, duration?: number }} params
   */
  async getLyrics({ videoId, title, artist = "", duration }) {
    const validVideoId = isValidYouTubeVideoId(videoId) ? videoId : undefined;
    const parsed = parseTrackMetadata(title, artist);
    const cacheKey = validVideoId
      ? `lyrics:id:${validVideoId}`
      : `lyrics:${parsed.artist.toLowerCase()}:${parsed.trackName.toLowerCase()}`;

    const hit = this.cache.get(cacheKey);
    if (hit) return { ...hit, cached: true };

    if (validVideoId && this.lyricsRepository) {
      const dbHit = await this.lyricsRepository.findByVideoId(validVideoId);
      if (dbHit) {
        this.cache.set(cacheKey, dbHit);
        return { ...dbHit, cached: true, source: "database" };
      }
    }

    let match = await this.fetchExact(parsed.trackName, parsed.artist, duration);
    if (!match) {
      match = await this.fetchSearch(`${parsed.artist} ${parsed.trackName}`.trim(), duration);
    }
    if (!match && parsed.trackName) {
      match = await this.fetchSearch(parsed.trackName, duration);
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

    if (validVideoId && this.lyricsRepository) {
      await this.lyricsRepository.saveIfNotExists({
        videoId: validVideoId,
        ...result
      });
    }

    this.cache.set(cacheKey, result);
    return result;
  }

  /**
   * Ensures a single newly added track has its lyrics fetched and stored in DB (no duplicates).
   * @param {Record<string, any>} track
   */
  async ensureLyricsForTrack(track) {
    if (!isValidYouTubeVideoId(track?.id) || !track?.title) return null;
    if (this.lyricsRepository) {
      const existing = await this.lyricsRepository.findByVideoId(track.id);
      if (existing) return existing;
    }
    return this.getLyrics({
      videoId: track.id,
      title: track.title,
      artist: track.channelTitle || ""
    });
  }

  /**
   * Background prefetch for an array of newly inserted tracks (processes sequentially to stay polite to LRCLIB).
   * @param {Array<Record<string, any>>} tracks
   */
  async prefetchLyricsForTracks(tracks) {
    if (!Array.isArray(tracks) || !tracks.length) return 0;
    let processed = 0;
    for (const track of tracks) {
      try {
        await this.ensureLyricsForTrack(track);
        processed += 1;
      } catch {
        // Non-blocking: continue with remaining tracks
      }
    }
    return processed;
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
        headers: { "User-Agent": "MusicFlow-PWA/1.2.0" }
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
   * @param {number | undefined} [targetDuration]
   */
  async fetchSearch(query, targetDuration) {
    try {
      const url = new URL("https://lrclib.net/api/search");
      url.searchParams.set("q", query);
      const res = await this.fetchImpl(url, {
        headers: { "User-Agent": "MusicFlow-PWA/1.2.0" }
      });
      if (!res.ok) return null;
      const items = await res.json();
      return pickBestLyricsMatch(items, targetDuration);
    } catch {
      return null;
    }
  }
}
