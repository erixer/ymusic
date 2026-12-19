export default function Toast({ message }) {
  if (!message) return null;
  return (
    <div className="toast-banner" role="status" aria-live="polite">
      {message}
    </div>
  );
}
