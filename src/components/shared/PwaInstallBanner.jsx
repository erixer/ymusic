import { useState } from "react";
import { Download, Music2, Share, X } from "lucide-react";

/**
 * Compact PWA Install popup displayed above the top search bar on mobile & tablet viewports.
 * Uses native `beforeinstallprompt` on Android/Chromium, and shows clear inline instructions
 * for iOS/iPadOS Safari or browsers without native install prompts.
 */
export default function PwaInstallBanner({
  visible,
  canNativeInstall,
  isIos,
  onInstall,
  onDismiss
}) {
  const [showManualHint, setShowManualHint] = useState(false);
  const [installing, setInstalling] = useState(false);

  if (!visible) return null;

  const handleInstallClick = async () => {
    if (!canNativeInstall) {
      setShowManualHint((prev) => !prev);
      return;
    }
    setInstalling(true);
    try {
      const result = await onInstall?.();
      if (result?.outcome === "manual") {
        setShowManualHint(true);
      }
    } finally {
      setInstalling(false);
    }
  };

  return (
    <aside className="pwa-install-banner" role="region" aria-label="Install YMusic app">
      <div className="pwa-install-main">
        <div className="pwa-install-brand">
          <span className="pwa-install-icon" aria-hidden="true">
            <Music2 size={18} />
          </span>
          <div className="pwa-install-copy">
            <strong>Install YMusic App</strong>
            <span>Akses cepat &amp; full-screen di HP / Tablet</span>
          </div>
        </div>

        <div className="pwa-install-actions">
          <button
            type="button"
            className="pwa-install-btn"
            onClick={handleInstallClick}
            disabled={installing}
          >
            <Download size={14} />
            {installing ? "Installing..." : "Install"}
          </button>
          <button
            type="button"
            className="pwa-install-close"
            onClick={onDismiss}
            aria-label="Tutup popup install"
          >
            <X size={16} />
          </button>
        </div>
      </div>

      {showManualHint && (
        <div className="pwa-install-hint" role="status">
          {isIos ? (
            <>
              <Share size={14} aria-hidden="true" />
              <span>
                Ketuk ikon <b>Share</b> di Safari lalu pilih <b>&ldquo;Add to Home Screen&rdquo;</b>.
              </span>
            </>
          ) : (
            <span>
              Ketuk menu browser (<b>⋮</b>) lalu pilih <b>&ldquo;Install app&rdquo;</b> atau{" "}
              <b>&ldquo;Add to Home Screen&rdquo;</b>.
            </span>
          )}
        </div>
      )}
    </aside>
  );
}
