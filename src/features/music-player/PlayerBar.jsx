import {
  Heart,
  Maximize2,
  Mic2,
  Music2,
  Pause,
  Play,
  PlusCircle,
  Repeat,
  Shuffle,
  SkipBack,
  SkipForward,
  Volume2,
  VolumeX
} from "lucide-react";
import { toSafeExternalUrl } from "../../utils/sanitize.js";
import { formatTime } from "../../utils/lyrics.js";

export default function PlayerBar({
  track,
  playing,
  shuffle,
  repeat,
  currentTime = 0,
  duration = 0,
  volume = 80,
  muted = false,
  isFavorite = false,
  nowPlayingOpen = false,
  onToggleShuffle,
  onReplay,
  onTogglePlay,
  onNext,
  onToggleRepeat,
  onSeek,
  onVolumeChange,
  onToggleMute,
  onToggleFavorite,
  onAddToPlaylist,
  onOpenNowPlaying,
  onOpenLyrics
}) {
  const progressPercent = duration > 0 ? Math.min(100, (currentTime / duration) * 100) : 0;
  const effectiveVolume = muted ? 0 : volume;

  return (
    <div className="player-bar">
      {/* Thin live running progress bar on mobile mini-player top edge */}
      {track && (
        <div className="mobile-mini-progress" aria-hidden="true">
          <span style={{ width: `${progressPercent}%` }} />
        </div>
      )}

      <div className="player-track">
        {track ? (
          <>
            <button
              type="button"
              className="player-track-trigger"
              onClick={onOpenNowPlaying}
              aria-label="Open now playing view"
            >
              <img src={toSafeExternalUrl(track.thumbnail)} alt="" />
              <div className="player-track-info">
                <b>{track.title}</b>
                <small>{track.channelTitle}</small>
              </div>
            </button>
            {onToggleFavorite && (
              <button
                type="button"
                className={
                  isFavorite ? "icon-btn active desktop-only-btn" : "icon-btn desktop-only-btn"
                }
                onClick={() => onToggleFavorite(track)}
                title={isFavorite ? "Remove from favorites" : "Add to favorites"}
                aria-label={isFavorite ? "Remove from favorites" : "Add to favorites"}
              >
                <Heart size={16} fill={isFavorite ? "currentColor" : "none"} />
              </button>
            )}
            {onAddToPlaylist && (
              <button
                type="button"
                className="icon-btn desktop-only-btn"
                onClick={() => onAddToPlaylist(track)}
                title="Add to playlist"
                aria-label="Add current track to playlist"
              >
                <PlusCircle size={17} />
              </button>
            )}
          </>
        ) : (
          <div className="no-track">
            <Music2 />
            <span>Choose a track to start listening</span>
          </div>
        )}
      </div>

      <div className="player-controls">
        <div className="control-row">
          <button
            type="button"
            className={shuffle ? "control active" : "control"}
            onClick={onToggleShuffle}
            title="Shuffle"
            aria-label="Toggle shuffle"
          >
            <Shuffle size={17} />
          </button>
          <button
            type="button"
            className="control"
            onClick={onReplay}
            title="Previous or restart"
            aria-label="Previous or replay track"
          >
            <SkipBack size={18} />
          </button>
          <button
            type="button"
            className="play-main"
            onClick={onTogglePlay}
            disabled={!track}
            aria-label={playing ? "Pause" : "Play"}
          >
            {playing ? (
              <Pause size={19} fill="currentColor" />
            ) : (
              <Play size={19} fill="currentColor" />
            )}
          </button>
          <button
            type="button"
            className="control"
            onClick={onNext}
            title="Next"
            aria-label="Next track"
          >
            <SkipForward size={18} />
          </button>
          <button
            type="button"
            className={repeat ? "control active" : "control"}
            onClick={onToggleRepeat}
            title="Repeat"
            aria-label="Toggle repeat"
          >
            <Repeat size={17} />
          </button>
          {track && onAddToPlaylist && (
            <button
              type="button"
              className="control mobile-only-btn"
              onClick={() => onAddToPlaylist(track)}
              title="Add to playlist"
              aria-label="Add to playlist"
            >
              <PlusCircle size={17} />
            </button>
          )}
          {track && (
            <button
              type="button"
              className={
                nowPlayingOpen ? "control active mobile-only-btn" : "control mobile-only-btn"
              }
              onClick={onOpenLyrics}
              title="Lyrics"
              aria-label="Open lyrics"
            >
              <Mic2 size={17} />
            </button>
          )}
        </div>

        <div className="player-progress">
          <span className="time-label" data-testid="player-current-time">
            {formatTime(currentTime)}
          </span>
          <input
            type="range"
            className="timeline-slider"
            min={0}
            max={duration > 0 ? duration : 100}
            step={0.5}
            value={duration > 0 ? Math.min(currentTime, duration) : 0}
            disabled={!track || duration <= 0}
            onChange={(e) => onSeek?.(Number(e.target.value))}
            aria-label="Seek timeline"
            style={
              /** @type {import("react").CSSProperties} */ ({ "--progress": `${progressPercent}%` })
            }
          />
          <span className="time-label" data-testid="player-duration">
            {formatTime(duration)}
          </span>
        </div>
      </div>

      <div className="player-volume">
        <button
          type="button"
          className={nowPlayingOpen ? "control active" : "control"}
          onClick={onOpenLyrics}
          disabled={!track}
          title="Lyrics & Now Playing"
          aria-label="Open lyrics view"
        >
          <Mic2 size={17} />
        </button>
        <button
          type="button"
          className="control"
          onClick={onOpenNowPlaying}
          disabled={!track}
          title="Expand player"
          aria-label="Expand now playing"
        >
          <Maximize2 size={16} />
        </button>
        <button
          type="button"
          className="control"
          onClick={onToggleMute}
          title={muted ? "Unmute" : "Mute"}
          aria-label={muted ? "Unmute" : "Mute"}
        >
          {muted || effectiveVolume === 0 ? <VolumeX size={17} /> : <Volume2 size={17} />}
        </button>
        <input
          type="range"
          className="volume-slider"
          min={0}
          max={100}
          value={effectiveVolume}
          onChange={(e) => onVolumeChange?.(Number(e.target.value))}
          aria-label="Volume"
          style={
            /** @type {import("react").CSSProperties} */ ({ "--progress": `${effectiveVolume}%` })
          }
        />
      </div>
    </div>
  );
}
