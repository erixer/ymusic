import { useState } from "react";
import { X } from "lucide-react";

export default function CreatePlaylistModal({ onCreate, onClose }) {
  const [name, setName] = useState("");
  const [validationError, setValidationError] = useState("");

  const handleSubmit = (e) => {
    e.preventDefault();
    setValidationError("");
    try {
      onCreate(name);
      setName("");
      onClose();
    } catch (err) {
      setValidationError(err.message);
    }
  };

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div
        className="modal compact"
        onClick={(e) => e.stopPropagation()}
        role="dialog"
        aria-modal="true"
      >
        <button type="button" className="modal-close" onClick={onClose} aria-label="Close dialog">
          <X />
        </button>
        <h2>Create playlist</h2>
        <form onSubmit={handleSubmit}>
          <input
            className="modal-input"
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="Playlist name"
            aria-label="Playlist name"
          />
          {validationError && <div className="auth-message">{validationError}</div>}
          <button className="primary-btn full" type="submit">
            Create
          </button>
        </form>
      </div>
    </div>
  );
}
