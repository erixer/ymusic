import fs from "node:fs";
import path from "node:path";
import { createClient } from "@supabase/supabase-js";

const DEFAULT_LYRICS_DB_FILE = path.resolve(process.cwd(), "server/data/track-lyrics.json");

/**
 * Persistent, deduplicated repository for track lyrics (`public.track_lyrics` in Supabase
 * with automatic local JSON DB fallback when `supabaseServiceRoleKey` is not configured).
 */
export class LyricsRepository {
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
    persistFilePath = DEFAULT_LYRICS_DB_FILE,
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

    /** @type {Record<string, Record<string, any>>} */
    this.localDb = {};
    this.loadLocalDb();
  }

  loadLocalDb() {
    if (!this.persistFilePath) return;
    try {
      if (fs.existsSync(this.persistFilePath)) {
        const raw = fs.readFileSync(this.persistFilePath, "utf8");
        const parsed = JSON.parse(raw);
        if (parsed && typeof parsed === "object") {
          this.localDb = parsed;
        }
      }
    } catch (err) {
      this.logger?.warn("Failed to load local lyrics DB; starting fresh", { error: err?.message });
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
      this.logger?.error("Failed to persist local lyrics DB", { error: err?.message });
    }
  }

  /**
   * @param {Record<string, any>} row
   */
  mapRow(row) {
    return {
      videoId: row.video_id,
      found: Boolean(row.found),
      trackName: row.track_name,
      artistName: row.artist_name || "Unknown",
      syncedLyrics: row.synced_lyrics || null,
      plainLyrics: row.plain_lyrics || null,
      instrumental: Boolean(row.instrumental),
      source: "database"
    };
  }

  /**
   * Looks up stored lyrics by `video_id`. Returns `null` if not yet stored.
   * @param {string} videoId
   */
  async findByVideoId(videoId) {
    if (!videoId) return null;

    if (this.client) {
      try {
        const { data, error } = await this.client
          .from("track_lyrics")
          .select("*")
          .eq("video_id", videoId)
          .maybeSingle();

        if (!error && data) {
          return this.mapRow(data);
        }
      } catch (err) {
        this.logger?.error("Supabase lyrics lookup failed", { videoId, error: err?.message });
      }
    }

    const local = this.localDb[videoId];
    return local ? { ...local, source: "database" } : null;
  }

  /**
   * Saves lyrics for `video_id` ONLY if not already stored in the database.
   * @param {{
   *   videoId: string,
   *   trackName: string,
   *   artistName: string,
   *   found: boolean,
   *   syncedLyrics: string | null,
   *   plainLyrics: string | null,
   *   instrumental: boolean,
   *   source?: string
   * }} record
   * @returns {Promise<{ saved: boolean, existed: boolean, videoId: string }>}
   */
  async saveIfNotExists(record) {
    const { videoId } = record;
    if (!videoId) return { saved: false, existed: false, videoId: "" };

    if (this.client) {
      try {
        const { data: existing, error: checkErr } = await this.client
          .from("track_lyrics")
          .select("video_id")
          .eq("video_id", videoId)
          .maybeSingle();

        if (!checkErr && existing) {
          if (!this.localDb[videoId]) {
            this.localDb[videoId] = record;
            this.flushLocalDb();
          }
          return { saved: false, existed: true, videoId };
        }

        const { error: insertErr } = await this.client.from("track_lyrics").upsert(
          {
            video_id: videoId,
            track_name: record.trackName,
            artist_name: record.artistName || "Unknown",
            found: Boolean(record.found),
            synced_lyrics: record.syncedLyrics || null,
            plain_lyrics: record.plainLyrics || null,
            instrumental: Boolean(record.instrumental),
            source: record.source || "lrclib",
            updated_at: new Date().toISOString()
          },
          { onConflict: "video_id", ignoreDuplicates: true }
        );

        if (insertErr) {
          this.logger?.error("Failed to save track_lyrics to Supabase", {
            videoId,
            errorCode: insertErr.code
          });
        } else {
          this.localDb[videoId] = record;
          this.flushLocalDb();
          return { saved: true, existed: false, videoId };
        }
      } catch (err) {
        this.logger?.error("Supabase saveIfNotExists lyrics error", { error: err?.message });
      }
    }

    if (this.localDb[videoId]) {
      return { saved: false, existed: true, videoId };
    }

    this.localDb[videoId] = record;
    this.flushLocalDb();
    return { saved: true, existed: false, videoId };
  }

  getCount() {
    return Object.keys(this.localDb).length;
  }
}
