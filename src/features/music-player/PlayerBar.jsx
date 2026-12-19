import { Music2, Pause, Play, Repeat, Shuffle, SkipBack, SkipForward, Volume2 } from "lucide-react";
import { toSafeExternalUrl } from "../../utils/sanitize.js";

export default function PlayerBar({
  track,
  playing,
  shuffle,
  repeat,
  onToggleShuffle,
  onReplay,
  onTogglePlay,
  onNext,
  onToggleRepeat
}) {
  return (
    <div className="player-bar">
      <div className="player-track">
        {track ? (
          <>
            <img src={toSafeExternalUrl(track.thumbnail)} alt="" />
            <div>
              <b>{track.title}</b>
              <small>{track.channelTitle}</small>
            </div>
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
            title="Replay current"
            aria-label="Replay current track"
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
            {playing ? <Pause size={19} fill="currentColor" /> : <Play size={19} fill="currentColor" />}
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
        </div>
        <div className="player-progress">
          <span>Playback is controlled by YouTube</span>
          <div className="progress-track">
            <i />
          </div>
          <span> </span>
        </div>
      </div>

      <div className="player-volume">
        <Volume2 size={17} />
        <div className="volume-track">
          <i />
        </div>
      </div>
    </div>
  );
}
