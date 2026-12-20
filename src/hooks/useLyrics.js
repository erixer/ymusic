import { useCallback, useEffect, useMemo, useState } from "react";
import { getLyrics } from "../lib/api.js";
import { parseLrc } from "../utils/lyrics.js";

const OFFSET_STORAGE_KEY = "mf:lyric-offsets";

function readOffsets() {
  try {
    const raw = localStorage.getItem(OFFSET_STORAGE_KEY);
    return raw ? JSON.parse(raw) : {};
  } catch {
    return {};
  }
}

/**
 * Fetches synced or plain lyrics for the currently playing track (passing videoId + duration
 * for tight vocal matching) and manages per-track persistent sync offset fine-tuning.
 * @param {import("../types/music.types.js").Track | null} track
 * @param {number} [duration]
 */
export function useLyrics(track, duration = 0) {
  const trackId = track?.id || "";
  const trackTitle = track?.title || "";
  const trackArtist = track?.channelTitle || "";
  const roundedDuration = duration > 0 ? Math.round(duration) : 0;

  const [state, setState] = useState({
    trackId: "",
    lyrics: null,
    error: ""
  });

  const [offsetsMap, setOffsetsMap] = useState(readOffsets);

  useEffect(() => {
    if (!trackId || !trackTitle) return undefined;

    let active = true;
    getLyrics({
      videoId: trackId,
      title: trackTitle,
      artist: trackArtist,
      duration: roundedDuration || undefined
    })
      .then((data) => {
        if (active) setState({ trackId, lyrics: data, error: "" });
      })
      .catch((err) => {
        if (active) setState({ trackId, lyrics: null, error: err.message || "Gagal memuat lirik" });
      });

    return () => {
      active = false;
    };
  }, [trackId, trackTitle, trackArtist, roundedDuration]);

  const syncOffset = trackId && typeof offsetsMap[trackId] === "number" ? offsetsMap[trackId] : 0;

  const nudgeSyncOffset = useCallback(
    (deltaSeconds) => {
      if (!trackId) return;
      setOffsetsMap((prev) => {
        const current = typeof prev[trackId] === "number" ? prev[trackId] : 0;
        const nextVal = Math.max(-30, Math.min(30, Number((current + deltaSeconds).toFixed(2))));
        const nextMap = { ...prev, [trackId]: nextVal };
        try {
          localStorage.setItem(OFFSET_STORAGE_KEY, JSON.stringify(nextMap));
        } catch {
          // ignore storage quota errors
        }
        return nextMap;
      });
    },
    [trackId]
  );

  const resetSyncOffset = useCallback(() => {
    if (!trackId) return;
    setOffsetsMap((prev) => {
      const nextMap = { ...prev };
      delete nextMap[trackId];
      try {
        localStorage.setItem(OFFSET_STORAGE_KEY, JSON.stringify(nextMap));
      } catch {
        // ignore storage quota errors
      }
      return nextMap;
    });
  }, [trackId]);

  const isCurrent = Boolean(trackId && state.trackId === trackId);
  const loading = Boolean(trackId && trackTitle && !isCurrent);
  const lyrics = isCurrent ? state.lyrics : null;
  const error = isCurrent ? state.error : "";

  const syncedLines = useMemo(() => parseLrc(lyrics?.syncedLyrics), [lyrics]);

  const plainLines = useMemo(() => {
    if (!lyrics?.plainLyrics) return [];
    return lyrics.plainLyrics.split(/\r?\n/);
  }, [lyrics]);

  return {
    lyrics,
    syncedLines,
    plainLines,
    loading,
    error,
    syncOffset,
    nudgeSyncOffset,
    resetSyncOffset
  };
}
