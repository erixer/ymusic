import { useEffect, useMemo, useRef, useState } from "react";
import {
  ChevronDown,
  Gauge,
  Heart,
  Mic2,
  Moon,
  Music2,
  Pause,
  Play,
  PlusCircle,
  Repeat,
  Share2,
  Shuffle,
  SkipBack,
  SkipForward
} from "lucide-react";
import { toSafeExternalUrl } from "../../utils/sanitize.js";
import { formatTime, getActiveLyricIndex } from "../../utils/lyrics.js";
import { SLEEP_TIMER_OPTIONS } from "../../constants/app.constants.js";

export default function NowPlayingView({
  track,
  playing,
  shuffle,
  repeat,
  currentTime,
  duration,
  isFavorite,
  playbackRate = 1,
  sleepTimerMinutes = 0,
  initialTab = "player",
  lyricsState,
  onClose,
  onToggleFavorite,
  onAddToPlaylist,
  onShareTrack,
  onCyclePlaybackRate,
  onSetSleepTimer,
  onToggleShuffle,
  onReplay,
  onTogglePlay,
  onNext,
  onToggleRepeat,
  onSeek
}) {
  const [mobileTab, setMobileTab] = useState(initialTab);
  const activeLineRef = useRef(null);
  const lyricsScrollRef = useRef(null);

  // Lock background page scroll while fullscreen Now Playing overlay is open (web & mobile)
  useEffect(() => {
    if (typeof document === "undefined") return undefined;
    const prevHtmlOverflow = document.documentElement.style.overflow;
    const prevBodyOverflow = document.body.style.overflow;
    const prevOverscroll = document.documentElement.style.overscrollBehavior;

    document.documentElement.style.overflow = "hidden";
    document.body.style.overflow = "hidden";
    document.documentElement.style.overscrollBehavior = "none";

    return () => {
      document.documentElement.style.overflow = prevHtmlOverflow;
      document.body.style.overflow = prevBodyOverflow;
      document.documentElement.style.overscrollBehavior = prevOverscroll;
    };
  }, []);

  const {
    lyrics,
    syncedLines,
    plainLines,
    loading,
    error,
    syncOffset = 0,
    nudgeSyncOffset,
    resetSyncOffset
  } = lyricsState;
  const activeLyricIndex = useMemo(
    () => getActiveLyricIndex(syncedLines, currentTime, syncOffset),
    [syncedLines, currentTime, syncOffset]
  );

  // Auto-scroll active synced lyric strictly inside the lyrics container (never scrolls outer page)
  useEffect(() => {
    const container = lyricsScrollRef.current;
    const lineEl = activeLineRef.current;
    if (!lineEl) return;

    if (container && typeof container.scrollTo === "function") {
      const targetTop =
        lineEl.offsetTop - container.clientHeight / 2 + lineEl.clientHeight / 2;
      container.scrollTo({
        top: Math.max(0, targetTop),
        behavior: "smooth"
      });
    } else if (typeof lineEl.scrollIntoView === "function") {
      lineEl.scrollIntoView({ behavior: "smooth", block: "center" });
    }
  }, [activeLyricIndex]);

  if (!track) return null;

  const progressPercent = duration > 0 ? Math.min(100, (currentTime / duration) * 100) : 0;

  const handleCycleSleepTimer = () => {
    if (!onSetSleepTimer) return;
    const idx = SLEEP_TIMER_OPTIONS.indexOf(sleepTimerMinutes);
    const nextMin = SLEEP_TIMER_OPTIONS[(idx + 1) % SLEEP_TIMER_OPTIONS.length];
    onSetSleepTimer(nextMin);
  };

  return (
    <div
      className="now-playing-overlay"
      role="dialog"
      aria-modal="true"
      aria-label="Now Playing and Lyrics"
    >
      <div className="now-playing-header">
        <button
          type="button"
          className="icon-btn now-playing-close"
          onClick={onClose}
          aria-label="Close now playing"
        >
          <ChevronDown size={22} />
        </button>

        <div className="now-playing-tabs" role="tablist">
          <button
            type="button"
            role="tab"
            aria-selected={mobileTab === "player"}
            className={mobileTab === "player" ? "np-tab active" : "np-tab"}
            onClick={() => setMobileTab("player")}
          >
            <Music2 size={14} /> Player
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={mobileTab === "lyrics"}
            className={mobileTab === "lyrics" ? "np-tab active" : "np-tab"}
            onClick={() => setMobileTab("lyrics")}
          >
            <Mic2 size={14} /> Lyrics
          </button>
        </div>

        <span className="eyebrow now-playing-badge">NOW PLAYING</span>
      </div>

      <div className={`now-playing-body tab-${mobileTab}`}>
        {/* Left column (Desktop) / Player tab (Mobile) */}
        <section className="np-player-pane">
          <div className="np-artwork-wrap">
            <img src={toSafeExternalUrl(track.thumbnail)} alt={track.title} />
          </div>

          <div className="np-meta-row">
            <div className="np-meta-text">
              <h2>{track.title}</h2>
              <p>{track.channelTitle}</p>
            </div>
            <div className="np-meta-actions">
              {onAddToPlaylist && (
                <button
                  type="button"
                  className="icon-btn"
                  onClick={() => onAddToPlaylist(track)}
                  title="Add to playlist"
                  aria-label="Add to playlist"
                >
                  <PlusCircle size={20} />
                </button>
              )}
              <button
                type="button"
                className={isFavorite ? "icon-btn active" : "icon-btn"}
                onClick={() => onToggleFavorite(track)}
                aria-label={isFavorite ? "Remove from favorites" : "Add to favorites"}
              >
                <Heart size={20} fill={isFavorite ? "currentColor" : "none"} />
              </button>
            </div>
          </div>

          <div className="np-timeline">
            <input
              type="range"
              className="timeline-slider"
              min={0}
              max={duration > 0 ? duration : 100}
              step={0.5}
              value={duration > 0 ? Math.min(currentTime, duration) : 0}
              disabled={duration <= 0}
              onChange={(e) => onSeek(Number(e.target.value))}
              aria-label="Now playing timeline"
              style={
                /** @type {import("react").CSSProperties} */ ({
                  "--progress": `${progressPercent}%`
                })
              }
            />
            <div className="np-time-row">
              <span>{formatTime(currentTime)}</span>
              <span>{formatTime(duration)}</span>
            </div>
          </div>

          <div className="np-controls">
            <button
              type="button"
              className={shuffle ? "control active" : "control"}
              onClick={onToggleShuffle}
              aria-label="Toggle shuffle"
            >
              <Shuffle size={19} />
            </button>
            <button
              type="button"
              className="control"
              onClick={onReplay}
              aria-label="Previous or replay track"
            >
              <SkipBack size={22} />
            </button>
            <button
              type="button"
              className="play-main large"
              onClick={onTogglePlay}
              aria-label={playing ? "Pause" : "Play"}
            >
              {playing ? (
                <Pause size={24} fill="currentColor" />
              ) : (
                <Play size={24} fill="currentColor" />
              )}
            </button>
            <button type="button" className="control" onClick={onNext} aria-label="Next track">
              <SkipForward size={22} />
            </button>
            <button
              type="button"
              className={repeat ? "control active" : "control"}
              onClick={onToggleRepeat}
              aria-label="Toggle repeat"
            >
              <Repeat size={19} />
            </button>
          </div>

          {/* Spotify-style extra utility bar: Add to Playlist, Speed, Sleep Timer, Share */}
          <div className="np-extra-bar">
            {onAddToPlaylist && (
              <button
                type="button"
                className="np-pill-btn"
                onClick={() => onAddToPlaylist(track)}
              >
                <PlusCircle size={14} /> Playlist
              </button>
            )}
            {onCyclePlaybackRate && (
              <button
                type="button"
                className={playbackRate !== 1 ? "np-pill-btn active" : "np-pill-btn"}
                onClick={onCyclePlaybackRate}
                aria-label="Change playback speed"
              >
                <Gauge size={14} /> {playbackRate}x
              </button>
            )}
            {onSetSleepTimer && (
              <button
                type="button"
                className={sleepTimerMinutes > 0 ? "np-pill-btn active" : "np-pill-btn"}
                onClick={handleCycleSleepTimer}
                aria-label="Toggle sleep timer"
              >
                <Moon size={14} /> {sleepTimerMinutes > 0 ? `${sleepTimerMinutes}m` : "Sleep"}
              </button>
            )}
            {onShareTrack && (
              <button
                type="button"
                className="np-pill-btn"
                onClick={() => onShareTrack(track)}
                aria-label="Share track"
              >
                <Share2 size={14} /> Share
              </button>
            )}
          </div>
        </section>

        {/* Right column (Desktop) / Lyrics tab (Mobile) */}
        <section className="np-lyrics-pane" aria-label="Song lyrics">
          <div className="np-lyrics-head">
            <span className="eyebrow">
              <Mic2 size={13} />{" "}
              {syncedLines.length ? "SYNCED LYRICS · TAP LINE TO SEEK" : "LYRICS"}
            </span>
            {syncedLines.length > 0 && nudgeSyncOffset && (
              <div className="lyrics-sync-controls" aria-label="Adjust lyrics sync">
                <button
                  type="button"
                  className="sync-btn"
                  onClick={() => nudgeSyncOffset(-0.5)}
                  aria-label="Delay lyrics by 0.5 seconds"
                >
                  -0.5s
                </button>
                <button
                  type="button"
                  className="sync-btn"
                  onClick={() => resetSyncOffset?.()}
                  title="Reset lyrics sync offset"
                  aria-label="Reset lyrics sync offset"
                >
                  {syncOffset > 0 ? `+${syncOffset.toFixed(1)}s` : `${syncOffset.toFixed(1)}s`}
                </button>
                <button
                  type="button"
                  className="sync-btn"
                  onClick={() => nudgeSyncOffset(0.5)}
                  aria-label="Advance lyrics by 0.5 seconds"
                >
                  +0.5s
                </button>
              </div>
            )}
          </div>

          <div ref={lyricsScrollRef} className="np-lyrics-scroll">
            {loading && <div className="lyrics-status">Mencari lirik lagu…</div>}

            {!loading && error && <div className="lyrics-status">{error}</div>}

            {!loading && !error && syncedLines.length > 0 && (
              <div className="lyrics-lines synced">
                {syncedLines.map((line, idx) => {
                  if (line.isBreak) return null;
                  const isActive = idx === activeLyricIndex;
                  const isPast = activeLyricIndex > idx;
                  return (
                    <button
                      key={`${line.time}-${idx}`}
                      ref={isActive ? activeLineRef : null}
                      type="button"
                      className={`lyric-line ${isActive ? "active" : isPast ? "past" : "upcoming"}`}
                      onClick={() => onSeek(Math.max(0, line.time - syncOffset))}
                    >
                      {line.text}
                    </button>
                  );
                })}
              </div>
            )}

            {!loading && !error && !syncedLines.length && plainLines.length > 0 && (
              <div className="lyrics-lines plain">
                {plainLines.map((line, idx) => (
                  <p key={idx} className="lyric-plain-line">
                    {line || "\u00A0"}
                  </p>
                ))}
              </div>
            )}

            {!loading && !error && !syncedLines.length && !plainLines.length && (
              <div className="lyrics-status">
                {lyrics?.instrumental
                  ? "Lagu ini adalah instrumental (tanpa lirik)."
                  : "Belum ada lirik lagu ini"}
              </div>
            )}
          </div>
        </section>
      </div>
    </div>
  );
}
