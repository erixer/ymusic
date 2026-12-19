import { useCallback, useEffect, useState } from "react";
import { selectNextTrack } from "../services/library.service.js";

/**
 * Manages playback state, YouTube IFrame Player reference, shuffle, and repeat controls.
 * @param {{ queue: import("../types/music.types.js").Track[], setQueue: Function }} options
 */
export function usePlayer({ queue, setQueue }) {
  const [track, setTrack] = useState(null);
  const [player, setPlayer] = useState(null);
  const [playing, setPlaying] = useState(false);
  const [shuffle, setShuffle] = useState(false);
  const [repeat, setRepeat] = useState(false);
  const [playerError, setPlayerError] = useState("");

  const playTrack = useCallback(
    (nextTrackItem) => {
      setPlayerError("");
      setTrack(nextTrackItem);
      setPlaying(true);
      if (player && track?.id === nextTrackItem.id) {
        player.playVideo?.();
      }
    },
    [player, track?.id]
  );

  const nextTrack = useCallback(() => {
    const { next, remaining } = selectNextTrack(queue, shuffle);
    if (!next) {
      setPlaying(false);
      return;
    }
    setQueue(remaining);
    setPlayerError("");
    setTrack(next);
    setPlaying(true);
  }, [queue, shuffle, setQueue]);

  const handleTrackEnded = useCallback(() => {
    if (repeat) {
      player?.playVideo?.();
    } else {
      nextTrack();
    }
  }, [repeat, player, nextTrack]);

  useEffect(() => {
    if (!player || !track) return;
    if (playing) {
      player.playVideo?.();
    } else {
      player.pauseVideo?.();
    }
  }, [playing, player, track]);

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
    playTrack,
    nextTrack,
    handleTrackEnded
  };
}
