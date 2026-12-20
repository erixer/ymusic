import { supabase, hasSupabase } from "../lib/supabase.js";

/**
 * Cloud library repository backed by Supabase PostgreSQL (`playlists`, `playlist_tracks`, `favorites`).
 * All queries are protected by PostgreSQL Row Level Security (`(select auth.uid()) = user_id`).
 */

/**
 * Loads the authenticated user's favorites and playlists (with tracks) from Supabase.
 * @param {string} userId
 */
export async function fetchUserCloudLibrary(userId) {
  if (!hasSupabase || !supabase || !userId) return null;

  const [favRes, plRes, ptRes] = await Promise.all([
    supabase
      .from("favorites")
      .select("video_id, title, channel_title, thumbnail, created_at")
      .eq("user_id", userId)
      .order("created_at", { ascending: false }),
    supabase
      .from("playlists")
      .select("id, name, created_at")
      .eq("user_id", userId)
      .order("created_at", { ascending: false }),
    supabase
      .from("playlist_tracks")
      .select("playlist_id, video_id, title, channel_title, thumbnail, created_at")
      .eq("user_id", userId)
      .order("created_at", { ascending: true })
  ]);

  if (favRes.error || plRes.error || ptRes.error) {
    return null;
  }

  const favorites = (favRes.data || []).map((row) => ({
    id: row.video_id,
    title: row.title,
    channelTitle: row.channel_title || "Unknown artist",
    thumbnail: row.thumbnail || "",
    url: `https://www.youtube.com/watch?v=${row.video_id}`
  }));

  /** @type {Map<string, Array<import("../types/music.types.js").Track>>} */
  const tracksByPlaylist = new Map();
  for (const row of ptRes.data || []) {
    const list = tracksByPlaylist.get(row.playlist_id) || [];
    list.push({
      id: row.video_id,
      title: row.title,
      channelTitle: row.channel_title || "Unknown artist",
      thumbnail: row.thumbnail || "",
      url: `https://www.youtube.com/watch?v=${row.video_id}`
    });
    tracksByPlaylist.set(row.playlist_id, list);
  }

  const playlists = (plRes.data || []).map((row) => ({
    id: row.id,
    name: row.name,
    tracks: tracksByPlaylist.get(row.id) || []
  }));

  return { favorites, playlists };
}

/**
 * @param {string} userId
 * @param {import("../types/music.types.js").Track} track
 */
export async function cloudAddFavorite(userId, track) {
  if (!hasSupabase || !supabase || !userId) return;
  await supabase.from("favorites").upsert(
    {
      user_id: userId,
      video_id: track.id,
      title: track.title,
      channel_title: track.channelTitle || null,
      thumbnail: track.thumbnail || null
    },
    { onConflict: "user_id,video_id", ignoreDuplicates: true }
  );
}

/**
 * @param {string} userId
 * @param {string} videoId
 */
export async function cloudRemoveFavorite(userId, videoId) {
  if (!hasSupabase || !supabase || !userId) return;
  await supabase.from("favorites").delete().eq("user_id", userId).eq("video_id", videoId);
}

/**
 * @param {string} userId
 * @param {{ id: string, name: string }} playlist
 */
export async function cloudCreatePlaylist(userId, playlist) {
  if (!hasSupabase || !supabase || !userId) return;
  await supabase.from("playlists").insert({
    id: playlist.id,
    user_id: userId,
    name: playlist.name
  });
}

/**
 * @param {string} userId
 * @param {string} playlistId
 */
export async function cloudDeletePlaylist(userId, playlistId) {
  if (!hasSupabase || !supabase || !userId) return;
  await supabase.from("playlists").delete().eq("user_id", userId).eq("id", playlistId);
}

/**
 * @param {string} userId
 * @param {string} playlistId
 * @param {import("../types/music.types.js").Track} track
 */
export async function cloudAddPlaylistTrack(userId, playlistId, track) {
  if (!hasSupabase || !supabase || !userId) return;
  await supabase.from("playlist_tracks").upsert(
    {
      playlist_id: playlistId,
      user_id: userId,
      video_id: track.id,
      title: track.title,
      channel_title: track.channelTitle || null,
      thumbnail: track.thumbnail || null
    },
    { onConflict: "playlist_id,video_id", ignoreDuplicates: true }
  );
}

/**
 * @param {string} userId
 * @param {string} playlistId
 * @param {string} videoId
 */
export async function cloudRemovePlaylistTrack(userId, playlistId, videoId) {
  if (!hasSupabase || !supabase || !userId) return;
  await supabase
    .from("playlist_tracks")
    .delete()
    .eq("user_id", userId)
    .eq("playlist_id", playlistId)
    .eq("video_id", videoId);
}
