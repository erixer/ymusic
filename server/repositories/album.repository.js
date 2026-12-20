import { createClient } from "@supabase/supabase-js";

/**
 * Reads curated music albums and their ordered tracklists from Supabase (`public.albums`, `public.album_tracks`, `public.youtube_tracks`).
 */
export class AlbumRepository {
  /**
   * @param {{
   *   supabaseUrl?: string,
   *   supabaseKey?: string,
   *   logger?: ReturnType<typeof import("../utils/logger.js").createLogger>
   * }} [options]
   */
  constructor({ supabaseUrl = "", supabaseKey = "", logger } = {}) {
    this.logger = logger;
    this.client =
      supabaseUrl && supabaseKey && !supabaseUrl.includes("YOUR_PROJECT")
        ? createClient(supabaseUrl, supabaseKey, {
            auth: { persistSession: false, autoRefreshToken: false }
          })
        : null;
  }

  /**
   * Returns all albums with their ordered `tracks` arrays.
   */
  async listAlbums() {
    if (!this.client) return [];

    try {
      const [albumsRes, joinsRes] = await Promise.all([
        this.client.from("albums").select("*").order("created_at", { ascending: true }),
        this.client
          .from("album_tracks")
          .select("album_id, track_number, video_id, youtube_tracks(*)")
          .order("track_number", { ascending: true })
      ]);

      if (albumsRes.error || joinsRes.error) {
        this.logger?.error("Failed to fetch albums from Supabase", {
          albumsErr: albumsRes.error?.code,
          joinsErr: joinsRes.error?.code
        });
        return [];
      }

      /** @type {Map<string, Array<Record<string, any>>>} */
      const tracksByAlbum = new Map();
      for (const row of joinsRes.data || []) {
        const yt = /** @type {any} */ (row.youtube_tracks);
        if (!yt?.video_id) continue;
        const list = tracksByAlbum.get(row.album_id) || [];
        list.push({
          id: yt.video_id,
          title: yt.title,
          channelTitle: yt.channel_title || "Unknown artist",
          description: yt.description || "",
          thumbnail: yt.thumbnail || "",
          publishedAt: yt.published_at || null,
          viewCount: yt.view_count || null,
          url: yt.url || `https://www.youtube.com/watch?v=${yt.video_id}`,
          trackNumber: row.track_number
        });
        tracksByAlbum.set(row.album_id, list);
      }

      return (albumsRes.data || []).map((album) => ({
        id: album.id,
        title: album.title,
        artist: album.artist,
        description: album.description || "",
        coverUrl: album.cover_url || "",
        releaseYear: album.release_year,
        genre: album.genre || "Music",
        tracks: tracksByAlbum.get(album.id) || []
      }));
    } catch (err) {
      this.logger?.error("AlbumRepository listAlbums error", { error: err?.message });
      return [];
    }
  }
}
