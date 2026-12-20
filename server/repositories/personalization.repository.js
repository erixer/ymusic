import { createClient } from "@supabase/supabase-js";

/**
 * Per-user listening history & preference repository (`public.user_listening_history` & `public.user_profiles`).
 * Strictly scoped to verified `userId` derived from JWT on the server.
 */
export class PersonalizationRepository {
  /**
   * @param {{
   *   supabaseUrl?: string,
   *   supabaseServiceRoleKey?: string,
   *   logger?: ReturnType<typeof import("../utils/logger.js").createLogger>
   * }} [options]
   */
  constructor({ supabaseUrl = "", supabaseServiceRoleKey = "", logger } = {}) {
    this.logger = logger;
    this.client =
      supabaseUrl && supabaseServiceRoleKey && !supabaseUrl.includes("YOUR_PROJECT")
        ? createClient(supabaseUrl, supabaseServiceRoleKey, {
            auth: { persistSession: false, autoRefreshToken: false }
          })
        : null;

    /** @type {Map<string, Map<string, Record<string, any>>>} */
    this.memoryHistory = new Map();
    /** @type {Map<string, string[]>} */
    this.memoryGenres = new Map();
  }

  /**
   * Increments play_count for `(userId, track.id)` and updates `last_played_at`.
   * @param {string} userId
   * @param {{ id: string, title: string, channelTitle?: string, thumbnail?: string, genre?: string }} track
   */
  async recordPlay(userId, track) {
    const nowIso = new Date().toISOString();

    if (this.client) {
      try {
        const { data: existing } = await this.client
          .from("user_listening_history")
          .select("play_count")
          .eq("user_id", userId)
          .eq("video_id", track.id)
          .maybeSingle();

        const nextCount = (existing?.play_count || 0) + 1;
        const { error } = await this.client.from("user_listening_history").upsert(
          {
            user_id: userId,
            video_id: track.id,
            title: track.title,
            channel_title: track.channelTitle || "Unknown artist",
            thumbnail: track.thumbnail || "",
            genre: track.genre || "Music",
            play_count: nextCount,
            last_played_at: nowIso
          },
          { onConflict: "user_id,video_id" }
        );

        if (!error) {
          return { videoId: track.id, playCount: nextCount };
        }
        this.logger?.error("Failed to record play in Supabase", { errorCode: error.code });
      } catch (err) {
        this.logger?.error("Supabase recordPlay error", { error: err?.message });
      }
    }

    let userMap = this.memoryHistory.get(userId);
    if (!userMap) {
      userMap = new Map();
      this.memoryHistory.set(userId, userMap);
    }
    const prev = userMap.get(track.id);
    const nextCount = (prev?.playCount || 0) + 1;
    userMap.set(track.id, {
      id: track.id,
      title: track.title,
      channelTitle: track.channelTitle || "Unknown artist",
      thumbnail: track.thumbnail || "",
      genre: track.genre || "Music",
      playCount: nextCount,
      lastPlayedAt: nowIso,
      url: `https://www.youtube.com/watch?v=${track.id}`
    });
    return { videoId: track.id, playCount: nextCount };
  }

  /**
   * Returns a user's most-played tracks strictly scoped to `userId`.
   * @param {string} userId
   * @param {number} [limit]
   */
  async getUserHistory(userId, limit = 30) {
    if (this.client) {
      try {
        const { data, error } = await this.client
          .from("user_listening_history")
          .select("video_id, title, channel_title, thumbnail, genre, play_count, last_played_at")
          .eq("user_id", userId)
          .order("play_count", { ascending: false })
          .order("last_played_at", { ascending: false })
          .limit(limit);

        if (!error && Array.isArray(data)) {
          return data.map((row) => ({
            id: row.video_id,
            title: row.title,
            channelTitle: row.channel_title || "Unknown artist",
            thumbnail: row.thumbnail || "",
            genre: row.genre || "Music",
            playCount: row.play_count || 1,
            lastPlayedAt: row.last_played_at,
            url: `https://www.youtube.com/watch?v=${row.video_id}`
          }));
        }
      } catch (err) {
        this.logger?.error("Supabase getUserHistory error", { error: err?.message });
      }
    }

    const userMap = this.memoryHistory.get(userId);
    if (!userMap) return [];
    return [...userMap.values()]
      .sort((a, b) => b.playCount - a.playCount || b.lastPlayedAt.localeCompare(a.lastPlayedAt))
      .slice(0, limit);
  }

  /**
   * Returns the user's preferred music genres from `public.user_profiles`.
   * @param {string} userId
   * @returns {Promise<string[]>}
   */
  async getUserFavoriteGenres(userId) {
    if (this.client) {
      try {
        const { data, error } = await this.client
          .from("user_profiles")
          .select("favorite_genres")
          .eq("id", userId)
          .maybeSingle();

        if (!error && Array.isArray(data?.favorite_genres)) {
          return data.favorite_genres;
        }
      } catch (err) {
        this.logger?.error("Supabase getUserFavoriteGenres error", { error: err?.message });
      }
    }

    return this.memoryGenres.get(userId) || [];
  }

  /**
   * Sets genres in memory (used by deterministic tests without live Supabase).
   * @param {string} userId
   * @param {string[]} genres
   */
  setMemoryGenres(userId, genres) {
    this.memoryGenres.set(userId, genres);
  }

  /**
   * Fetches catalog tracks enriched with album genre tags for personalized ranking.
   * @param {number} [limit]
   */
  async getCatalogCandidates(limit = 60) {
    if (!this.client) return [];

    try {
      const [tracksRes, albumJoinsRes] = await Promise.all([
        this.client
          .from("youtube_tracks")
          .select("video_id, title, channel_title, description, thumbnail, published_at, url")
          .order("created_at", { ascending: false })
          .limit(limit),
        this.client.from("album_tracks").select("video_id, albums(genre)")
      ]);

      /** @type {Map<string, string>} */
      const genreByVideo = new Map();
      for (const row of albumJoinsRes.data || []) {
        const albumObj = /** @type {any} */ (row.albums);
        if (row.video_id && albumObj?.genre) {
          genreByVideo.set(row.video_id, albumObj.genre);
        }
      }

      return (tracksRes.data || []).map((row) => ({
        id: row.video_id,
        title: row.title,
        channelTitle: row.channel_title || "Unknown artist",
        description: row.description || "",
        thumbnail: row.thumbnail || "",
        publishedAt: row.published_at || null,
        genre: genreByVideo.get(row.video_id) || "Music",
        url: row.url || `https://www.youtube.com/watch?v=${row.video_id}`
      }));
    } catch (err) {
      this.logger?.error("Supabase getCatalogCandidates error", { error: err?.message });
      return [];
    }
  }
}
