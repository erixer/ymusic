import { useCallback, useEffect, useRef, useState } from "react";
import { pickRandomTrack, selectNextTrack } from "../services/library.service.js";
import { PLAYBACK_RATES } from "../constants/app.constants.js";

/**
 * Manages playback state, live timeline progress, seek, volume, Next & Previous (Reverse),
 * album sequential order vs automatic random next outside albums, playback speed, and sleep timer.
 * @param {{
 *   queue: import("../types/music.types.js").Track[],
 *   setQueue: Function,
 *   catalogPool?: import("../types/music.types.js").Track[],
 *   onTrackPlay?: (track: import("../types/music.types.js").Track) => void,
 *   onSleepTimerExpired?: () => void
 * }} options
 */
export function usePlayer({
  queue,
  setQueue,
  catalogPool = [],
  onTrackPlay,
  onSleepTimerExpired
}) {
  const [track, setTrack] = useState(null);
  const [history, setHistory] = useState([]);
  /** @type {[{ type: "general" | "album", albumId?: string, albumTitle?: string, tracks?: import("../types/music.types.js").Track[] }, Function]} */
  const [playbackContext, setPlaybackContext] = useState({ type: "general" });
  const [player, setPlayer] = useState(null);
  const [playing, setPlaying] = useState(false);
  const [shuffle, setShuffle] = useState(false);
  const [repeat, setRepeat] = useState(false);
  const [playerError, setPlayerError] = useState("");
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(0);
  const [volume, setVolume] = useState(80);
  const [muted, setMuted] = useState(false);
  const [playbackRate, setPlaybackRate] = useState(1);
  const [sleepTimerMinutes, setSleepTimerMinutes] = useState(0);

  const sleepTimeoutRef = useRef(null);

  const playTrack = useCallback(
    (nextTrackItem, { recordHistory = true, context = undefined } = {}) => {
      setPlayerError("");
      setCurrentTime(0);
      setDuration(0);
      if (context !== undefined) {
        setPlaybackContext(context);
      }
      if (recordHistory && track && track.id !== nextTrackItem.id) {
        setHistory((prev) => [track, ...prev].slice(0, 30));
      }
      setTrack(nextTrackItem);
      setPlaying(true);
      onTrackPlay?.(nextTrackItem);

      if (player) {
        if (track?.id === nextTrackItem.id) {
          player.seekTo?.(0, true);
          player.playVideo?.();
        } else {
          // Mark transition & load exactly ONCE synchronously inside the user gesture for reliable autoplay
          player.__mfMarkTransition?.(nextTrackItem.id);
          player.loadVideoById?.(nextTrackItem.id);
          player.playVideo?.();
        }
      }
    },
    [player, track, onTrackPlay]
  );

  const playAlbumTrack = useCallback(
    (album, selectedTrack) => {
      const target = selectedTrack || album?.tracks?.[0];
      if (!target) return;
      playTrack(target, {
        context: {
          type: "album",
          albumId: album.id,
          albumTitle: album.title,
          tracks: album.tracks || []
        }
      });
    },
    [playTrack]
  );

  const playGeneralTrack = useCallback(
    (selectedTrack) => {
      playTrack(selectedTrack, { context: { type: "general" } });
    },
    [playTrack]
  );

  const play = useCallback(() => {
    if (!track) return;
    setPlaying(true);
    player?.playVideo?.();
  }, [player, track]);

  const pause = useCallback(() => {
    if (!track) return;
    setPlaying(false);
    player?.pauseVideo?.();
  }, [player, track]);

  const togglePlay = useCallback(() => {
    if (!track) return;
    setPlaying((prev) => {
      const next = !prev;
      if (next) {
        player?.playVideo?.();
      } else {
        player?.pauseVideo?.();
      }
      return next;
    });
  }, [player, track]);

  const previousTrack = useCallback(() => {
    if (!track) return;

    // Album mode: go to previous track in exact album order
    if (playbackContext.type === "album" && playbackContext.tracks?.length) {
      const idx = playbackContext.tracks.findIndex((t) => t.id === track.id);
      if (idx > 0) {
        playTrack(playbackContext.tracks[idx - 1], { recordHistory: false });
        return;
      }
    }

    // General mode: go back through playback history immediately
    if (history.length > 0) {
      const [prev, ...rest] = history;
      setHistory(rest);
      setQueue((old) => [track, ...old]);
      playTrack(prev, { recordHistory: false });
      return;
    }

    // Fallback when at very first track: replay from start and ensure playing
    setCurrentTime(0);
    setPlaying(true);
    player?.seekTo?.(0, true);
    player?.playVideo?.();
  }, [track, playbackContext, history, player, setQueue, playTrack]);

  const nextTrack = useCallback(() => {
    // 1. Album mode: ALWAYS play the next track in exact album order
    if (playbackContext.type === "album" && playbackContext.tracks?.length && track) {
      const idx = playbackContext.tracks.findIndex((t) => t.id === track.id);
      if (idx >= 0 && idx + 1 < playbackContext.tracks.length) {
        playTrack(playbackContext.tracks[idx + 1]);
        return;
      }
      if (repeat) {
        playTrack(playbackContext.tracks[0]);
      } else {
        setPlaying(false);
        player?.pauseVideo?.();
      }
      return;
    }

    // 2. Explicit user queue takes priority if non-empty
    if (queue.length > 0) {
      const { next, remaining } = selectNextTrack(queue, shuffle);
      if (next) {
        setQueue(remaining);
        playTrack(next);
        return;
      }
    }

    // 3. Outside album mode with empty queue: automatically pick a RANDOM next track from catalog
    const randomNext = pickRandomTrack(catalogPool, track?.id);
    if (randomNext) {
      playTrack(randomNext);
      return;
    }

    setPlaying(false);
    player?.pauseVideo?.();
  }, [playbackContext, track, repeat, queue, shuffle, setQueue, catalogPool, player, playTrack]);

  const handleTrackEnded = useCallback(() => {
    if (repeat && playbackContext.type !== "album") {
      setCurrentTime(0);
      setPlaying(true);
      player?.seekTo?.(0, true);
      player?.playVideo?.();
    } else {
      nextTrack();
    }
  }, [repeat, playbackContext.type, player, nextTrack]);

  const seekTo = useCallback(
    (seconds) => {
      const clamped = Math.max(0, Number(seconds) || 0);
      setCurrentTime(clamped);
      player?.seekTo?.(clamped, true);
    },
    [player]
  );

  const changeVolume = useCallback(
    (nextVolume) => {
      const clamped = Math.max(0, Math.min(100, Number(nextVolume) || 0));
      setVolume(clamped);
      if (clamped > 0 && muted) {
        setMuted(false);
        player?.unMute?.();
      }
      player?.setVolume?.(clamped);
    },
    [player, muted]
  );

  const toggleMute = useCallback(() => {
    setMuted((prev) => {
      const next = !prev;
      if (next) {
        player?.mute?.();
      } else {
        player?.unMute?.();
        player?.setVolume?.(volume);
      }
      return next;
    });
  }, [player, volume]);

  const cyclePlaybackRate = useCallback(() => {
    setPlaybackRate((prev) => {
      const idx = PLAYBACK_RATES.indexOf(prev);
      const nextRate = PLAYBACK_RATES[(idx + 1) % PLAYBACK_RATES.length];
      player?.setPlaybackRate?.(nextRate);
      return nextRate;
    });
  }, [player]);

  const setSleepTimer = useCallback(
    (minutes) => {
      if (sleepTimeoutRef.current) {
        window.clearTimeout(sleepTimeoutRef.current);
        sleepTimeoutRef.current = null;
      }
      setSleepTimerMinutes(minutes);
      if (minutes > 0) {
        sleepTimeoutRef.current = window.setTimeout(() => {
          setPlaying(false);
          player?.pauseVideo?.();
          setSleepTimerMinutes(0);
          onSleepTimerExpired?.();
        }, minutes * 60 * 1000);
      }
    },
    [player, onSleepTimerExpired]
  );

  useEffect(() => {
    return () => {
      if (sleepTimeoutRef.current) {
        window.clearTimeout(sleepTimeoutRef.current);
      }
    };
  }, []);

  useEffect(() => {
    if (!player) return;
    player.setVolume?.(volume);
    player.setPlaybackRate?.(playbackRate);
  }, [player, volume, playbackRate]);

  useEffect(() => {
    if (!player || !track) return undefined;
    const poll = () => {
      const cur = Number(player.getCurrentTime?.() ?? 0);
      const dur = Number(player.getDuration?.() ?? 0);
      if (Number.isFinite(cur)) setCurrentTime(cur);
      if (Number.isFinite(dur) && dur > 0) setDuration(dur);
    };
    poll();
    // 80ms high-precision polling keeps synced lyrics tightly locked to vocals
    const timer = window.setInterval(poll, 80);
    return () => window.clearInterval(timer);
  }, [player, track]);

  return {
    track,
    playbackContext,
    player,
    setPlayer,
    playing,
    setPlaying,
    play,
    pause,
    togglePlay,
    shuffle,
    setShuffle,
    repeat,
    setRepeat,
    playerError,
    setPlayerError,
    currentTime,
    duration,
    volume,
    muted,
    playbackRate,
    sleepTimerMinutes,
    playTrack: playGeneralTrack,
    playAlbumTrack,
    previousTrack,
    nextTrack,
    handleTrackEnded,
    seekTo,
    changeVolume,
    toggleMute,
    cyclePlaybackRate,
    setSleepTimer
  };
}
