import { ExternalServiceError, ServiceUnavailableError } from "../utils/errors.js";
import { isValidYouTubeVideoId, sanitizeExternalUrl } from "../utils/sanitize.js";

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
 * Service encapsulating YouTube Data API v3 calls with server-only API key and response caching.
 * Never caches or intercepts video/audio streams.
 */
export class YouTubeService {
  /**
   * @param {{ apiKey: string, cache: import("./cache.service.js").CacheService, fetchImpl?: typeof fetch }} options
   */
  constructor({ apiKey, cache, fetchImpl = fetch }) {
    this.apiKey = apiKey;
    this.cache = cache;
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
    const key = `search:${q.toLowerCase()}:${pageToken || ""}`;
    const hit = this.cache.get(key);
    if (hit) return { ...hit, cached: true };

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

    const result = {
      items: (data.items || []).map(mapSearchItem).filter(Boolean),
      nextPageToken: data.nextPageToken || null
    };
    this.cache.set(key, result);
    return result;
  }

  /**
   * @param {{ region: string }} params
   */
  async getTrending({ region }) {
    const key = `trending:${region}`;
    const hit = this.cache.get(key);
    if (hit) return { ...hit, cached: true };

    const data = await this.request("videos", {
      part: "snippet,contentDetails,statistics,status",
      chart: "mostPopular",
      regionCode: region,
      videoCategoryId: "10",
      maxResults: 24
    });

    const items = (data.items || [])
      .filter((v) => v?.status?.embeddable !== false)
      .map(mapVideoItem)
      .filter(Boolean);

    const result = { items };
    this.cache.set(key, result);
    return result;
  }

  /**
   * @param {{ seed: string }} params
   */
  async getRecommendations({ seed }) {
    const key = `recommend:${seed.toLowerCase()}`;
    const hit = this.cache.get(key);
    if (hit) return { ...hit, cached: true };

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

    const result = {
      items: (data.items || []).map(mapSearchItem).filter(Boolean)
    };
    this.cache.set(key, result);
    return result;
  }
}
