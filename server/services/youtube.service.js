import { ExternalServiceError, ServiceUnavailableError } from "../utils/errors.js";
import { isValidYouTubeVideoId, sanitizeExternalUrl } from "../utils/sanitize.js";
import { deduplicateTracks } from "../repositories/catalog.repository.js";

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
 * Service encapsulating YouTube Data API v3 calls with DB-first deduplicated persistence
 * and fast in-memory caching. Once data is stored in the database, subsequent requests
 * are served directly from the database without calling YouTube again.
 * Never caches or intercepts video/audio streams.
 */
export class YouTubeService {
  /**
   * @param {{
   *   apiKey: string,
   *   cache: import("./cache.service.js").CacheService,
   *   catalogRepository?: import("../repositories/catalog.repository.js").CatalogRepository,
   *   fetchImpl?: typeof fetch
   * }} options
   */
  constructor({ apiKey, cache, catalogRepository, fetchImpl = fetch }) {
    this.apiKey = apiKey;
    this.cache = cache;
    this.catalogRepository = catalogRepository || null;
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
   * @param {{ q: string, pageToken?: string }} params
   */
  async search({ q, pageToken }) {
    const normalized = q.toLowerCase();
    const key = `search:${normalized}:${pageToken || ""}`;

    const memHit = this.cache.get(key);
    if (memHit) return { ...memHit, cached: true };

    if (this.catalogRepository) {
      const dbHit = await this.catalogRepository.findQuery(key);
      if (dbHit) {
        const result = {
          items: dbHit.items,
          nextPageToken: dbHit.nextPageToken ?? null
        };
        this.cache.set(key, result);
        return { ...result, cached: true, source: "database" };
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

    await this.catalogRepository?.saveQuery({
      cacheKey: key,
      queryType: "search",
      queryValue: normalized,
      items,
      nextPageToken: result.nextPageToken
    });

    this.cache.set(key, result);
    return { ...result, source: "youtube" };
  }

  /**
   * @param {{ region: string }} params
   */
  async getTrending({ region }) {
    const key = `trending:${region}`;

    const memHit = this.cache.get(key);
    if (memHit) return { ...memHit, cached: true };

    if (this.catalogRepository) {
      const dbHit = await this.catalogRepository.findQuery(key);
      if (dbHit) {
        const result = { items: dbHit.items };
        this.cache.set(key, result);
        return { ...result, cached: true, source: "database" };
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

    await this.catalogRepository?.saveQuery({
      cacheKey: key,
      queryType: "trending",
      queryValue: region,
      items
    });

    this.cache.set(key, result);
    return { ...result, source: "youtube" };
  }

  /**
   * @param {{ seed: string }} params
   */
  async getRecommendations({ seed }) {
    const normalized = seed.toLowerCase();
    const key = `recommend:${normalized}`;

    const memHit = this.cache.get(key);
    if (memHit) return { ...memHit, cached: true };

    if (this.catalogRepository) {
      const dbHit = await this.catalogRepository.findQuery(key);
      if (dbHit) {
        const result = { items: dbHit.items };
        this.cache.set(key, result);
        return { ...result, cached: true, source: "database" };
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

    await this.catalogRepository?.saveQuery({
      cacheKey: key,
      queryType: "recommend",
      queryValue: normalized,
      items
    });

    this.cache.set(key, result);
    return { ...result, source: "youtube" };
  }
}
