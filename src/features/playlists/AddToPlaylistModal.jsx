import { useState } from "react";
import { Check, Music2, Plus, X } from "lucide-react";
import { toSafeExternalUrl } from "../../utils/sanitize.js";

/**
 * Spotify-style modal allowing users to add/remove a track across any playlist,
 * or create a new playlist inline and add the track immediately.
 */
export default function AddToPlaylistModal({
  track,
  playlists,
  onToggleTrack,
  onCreateAndAdd,
  onClose
}) {
  const [newName, setNewName] = useState("");
  const [error, setError] = useState("");

  if (!track) return null;

  const handleCreate = (e) => {
    e.preventDefault();
    setError("");
    try {
      onCreateAndAdd(newName, track);
      setNewName("");
    } catch (err) {
      setError(err.message);
    }
  };

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div
        className="modal playlist-picker-modal"
        onClick={(e) => e.stopPropagation()}
        role="dialog"
        aria-modal="true"
        aria-label="Add to playlist"
      >
        <button type="button" className="modal-close" onClick={onClose} aria-label="Close dialog">
          <X />
        </button>

        <h2>Add to playlist</h2>

        <div className="picker-track-preview">
          <img src={toSafeExternalUrl(track.thumbnail)} alt="" />
          <div>
            <b>{track.title}</b>
            <small>{track.channelTitle}</small>
          </div>
        </div>

        <form className="picker-create-form" onSubmit={handleCreate}>
          <input
            className="modal-input"
            value={newName}
            onChange={(e) => setNewName(e.target.value)}
            placeholder="New playlist name..."
            aria-label="New playlist name"
          />
          <button type="submit" className="primary-btn small">
            <Plus size={15} /> Create &amp; Add
          </button>
        </form>
        {error && <div className="auth-message">{error}</div>}

        <div className="picker-list">
          {playlists.map((playlist) => {
            const included = playlist.tracks.some((t) => t.id === track.id);
            return (
              <button
                key={playlist.id}
                type="button"
                className={included ? "picker-row included" : "picker-row"}
                onClick={() => onToggleTrack(playlist, track)}
              >
                <span className="playlist-icon small">
                  <Music2 size={16} />
                </span>
                <span className="picker-row-text">
                  <b>{playlist.name}</b>
                  <small>{playlist.tracks.length} tracks</small>
                </span>
                <span className={included ? "picker-check checked" : "picker-check"}>
                  {included ? <Check size={14} /> : <Plus size={14} />}
                </span>
              </button>
            );
          })}

          {!playlists.length && (
            <p className="queue-empty" style={{ textAlign: "center", margin: "12px 0 4px" }}>
              No playlists yet. Create one above to save this track.
            </p>
          )}
        </div>
      </div>
    </div>
  );
}
