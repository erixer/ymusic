import { useEffect } from "react";

/**
 * Integrates YMusic with the browser & OS Media Session API for Android/iOS lock-screen
 * artwork, notification media controls, Bluetooth/headset buttons, and background resume.
 *
 * @param {{
 *   track: import("../types/music.types.js").Track | null,
 *   albumTitle?: string,
 *   playing: boolean,
 *   currentTime: number,
 *   duration: number,
 *   playbackRate?: number,
 *   onPlay?: () => void,
 *   onPause?: () => void,
 *   onPrevious?: () => void,
 *   onNext?: () => void,
 *   onSeek?: (seconds: number) => void
 * }} options
 */
export function useMediaSession({
  track,
  albumTitle = "YMusic",
  playing,
  currentTime,
  duration,
  playbackRate = 1,
  onPlay,
  onPause,
  onPrevious,
  onNext,
  onSeek
}) {
  // 1. Update lock-screen & notification metadata (title, artist, album, artwork)
  useEffect(() => {
    if (typeof navigator === "undefined" || !("mediaSession" in navigator)) return;
    if (!track) {
      navigator.mediaSession.metadata = null;
      navigator.mediaSession.playbackState = "none";
      return;
    }

    const artwork = [];
    if (track.thumbnail) {
      artwork.push({ src: track.thumbnail, sizes: "480x360", type: "image/jpeg" });
    }
    if (track.id) {
      artwork.push({
        src: `https://i.ytimg.com/vi/${track.id}/hqdefault.jpg`,
        sizes: "480x360",
        type: "image/jpeg"
      });
    }

    if (typeof MediaMetadata !== "undefined") {
      navigator.mediaSession.metadata = new MediaMetadata({
        title: track.title || "YMusic",
        artist: track.channelTitle || "YMusic",
        album: albumTitle || "YMusic",
        artwork
      });
    }
  }, [track, albumTitle]);

  // 2. Sync playback state ("playing" | "paused")
  useEffect(() => {
    if (typeof navigator === "undefined" || !("mediaSession" in navigator) || !track) return;
    navigator.mediaSession.playbackState = playing ? "playing" : "paused";
  }, [playing, track]);

  // 3. Sync timeline position on OS lock-screen scrubber
  useEffect(() => {
    if (
      typeof navigator === "undefined" ||
      !("mediaSession" in navigator) ||
      typeof navigator.mediaSession.setPositionState !== "function"
    ) {
      return;
    }
    if (!track || !Number.isFinite(duration) || duration <= 0) return;

    const safePosition = Math.max(0, Math.min(duration, Number(currentTime) || 0));
    const safeRate = Number.isFinite(playbackRate) && playbackRate > 0 ? playbackRate : 1;

    try {
      navigator.mediaSession.setPositionState({
        duration,
        playbackRate: safeRate,
        position: safePosition
      });
    } catch {
      // Some mobile browsers throw if duration/position changes mid-transition
    }
  }, [track, currentTime, duration, playbackRate]);

  // 4. Register lock-screen, notification bar, and headset action handlers
  useEffect(() => {
    if (typeof navigator === "undefined" || !("mediaSession" in navigator)) return undefined;
    const ms = navigator.mediaSession;

    /** @type {Array<[MediaSessionAction, MediaSessionActionHandler | null]>} */
    const handlers = [
      ["play", () => onPlay?.()],
      ["pause", () => onPause?.()],
      ["previoustrack", () => onPrevious?.()],
      ["nexttrack", () => onNext?.()],
      [
        "seekto",
        (details) => {
          if (typeof details?.seekTime === "number" && Number.isFinite(details.seekTime)) {
            onSeek?.(details.seekTime);
          }
        }
      ],
      [
        "seekbackward",
        (details) => {
          const offset = details?.seekOffset || 10;
          onSeek?.(Math.max(0, (currentTime || 0) - offset));
        }
      ],
      [
        "seekforward",
        (details) => {
          const offset = details?.seekOffset || 10;
          const nextPos = (currentTime || 0) + offset;
          onSeek?.(duration > 0 ? Math.min(duration, nextPos) : nextPos);
        }
      ]
    ];

    for (const [action, handler] of handlers) {
      try {
        ms.setActionHandler(action, handler);
      } catch {
        // Ignore unsupported MediaSession actions on older browsers
      }
    }

    return () => {
      for (const [action] of handlers) {
        try {
          ms.setActionHandler(action, null);
        } catch {
          // Ignore cleanup errors
        }
      }
    };
  }, [onPlay, onPause, onPrevious, onNext, onSeek, currentTime, duration]);
}
