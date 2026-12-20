import { useEffect, useMemo, useState } from "react";
import { getLyrics } from "../lib/api.js";
import { parseLrc } from "../utils/lyrics.js";

/**
 * Fetches synced or plain lyrics for the currently playing track.
 * @param {import("../types/music.types.js").Track | null} track
 */
export function useLyrics(track) {
  const trackId = track?.id || "";
  const trackTitle = track?.title || "";
  const trackArtist = track?.channelTitle || "";

  const [state, setState] = useState({
    trackId: "",
    lyrics: null,
    error: ""
  });

  useEffect(() => {
    if (!trackId || !trackTitle) return undefined;

    let active = true;
    getLyrics({ videoId: trackId, title: trackTitle, artist: trackArtist })
      .then((data) => {
        if (active) setState({ trackId, lyrics: data, error: "" });
      })
      .catch((err) => {
        if (active) setState({ trackId, lyrics: null, error: err.message || "Gagal memuat lirik" });
      });

    return () => {
      active = false;
    };
  }, [trackId, trackTitle, trackArtist]);

  const isCurrent = Boolean(trackId && state.trackId === trackId);
  const loading = Boolean(trackId && trackTitle && !isCurrent);
  const lyrics = isCurrent ? state.lyrics : null;
  const error = isCurrent ? state.error : "";

  const syncedLines = useMemo(() => parseLrc(lyrics?.syncedLyrics), [lyrics]);

  const plainLines = useMemo(() => {
    if (!lyrics?.plainLyrics) return [];
    return lyrics.plainLyrics.split(/\r?\n/);
  }, [lyrics]);

  return { lyrics, syncedLines, plainLines, loading, error };
}
