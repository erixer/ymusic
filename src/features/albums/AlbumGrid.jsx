import { Disc3, Play } from "lucide-react";
import { toSafeExternalUrl } from "../../utils/sanitize.js";

export default function AlbumGrid({ albums, onOpenAlbum, onPlayAlbum }) {
  if (!albums?.length) return null;

  return (
    <div className="album-grid">
      {albums.map((album) => (
        <article className="album-card" key={album.id}>
          <div className="album-cover-wrap">
            <button
              type="button"
              className="album-cover-btn"
              onClick={() => onOpenAlbum(album)}
              aria-label={`Open album ${album.title}`}
            >
              {album.coverUrl ? (
                <img src={toSafeExternalUrl(album.coverUrl)} alt={album.title} loading="lazy" />
              ) : (
                <div className="album-cover-fallback">
                  <Disc3 size={34} />
                </div>
              )}
            </button>
            <button
              type="button"
              className="cover-play album-play-fab"
              onClick={() => onPlayAlbum(album)}
              aria-label={`Play album ${album.title}`}
            >
              <Play size={19} fill="currentColor" />
            </button>
          </div>
          <button type="button" className="album-title" onClick={() => onOpenAlbum(album)}>
            {album.title}
          </button>
          <span className="album-artist">{album.artist}</span>
          <small className="album-meta">
            {album.genre} · {album.tracks.length} tracks
          </small>
        </article>
      ))}
    </div>
  );
}
