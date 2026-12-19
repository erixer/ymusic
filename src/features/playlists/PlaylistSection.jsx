import { Music2, Trash2 } from "lucide-react";

export default function PlaylistSection({ playlists, onViewTracks, onDeletePlaylist }) {
  if (!playlists.length) return null;

  return (
    <div>
      {playlists.map((playlist) => (
        <div className="playlist-row" key={playlist.id}>
          <div className="playlist-icon">
            <Music2 />
          </div>
          <div>
            <b>{playlist.name}</b>
            <small>{playlist.tracks.length} tracks</small>
          </div>
          <div style={{ display: "flex", gap: 8, alignItems: "center" }}>
            <button
              type="button"
              className="text-link"
              onClick={() => onViewTracks(playlist.tracks)}
            >
              View tracks
            </button>
            <button
              type="button"
              className="icon-btn"
              onClick={() => onDeletePlaylist(playlist.id)}
              title="Delete playlist"
              aria-label={`Delete playlist ${playlist.name}`}
            >
              <Trash2 size={16} />
            </button>
          </div>
        </div>
      ))}
    </div>
  );
}
