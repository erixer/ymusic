import { useCallback, useEffect, useRef, useState } from "react";
import { selectNextTrack } from "../services/library.service.js";
import { PLAYBACK_RATES } from "../constants/app.constants.js";

/**
 * Manages playback state, live timeline progress, seek, volume, previous track history,
 * playback speed, sleep timer, shuffle, and repeat controls.
 * @param {{
 *   queue: import("../types/music.types.js").Track[],
 *   setQueue: Function,
 *   onTrackPlay?: (track: import("../types/music.types.js").Track) => void,
 *   onSleepTimerExpired?: () => void
 * }} options
 */
export function usePlayer({ queue, setQueue, onTrackPlay, onSleepTimerExpired }) {
  const [track, setTrack] = useState(null);
  const [history, setHistory] = useState([]);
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
    (nextTrackItem, { recordHistory = true } = {}) => {
      setPlayerError("");
      setCurrentTime(0);
      setDuration(0);
      if (recordHistory && track && track.id !== nextTrackItem.id) {
        setHistory((prev) => [track, ...prev].slice(0, 30));
      }
      setTrack(nextTrackItem);
      setPlaying(true);
      onTrackPlay?.(nextTrackItem);
      if (player && track?.id === nextTrackItem.id) {
        player.seekTo?.(0, true);
        player.playVideo?.();
      }
    },
    [player, track, onTrackPlay]
  );

  const previousTrack = useCallback(() => {
    if (!track) return;
    // Spotify behavior: if > 3 seconds into song (or no history), restart current track
    if (currentTime > 3 || !history.length) {
      setCurrentTime(0);
      player?.seekTo?.(0, true);
      player?.playVideo?.();
      setPlaying(true);
      return;
    }
    const [prev, ...rest] = history;
    setHistory(rest);
    setQueue((old) => [track, ...old]);
    playTrack(prev, { recordHistory: false });
  }, [track, currentTime, history, player, setQueue, playTrack]);

  const nextTrack = useCallback(() => {
    const { next, remaining } = selectNextTrack(queue, shuffle);
    if (!next) {
      setPlaying(false);
      return;
    }
    setQueue(remaining);
    playTrack(next);
  }, [queue, shuffle, setQueue, playTrack]);

  const handleTrackEnded = useCallback(() => {
    if (repeat) {
      setCurrentTime(0);
      player?.seekTo?.(0, true);
      player?.playVideo?.();
    } else {
      nextTrack();
    }
  }, [repeat, player, nextTrack]);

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
          setSleepTimerMinutes(0);
          onSleepTimerExpired?.();
        }, minutes * 60 * 1000);
      }
    },
    [onSleepTimerExpired]
  );

  useEffect(() => {
    return () => {
      if (sleepTimeoutRef.current) {
        window.clearTimeout(sleepTimeoutRef.current);
      }
    };
  }, []);

  // Sync play/pause to YouTube IFrame Player
  useEffect(() => {
    if (!player || !track) return;
    if (playing) {
      player.playVideo?.();
    } else {
      player.pauseVideo?.();
    }
  }, [playing, player, track]);

  // Apply volume & playback rate when player becomes ready
  useEffect(() => {
    if (!player) return;
    player.setVolume?.(volume);
    player.setPlaybackRate?.(playbackRate);
  }, [player, volume, playbackRate]);

  // Live timeline polling (250ms for smooth progress bar & synced lyrics)
  useEffect(() => {
    if (!player || !track) return undefined;
    const poll = () => {
      const cur = Number(player.getCurrentTime?.() ?? 0);
      const dur = Number(player.getDuration?.() ?? 0);
      if (Number.isFinite(cur)) setCurrentTime(cur);
      if (Number.isFinite(dur) && dur > 0) setDuration(dur);
    };
    poll();
    const timer = window.setInterval(poll, 250);
    return () => window.clearInterval(timer);
  }, [player, track]);

  return {
    track,
    player,
    setPlayer,
    playing,
    setPlaying,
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
    playTrack,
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
