import fs from "node:fs";
import path from "node:path";
import { createClient } from "@supabase/supabase-js";

const DEFAULT_DB_FILE = path.resolve(process.cwd(), "server/data/youtube-catalog.json");

/**
 * Deduplicates an array of tracks by `id`, preserving first occurrence order.
 * @param {Array<Record<string, any>>} items
 */
export function deduplicateTracks(items) {
  const seen = new Set();
  /** @type {Array<Record<string, any>>} */
  const unique = [];
  for (const item of items || []) {
    if (!item?.id || seen.has(item.id)) continue;
    seen.add(item.id);
    unique.push(item);
  }
  return unique;
}

/**
 * Persistent, deduplicated catalog repository for YouTube API results.
 * - Uses Supabase PostgreSQL (`youtube_tracks` + `youtube_query_cache`) when `supabaseServiceRoleKey` is configured.
 * - Falls back to a persistent local JSON database (`server/data/youtube-catalog.json`) when running locally without service role.
 * - Pass `persistFilePath: null` in tests for isolated in-memory persistence.
 */
export class CatalogRepository {
  /**
   * @param {{
   *   supabaseUrl?: string,
   *   supabaseServiceRoleKey?: string,
   *   persistFilePath?: string | null,
   *   logger?: ReturnType<typeof import("../utils/logger.js").createLogger>
   * }} [options]
   */
  constructor({
    supabaseUrl = "",
    supabaseServiceRoleKey = "",
    persistFilePath = DEFAULT_DB_FILE,
    logger
  } = {}) {
    this.logger = logger;
    this.persistFilePath = persistFilePath;
    this.client =
      supabaseUrl && supabaseServiceRoleKey && !supabaseUrl.includes("YOUR_PROJECT")
        ? createClient(supabaseUrl, supabaseServiceRoleKey, {
            auth: { persistSession: false, autoRefreshToken: false }
          })
        : null;

    /** @type {{ tracks: Record<string, Record<string, any>>, queries: Record<string, { queryType: string, queryValue: string, videoIds: string[], nextPageToken: string | null, createdAt: string }> }} */
    this.localDb = { tracks: {}, queries: {} };
    this.loadLocalDb();
  }

  loadLocalDb() {
    if (!this.persistFilePath) return;
    try {
      if (fs.existsSync(this.persistFilePath)) {
        const raw = fs.readFileSync(this.persistFilePath, "utf8");
        const parsed = JSON.parse(raw);
        if (parsed && typeof parsed === "object") {
          this.localDb = {
            tracks: parsed.tracks && typeof parsed.tracks === "object" ? parsed.tracks : {},
            queries: parsed.queries && typeof parsed.queries === "object" ? parsed.queries : {}
          };
        }
      }
    } catch (err) {
      this.logger?.warn("Failed to load local catalog DB; starting fresh", {
        error: err?.message
      });
    }
  }

  flushLocalDb() {
    if (!this.persistFilePath) return;
    try {
      const dir = path.dirname(this.persistFilePath);
      fs.mkdirSync(dir, { recursive: true });
      const tmp = `${this.persistFilePath}.tmp`;
      fs.writeFileSync(tmp, JSON.stringify(this.localDb, null, 2), "utf8");
      fs.renameSync(tmp, this.persistFilePath);
    } catch (err) {
      this.logger?.error("Failed to persist local catalog DB", { error: err?.message });
    }
  }

  /**
   * Maps a PostgreSQL `youtube_tracks` row back to the canonical Track response shape.
   * @param {Record<string, any>} row
   */
  mapDbRowToTrack(row) {
    return {
      id: row.video_id,
      title: row.title,
      channelTitle: row.channel_title,
      description: row.description || "",
      thumbnail: row.thumbnail || "",
      publishedAt: row.published_at || null,
      ...(row.view_count !== undefined && row.view_count !== null
        ? { viewCount: row.view_count }
        : {}),
      url: row.url
    };
  }

  /**
   * Looks up a previously stored query result in the database.
   * Returns `null` if the query has never been fetched before.
   * @param {string} cacheKey
   * @returns {Promise<{ items: Array<Record<string, any>>, nextPageToken?: string | null } | null>}
   */
  async findQuery(cacheKey) {
    if (this.client) {
      try {
        const { data: queryRow, error: queryErr } = await this.client
          .from("youtube_query_cache")
          .select("video_ids, next_page_token")
          .eq("cache_key", cacheKey)
          .maybeSingle();

        if (!queryErr && queryRow) {
          const ids = Array.isArray(queryRow.video_ids) ? queryRow.video_ids : [];
          if (!ids.length) {
            return { items: [], nextPageToken: queryRow.next_page_token || null };
          }
          const { data: trackRows, error: trackErr } = await this.client
            .from("youtube_tracks")
            .select("*")
            .in("video_id", ids);

          if (!trackErr && Array.isArray(trackRows)) {
            const byId = new Map(trackRows.map((r) => [r.video_id, this.mapDbRowToTrack(r)]));
            const ordered = ids.map((id) => byId.get(id)).filter(Boolean);
            return {
              items: ordered,
              ...(queryRow.next_page_token !== undefined
                ? { nextPageToken: queryRow.next_page_token }
                : {})
            };
          }
        }
      } catch (err) {
        this.logger?.error("Supabase catalog lookup failed", { error: err?.message });
      }
    }

    const localEntry = this.localDb.queries[cacheKey];
    if (!localEntry) return null;

    const ordered = localEntry.videoIds
      .map((id) => this.localDb.tracks[id])
      .filter(Boolean);

    return {
      items: ordered,
      ...(localEntry.nextPageToken !== undefined
        ? { nextPageToken: localEntry.nextPageToken }
        : {})
    };
  }

  /**
   * Persists tracks and query mapping without duplicating existing tracks or queries.
   * @param {{
   *   cacheKey: string,
   *   queryType: "search" | "trending" | "recommend",
   *   queryValue: string,
   *   items: Array<Record<string, any>>,
   *   nextPageToken?: string | null
   * }} payload
   */
  async saveQuery({ cacheKey, queryType, queryValue, items, nextPageToken = null }) {
    const uniqueItems = deduplicateTracks(items);
    const videoIds = uniqueItems.map((t) => t.id);

    // 1. Persist to Supabase PostgreSQL (ON CONFLICT DO NOTHING — zero duplicates)
    if (this.client) {
      try {
        if (uniqueItems.length > 0) {
          const trackRows = uniqueItems.map((t) => ({
            video_id: t.id,
            title: t.title,
            channel_title: t.channelTitle || "Unknown artist",
            description: t.description || "",
            thumbnail: t.thumbnail || "",
            published_at: t.publishedAt || null,
            view_count: t.viewCount ?? null,
            url: t.url || `https://www.youtube.com/watch?v=${t.id}`
          }));

          const { error: trackErr } = await this.client
            .from("youtube_tracks")
            .upsert(trackRows, { onConflict: "video_id", ignoreDuplicates: true });

          if (trackErr) {
            this.logger?.error("Failed to save youtube_tracks to Supabase", {
              errorCode: trackErr.code
            });
          }
        }

        const { error: queryErr } = await this.client.from("youtube_query_cache").upsert(
          {
            cache_key: cacheKey,
            query_type: queryType,
            query_value: queryValue,
            video_ids: videoIds,
            next_page_token: nextPageToken
          },
          { onConflict: "cache_key", ignoreDuplicates: true }
        );

        if (queryErr) {
          this.logger?.error("Failed to save youtube_query_cache to Supabase", {
            errorCode: queryErr.code
          });
        }
      } catch (err) {
        this.logger?.error("Supabase catalog save error", { error: err?.message });
      }
    }

    // 2. Persist to local deduplicated store (skip already existing track IDs & cache keys)
    let dirty = false;
    for (const item of uniqueItems) {
      if (!this.localDb.tracks[item.id]) {
        this.localDb.tracks[item.id] = item;
        dirty = true;
      }
    }

    if (!this.localDb.queries[cacheKey]) {
      this.localDb.queries[cacheKey] = {
        queryType,
        queryValue,
        videoIds,
        nextPageToken,
        createdAt: new Date().toISOString()
      };
      dirty = true;
    }

    if (dirty) {
      this.flushLocalDb();
    }
  }

  /**
   * Returns stats useful for diagnostics and testing deduplication.
   */
  getStats() {
    return {
      trackCount: Object.keys(this.localDb.tracks).length,
      queryCount: Object.keys(this.localDb.queries).length
    };
  }
}
