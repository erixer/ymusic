import { Heart, ListPlus, Play } from "lucide-react";
import { toSafeExternalUrl } from "../utils/sanitize.js";

export default function TrackCard({
  track,
  onPlay,
  isFavorite,
  onFavorite,
  onQueue,
  onAddToPlaylist,
  hasPlaylist
}) {
  const safeThumb = toSafeExternalUrl(track.thumbnail);

  return (
    <article className="track-card">
      <button
        type="button"
        className="cover-wrap"
        onClick={() => onPlay(track)}
        aria-label={`Play ${track.title}`}
      >
        <img src={safeThumb} alt="" loading="lazy" />
        <span className="cover-play">
          <Play size={20} fill="currentColor" />
        </span>
      </button>
      <div className="track-meta">
        <button type="button" className="track-title" onClick={() => onPlay(track)}>
          {track.title}
        </button>
        <span>{track.channelTitle}</span>
      </div>
      <div className="track-actions">
        <button
          type="button"
          className={isFavorite ? "icon-btn active" : "icon-btn"}
          onClick={() => onFavorite(track)}
          title="Favorite"
          aria-label={isFavorite ? "Remove from favorites" : "Add to favorites"}
        >
          <Heart size={17} fill={isFavorite ? "currentColor" : "none"} />
        </button>
        <button
          type="button"
          className="icon-btn"
          onClick={() => onQueue(track)}
          title="Add to queue"
          aria-label="Add to queue"
        >
          <ListPlus size={18} />
        </button>
        {hasPlaylist && (
          <button
            type="button"
            className="icon-btn"
            onClick={() => onAddToPlaylist(track)}
            title="Add to first playlist"
            aria-label="Add to playlist"
          >
            <span style={{ fontSize: 15, fontWeight: 700 }}>＋</span>
          </button>
        )}
      </div>
    </article>
  );
}
