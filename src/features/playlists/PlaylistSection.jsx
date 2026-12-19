import { Music2, Trash2 } from "lucide-react";

export default function PlaylistSection({
  playlists,
  selectedPlaylistId,
  onSelectPlaylist,
  onDeletePlaylist
}) {
  if (!playlists.length) return null;

  return (
    <div className="playlist-list-wrap">
      {playlists.map((playlist) => {
        const isSelected = playlist.id === selectedPlaylistId;
        return (
          <div
            className={isSelected ? "playlist-row selected" : "playlist-row"}
            key={playlist.id}
          >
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
                onClick={() => onSelectPlaylist(isSelected ? null : playlist.id)}
              >
                {isSelected ? "Show all" : "Open playlist"}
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
        );
      })}
    </div>
  );
}
