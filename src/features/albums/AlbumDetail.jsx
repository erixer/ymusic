import { ArrowLeft, Heart, ListPlus, Play, PlusCircle } from "lucide-react";
import { toSafeExternalUrl } from "../../utils/sanitize.js";

export default function AlbumDetail({
  album,
  currentTrackId,
  favorites,
  onBack,
  onPlayAlbumTrack,
  onToggleFavorite,
  onAddQueue,
  onAddToPlaylist
}) {
  if (!album) return null;

  return (
    <section className="section-block album-detail">
      <button type="button" className="text-link album-back-btn" onClick={onBack}>
        <ArrowLeft size={15} /> Back to Home
      </button>

      <div className="album-hero">
        <img src={toSafeExternalUrl(album.coverUrl)} alt={album.title} />
        <div className="album-hero-info">
          <span className="eyebrow">
            ALBUM · {album.genre.toUpperCase()} · {album.releaseYear}
          </span>
          <h2>{album.title}</h2>
          <p>{album.description}</p>
          <small className="muted">
            {album.artist} · {album.tracks.length} songs · Plays in album order
          </small>
          <div>
            <button
              type="button"
              className="primary-btn"
              onClick={() => onPlayAlbumTrack(album, album.tracks[0])}
            >
              <Play size={16} fill="currentColor" /> Play album
            </button>
          </div>
        </div>
      </div>

      <div className="album-tracklist">
        {album.tracks.map((track, idx) => {
          const isPlaying = currentTrackId === track.id;
          const isFav = favorites.some((x) => x.id === track.id);
          return (
            <div
              key={track.id}
              className={isPlaying ? "album-track-row active" : "album-track-row"}
            >
              <span className="album-track-num">{track.trackNumber || idx + 1}</span>
              <button
                type="button"
                className="album-track-main"
                onClick={() => onPlayAlbumTrack(album, track)}
              >
                <img src={toSafeExternalUrl(track.thumbnail)} alt="" />
                <div>
                  <b>{track.title}</b>
                  <small>{track.channelTitle}</small>
                </div>
              </button>
              <div className="album-track-actions">
                <button
                  type="button"
                  className={isFav ? "icon-btn active" : "icon-btn"}
                  onClick={() => onToggleFavorite(track)}
                  aria-label={isFav ? "Remove from favorites" : "Add to favorites"}
                >
                  <Heart size={16} fill={isFav ? "currentColor" : "none"} />
                </button>
                <button
                  type="button"
                  className="icon-btn"
                  onClick={() => onAddToPlaylist(track)}
                  aria-label="Add to playlist"
                >
                  <PlusCircle size={16} />
                </button>
                <button
                  type="button"
                  className="icon-btn"
                  onClick={() => onAddQueue(track)}
                  aria-label="Add to queue"
                >
                  <ListPlus size={16} />
                </button>
              </div>
            </div>
          );
        })}
      </div>
    </section>
  );
}
