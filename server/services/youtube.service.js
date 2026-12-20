import { ExternalServiceError, ServiceUnavailableError } from "../utils/errors.js";
import { isValidYouTubeVideoId, sanitizeExternalUrl } from "../utils/sanitize.js";
import { deduplicateTracks } from "../repositories/catalog.repository.js";

export const DAILY_REFRESH_MS = 24 * 60 * 60 * 1000;

/**
 * Maps a YouTube search.list item to the canonical MusicFlow Track shape.
 * @param {any} item
 */
export function mapSearchItem(item) {
  const id = item?.id?.videoId;
  if (!isValidYouTubeVideoId(id)) return null;
  const s = item.snippet || {};
  const rawThumb =
    s.thumbnails?.high?.url || s.thumbnails?.medium?.url || s.thumbnails?.default?.url || "";
  return {
    id,
    title: s.title || "Untitled",
    channelTitle: s.channelTitle || "Unknown artist",
    description: s.description || "",
    thumbnail: sanitizeExternalUrl(rawThumb),
    publishedAt: s.publishedAt || null,
    url: `https://www.youtube.com/watch?v=${id}`
  };
}

/**
 * Maps a YouTube videos.list item to the canonical MusicFlow Track shape.
 * @param {any} v
 */
export function mapVideoItem(v) {
  const id = v?.id;
  if (!isValidYouTubeVideoId(id)) return null;
  const s = v.snippet || {};
  const rawThumb =
    s.thumbnails?.high?.url || s.thumbnails?.medium?.url || s.thumbnails?.default?.url || "";
  return {
    id,
    title: s.title || "Untitled",
    channelTitle: s.channelTitle || "Unknown artist",
    description: s.description || "",
    thumbnail: sanitizeExternalUrl(rawThumb),
    publishedAt: s.publishedAt || null,
    viewCount: v.statistics?.viewCount || null,
    url: `https://www.youtube.com/watch?v=${id}`
  };
}

/**
 * Service encapsulating YouTube Data API v3 calls with:
 * 1. DB-first search: checks `youtube_query_cache`, then searches `youtube_tracks` directly;
 *    only calls YouTube API automatically when no matching data exists in the database.
 * 2. Daily update cycle (`dailyRefreshMs`, default 24h) for trending & recommendations:
 *    serves from DB all day, refreshes once per day, and only inserts tracks not yet in DB.
 * Never caches or intercepts video/audio streams.
 */
export class YouTubeService {
  /**
   * @param {{
   *   apiKey: string,
   *   cache: import("./cache.service.js").CacheService,
   *   catalogRepository?: import("../repositories/catalog.repository.js").CatalogRepository,
   *   dailyRefreshMs?: number,
   *   onNewTracksSaved?: (tracks: Array<Record<string, any>>) => void,
   *   fetchImpl?: typeof fetch
   * }} options
   */
  constructor({
    apiKey,
    cache,
    catalogRepository,
    dailyRefreshMs = DAILY_REFRESH_MS,
    onNewTracksSaved,
    fetchImpl = fetch
  }) {
    this.apiKey = apiKey;
    this.cache = cache;
    this.catalogRepository = catalogRepository || null;
    this.dailyRefreshMs = dailyRefreshMs;
    this.onNewTracksSaved = onNewTracksSaved || null;
    this.fetchImpl = fetchImpl;
  }

  /**
   * @param {string} path
   * @param {Record<string, string | number | undefined>} params
   */
  async request(path, params) {
    if (!this.apiKey) {
      throw new ServiceUnavailableError(
        "YOUTUBE_API_KEY belum diatur. Isi file .env terlebih dahulu."
      );
    }

    const url = new URL(`https://www.googleapis.com/youtube/v3/${path}`);
    for (const [k, v] of Object.entries({ ...params, key: this.apiKey })) {
      if (v !== undefined && v !== null && v !== "") {
        url.searchParams.set(k, String(v));
      }
    }

    const response = await this.fetchImpl(url);
    const data = await response.json();

    if (!response.ok) {
      const upstreamStatus = response.status === 403 || response.status === 429 ? 503 : 502;
      throw new ExternalServiceError(
        data?.error?.message || "YouTube API request failed",
        upstreamStatus
      );
    }
    return data;
  }

  /**
   * Search flow:
   * 1) Fast memory cache
   * 2) Exact query in `youtube_query_cache` DB
   * 3) Matching tracks already stored in `youtube_tracks` DB (when no pageToken)
   * 4) Automatic fallback to YouTube API v3 (tracks are persisted on-demand when clicked by the user via POST /api/tracks/save)
   * @param {{ q: string, pageToken?: string }} params
   */
  async search({ q, pageToken }) {
    const normalized = q.toLowerCase();
    const key = `search:${normalized}:${pageToken || ""}`;

    const memHit = this.cache.get(key);
    if (memHit) return { ...memHit, cached: true };

    if (this.catalogRepository) {
      const dbQueryHit = await this.catalogRepository.findQuery(key);
      if (dbQueryHit && dbQueryHit.items.length > 0) {
        const result = {
          items: dbQueryHit.items,
          nextPageToken: dbQueryHit.nextPageToken ?? null
        };
        this.cache.set(key, result);
        return { ...result, cached: true, source: "database" };
      }

      if (!pageToken) {
        const dbTrackMatches = await this.catalogRepository.searchTracksInDb(q, 20);
        if (dbTrackMatches.length > 0) {
          const result = {
            items: dbTrackMatches,
            nextPageToken: null
          };
          this.cache.set(key, result);
          return { ...result, cached: true, source: "database" };
        }
      }
    }

    const data = await this.request("search", {
      part: "snippet",
      q,
      type: "video",
      videoCategoryId: "10",
      videoEmbeddable: "true",
      videoSyndicated: "true",
      regionCode: "ID",
      relevanceLanguage: "id",
      maxResults: 20,
      pageToken
    });

    const items = deduplicateTracks((data.items || []).map(mapSearchItem).filter(Boolean));
    const result = {
      items,
      nextPageToken: data.nextPageToken || null
    };

    this.cache.set(key, result);
    return { ...result, source: "youtube" };
  }

  /**
   * Looks up a single track by video ID for YMusic share deep links.
   * Checks in-memory cache and database first; falls back to YouTube Data API `videos` endpoint
   * and persists it without duplication.
   * @param {string} id
   */
  async getTrackById(id) {
    const key = `track:${id}`;
    const memHit = this.cache.get(key);
    if (memHit) return { track: memHit, source: "memory", cached: true };

    if (this.catalogRepository) {
      const dbTrack = await this.catalogRepository.findTrackById(id);
      if (dbTrack) {
        this.cache.set(key, dbTrack);
        return { track: dbTrack, source: "database", cached: true };
      }
    }

    if (!this.apiKey) {
      return { track: null, source: "none", cached: false };
    }

    const data = await this.request("videos", {
      part: "snippet,statistics",
      id
    });

    const first = (data.items || [])[0];
    if (!first) {
      return { track: null, source: "youtube", cached: false };
    }

    const track = mapVideoItem(first);
    this.cache.set(key, track);
    if (this.catalogRepository) {
      await this.saveTrackIfNotExists(track);
    }
    return { track, source: "youtube", cached: false };
  }

  /**
   * Saves a single user-clicked track into the database only if it does not already exist.
   * When newly saved, triggers `onNewTracksSaved` so lyrics are automatically fetched & stored.
   * @param {Record<string, any>} track
   */
  async saveTrackIfNotExists(track) {
    if (!this.catalogRepository) {
      return { saved: false, existed: false, videoId: track.id };
    }
    const res = await this.catalogRepository.saveTrackIfNotExists(track);
    if (res.saved && this.onNewTracksSaved) {
      this.onNewTracksSaved([track]);
    }
    return res;
  }

  /**
   * Trending flow: served from DB for 24h; refreshed once per day with deduplicated inserts.
   * @param {{ region: string, forceRefresh?: boolean, skipMemoryCache?: boolean }} params
   */
  async getTrending({ region, forceRefresh = false, skipMemoryCache = false }) {
    const key = `trending:${region}`;

    if (!forceRefresh) {
      if (!skipMemoryCache) {
        const memHit = this.cache.get(key);
        if (memHit) return { ...memHit, cached: true };
      }

      if (this.catalogRepository) {
        const dbHit = await this.catalogRepository.findQuery(key, {
          maxAgeMs: this.dailyRefreshMs
        });
        if (dbHit && dbHit.items.length > 0) {
          const result = { items: dbHit.items };
          this.cache.set(key, result);
          return { ...result, cached: true, source: "database" };
        }
      }
    }

    const data = await this.request("videos", {
      part: "snippet,contentDetails,statistics,status",
      chart: "mostPopular",
      regionCode: region,
      videoCategoryId: "10",
      maxResults: 24
    });

    const items = deduplicateTracks(
      (data.items || [])
        .filter((v) => v?.status?.embeddable !== false)
        .map(mapVideoItem)
        .filter(Boolean)
    );

    const result = { items };

    const stats = await this.catalogRepository?.saveQuery({
      cacheKey: key,
      queryType: "trending",
      queryValue: region,
      items,
      updateExistingQuery: true
    });

    if (stats?.newTracks?.length && this.onNewTracksSaved) {
      this.onNewTracksSaved(stats.newTracks);
    }

    this.cache.set(key, result);
    return {
      ...result,
      source: "youtube",
      insertedTracks: stats?.insertedTracks ?? 0,
      skippedTracks: stats?.skippedTracks ?? 0
    };
  }

  /**
   * Recommendations flow: served from DB for 24h; refreshed once per day with deduplicated inserts.
   * @param {{ seed: string, forceRefresh?: boolean, skipMemoryCache?: boolean }} params
   */
  async getRecommendations({ seed, forceRefresh = false, skipMemoryCache = false }) {
    const normalized = seed.toLowerCase();
    const key = `recommend:${normalized}`;

    if (!forceRefresh) {
      if (!skipMemoryCache) {
        const memHit = this.cache.get(key);
        if (memHit) return { ...memHit, cached: true };
      }

      if (this.catalogRepository) {
        const dbHit = await this.catalogRepository.findQuery(key, {
          maxAgeMs: this.dailyRefreshMs
        });
        if (dbHit && dbHit.items.length > 0) {
          const result = { items: dbHit.items };
          this.cache.set(key, result);
          return { ...result, cached: true, source: "database" };
        }
      }
    }

    const data = await this.request("search", {
      part: "snippet",
      q: seed,
      type: "video",
      videoCategoryId: "10",
      videoEmbeddable: "true",
      videoSyndicated: "true",
      regionCode: "ID",
      maxResults: 12,
      order: "relevance"
    });

    const items = deduplicateTracks((data.items || []).map(mapSearchItem).filter(Boolean));
    const result = { items };

    const stats = await this.catalogRepository?.saveQuery({
      cacheKey: key,
      queryType: "recommend",
      queryValue: normalized,
      items,
      updateExistingQuery: true
    });

    if (stats?.newTracks?.length && this.onNewTracksSaved) {
      this.onNewTracksSaved(stats.newTracks);
    }

    this.cache.set(key, result);
    return {
      ...result,
      source: "youtube",
      insertedTracks: stats?.insertedTracks ?? 0,
      skippedTracks: stats?.skippedTracks ?? 0
    };
  }
}
