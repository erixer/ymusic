import { useState } from "react";
import { toSafeExternalUrl } from "../../utils/sanitize.js";

/**
 * Renders a user's profile avatar with `referrerPolicy="no-referrer"` (prevents Google
 * lh3.googleusercontent.com 429 rate-limit errors on localhost) and gracefully falls back
 * to the user's initial letter if the external image fails to load.
 */
export default function UserAvatar({ src, name = "M", fallbackIcon = null }) {
  const safeSrc = toSafeExternalUrl(src);
  const [failedSrc, setFailedSrc] = useState("");

  if (safeSrc && failedSrc !== safeSrc) {
    return (
      <img
        src={safeSrc}
        alt={name}
        referrerPolicy="no-referrer"
        loading="lazy"
        onError={() => setFailedSrc(safeSrc)}
      />
    );
  }

  if (fallbackIcon) return fallbackIcon;
  return (name?.[0] || "M").toUpperCase();
}
