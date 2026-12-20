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
 * Escapes `%`, `_`, `\`, and strips PostgREST `.or()` delimiter chars (`,`, `(`, `)`)
 * for safe PostgreSQL ILIKE substring queries.
 * @param {string} raw
 */
function escapeLikePattern(raw) {
  return raw.replace(/[,()]/g, " ").replace(/[%_\\]/g, "\\$&").trim();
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

    /** @type {{ tracks: Record<string, Record<string, any>>, queries: Record<string, { queryType: string, queryValue: string, videoIds: string[], nextPageToken: string | null, createdAt: string, updatedAt: string }> }} */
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
   * Checks whether an ISO timestamp is stale relative to `maxAgeMs`.
   * @param {string | null | undefined} timestamp
   * @param {number | undefined} maxAgeMs
   */
  isExpired(timestamp, maxAgeMs) {
    if (!maxAgeMs || maxAgeMs <= 0) return false;
    if (!timestamp) return true;
    const ms = Date.parse(timestamp);
    if (!Number.isFinite(ms)) return true;
    return Date.now() - ms >= maxAgeMs;
  }

  /**
   * Looks up a previously stored query result in the database.
   * When `maxAgeMs` is supplied (e.g. 24h for daily trending/recommend refresh),
   * returns `null` once expired so the caller performs its daily update.
   * @param {string} cacheKey
   * @param {{ maxAgeMs?: number }} [options]
   * @returns {Promise<{ items: Array<Record<string, any>>, nextPageToken?: string | null, updatedAt?: string } | null>}
   */
  async findQuery(cacheKey, { maxAgeMs } = {}) {
    if (this.client) {
      try {
        const { data: queryRow, error: queryErr } = await this.client
          .from("youtube_query_cache")
          .select("video_ids, next_page_token, updated_at, created_at")
          .eq("cache_key", cacheKey)
          .maybeSingle();

        if (!queryErr && queryRow) {
          const stamp = queryRow.updated_at || queryRow.created_at;
          if (this.isExpired(stamp, maxAgeMs)) {
            return null;
          }
          const ids = Array.isArray(queryRow.video_ids) ? queryRow.video_ids : [];
          if (!ids.length) {
            return {
              items: [],
              nextPageToken: queryRow.next_page_token || null,
              updatedAt: stamp
            };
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
              updatedAt: stamp,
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

    const localStamp = localEntry.updatedAt || localEntry.createdAt;
    if (this.isExpired(localStamp, maxAgeMs)) {
      return null;
    }

    const ordered = localEntry.videoIds
      .map((id) => this.localDb.tracks[id])
      .filter(Boolean);

    return {
      items: ordered,
      updatedAt: localStamp,
      ...(localEntry.nextPageToken !== undefined
        ? { nextPageToken: localEntry.nextPageToken }
        : {})
    };
  }

  /**
   * Searches directly inside stored `youtube_tracks` by title or channel name.
   * Allows serving searches directly from the database without calling YouTube API
   * whenever matching tracks already exist.
   * @param {string} rawQuery
   * @param {number} [limit]
   * @returns {Promise<Array<Record<string, any>>>}
   */
  async searchTracksInDb(rawQuery, limit = 20) {
    const q = String(rawQuery || "").trim();
    if (q.length < 2) return [];

    if (this.client) {
      try {
        const pattern = `%${escapeLikePattern(q)}%`;
        const { data, error } = await this.client
          .from("youtube_tracks")
          .select("*")
          .or(`title.ilike.${pattern},channel_title.ilike.${pattern}`)
          .order("created_at", { ascending: false })
          .limit(limit);

        if (!error && Array.isArray(data) && data.length > 0) {
          return data.map((row) => this.mapDbRowToTrack(row));
        }
      } catch (err) {
        this.logger?.error("Supabase track search failed", { error: err?.message });
      }
    }

    const lower = q.toLowerCase();
    const tokens = lower.split(/\s+/).filter(Boolean);
    const matches = Object.values(this.localDb.tracks).filter((track) => {
      const haystack = `${track.title || ""} ${track.channelTitle || ""}`.toLowerCase();
      return tokens.every((tok) => haystack.includes(tok));
    });

    return matches.slice(0, limit);
  }

  /**
   * Looks up a single track by YouTube `video_id` from Supabase or local DB.
   * @param {string} videoId
   * @returns {Promise<Record<string, any> | null>}
   */
  async findTrackById(videoId) {
    if (!videoId) return null;

    if (this.client) {
      try {
        const { data, error } = await this.client
          .from("youtube_tracks")
          .select("video_id, title, channel_title, description, thumbnail, published_at, view_count, url")
          .eq("video_id", videoId)
          .maybeSingle();

        if (!error && data) {
          const track = {
            id: data.video_id,
            title: data.title,
            channelTitle: data.channel_title,
            description: data.description || "",
            thumbnail: data.thumbnail || "",
            publishedAt: data.published_at || null,
            viewCount: data.view_count ?? null,
            url: data.url || `https://www.youtube.com/watch?v=${data.video_id}`
          };
          this.localDb.tracks[videoId] = track;
          return track;
        }
      } catch (err) {
        this.logger?.warn("Supabase findTrackById failed; falling back to local cache", {
          videoId,
          error: err?.message
        });
      }
    }

    return this.localDb.tracks[videoId] || null;
  }

  /**
   * Saves a single clicked track into `youtube_tracks` ONLY if its `video_id` does not already exist.
   * Checks the database first; if already present, skips insertion cleanly.
   * @param {Record<string, any>} track
   * @returns {Promise<{ saved: boolean, existed: boolean, videoId: string }>}
   */
  async saveTrackIfNotExists(track) {
    const videoId = track.id;

    if (this.client) {
      try {
        const { data: existing, error: checkErr } = await this.client
          .from("youtube_tracks")
          .select("video_id")
          .eq("video_id", videoId)
          .maybeSingle();

        if (!checkErr && existing) {
          if (!this.localDb.tracks[videoId]) {
            this.localDb.tracks[videoId] = track;
            this.flushLocalDb();
          }
          return { saved: false, existed: true, videoId };
        }

        const { error: insertErr } = await this.client.from("youtube_tracks").upsert(
          {
            video_id: videoId,
            title: track.title,
            channel_title: track.channelTitle || "Unknown artist",
            description: track.description || "",
            thumbnail: track.thumbnail || "",
            published_at: track.publishedAt || null,
            view_count: track.viewCount ?? null,
            url: track.url || `https://www.youtube.com/watch?v=${videoId}`
          },
          { onConflict: "video_id", ignoreDuplicates: true }
        );

        if (insertErr) {
          this.logger?.error("Failed to save clicked track to Supabase", {
            videoId,
            errorCode: insertErr.code
          });
        } else {
          this.localDb.tracks[videoId] = track;
          this.flushLocalDb();
          return { saved: true, existed: false, videoId };
        }
      } catch (err) {
        this.logger?.error("Supabase saveTrackIfNotExists error", { error: err?.message });
      }
    }

    if (this.localDb.tracks[videoId]) {
      return { saved: false, existed: true, videoId };
    }

    this.localDb.tracks[videoId] = track;
    this.flushLocalDb();
    return { saved: true, existed: false, videoId };
  }

  /**
   * Persists tracks and query mapping without duplicating existing tracks.
   * Existing `video_id` rows are skipped (`ON CONFLICT DO NOTHING`), while only brand-new
   * tracks are added. When `updateExistingQuery` is true (e.g. daily trending refresh),
   * updates `youtube_query_cache.video_ids` and `updated_at`.
   * @param {{
   *   cacheKey: string,
   *   queryType: "search" | "trending" | "recommend",
   *   queryValue: string,
   *   items: Array<Record<string, any>>,
   *   nextPageToken?: string | null,
   *   updateExistingQuery?: boolean
   * }} payload
   */
  async saveQuery({
    cacheKey,
    queryType,
    queryValue,
    items,
    nextPageToken = null,
    updateExistingQuery = false
  }) {
    const uniqueItems = deduplicateTracks(items);
    const videoIds = uniqueItems.map((t) => t.id);
    const nowIso = new Date().toISOString();
    let insertedTracks = 0;
    let skippedTracks = 0;
    /** @type {Array<Record<string, any>>} */
    let newTracks = [];

    // 1. Persist to Supabase PostgreSQL (ON CONFLICT (video_id) DO NOTHING — zero duplicate tracks)
    if (this.client) {
      try {
        if (uniqueItems.length > 0) {
          const { data: existingRows } = await this.client
            .from("youtube_tracks")
            .select("video_id")
            .in("video_id", videoIds);

          const existingIds = new Set((existingRows || []).map((r) => r.video_id));
          newTracks = uniqueItems.filter((t) => !existingIds.has(t.id));
          insertedTracks = newTracks.length;
          skippedTracks = uniqueItems.length - newTracks.length;

          if (newTracks.length > 0) {
            const trackRows = newTracks.map((t) => ({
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
              this.logger?.error("Failed to save new youtube_tracks to Supabase", {
                errorCode: trackErr.code
              });
            }
          }
        }

        const { error: queryErr } = await this.client.from("youtube_query_cache").upsert(
          {
            cache_key: cacheKey,
            query_type: queryType,
            query_value: queryValue,
            video_ids: videoIds,
            next_page_token: nextPageToken,
            updated_at: nowIso
          },
          { onConflict: "cache_key", ignoreDuplicates: !updateExistingQuery }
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

    // 2. Persist to local deduplicated store (skip already existing track IDs)
    let dirty = false;
    /** @type {Array<Record<string, any>>} */
    const localNewTracks = [];
    for (const item of uniqueItems) {
      if (!this.localDb.tracks[item.id]) {
        this.localDb.tracks[item.id] = item;
        localNewTracks.push(item);
        dirty = true;
      }
    }

    if (!this.client) {
      newTracks = localNewTracks;
      insertedTracks = localNewTracks.length;
      skippedTracks = uniqueItems.length - localNewTracks.length;
    }

    if (!this.localDb.queries[cacheKey] || updateExistingQuery) {
      const existingCreated = this.localDb.queries[cacheKey]?.createdAt || nowIso;
      this.localDb.queries[cacheKey] = {
        queryType,
        queryValue,
        videoIds,
        nextPageToken,
        createdAt: existingCreated,
        updatedAt: nowIso
      };
      dirty = true;
    }

    if (dirty) {
      this.flushLocalDb();
    }

    return { insertedTracks, skippedTracks, newTracks };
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
