import { useCallback, useEffect, useState } from "react";

const DISMISS_STORAGE_KEY = "ymusic_pwa_install_dismissed_until";
const DISMISS_DURATION_MS = 7 * 24 * 60 * 60 * 1000; // 7 days

function detectStandaloneMode() {
  if (typeof window === "undefined") return false;
  const displayModeStandalone =
    typeof window.matchMedia === "function" &&
    window.matchMedia("(display-mode: standalone)").matches;
  const iosStandalone = /** @type {any} */ (window.navigator)?.standalone === true;
  return Boolean(displayModeStandalone || iosStandalone);
}

function detectIosDevice() {
  if (typeof window === "undefined") return false;
  const ua = window.navigator.userAgent || "";
  const isIosUa = /iPad|iPhone|iPod/i.test(ua);
  const isIpadOs =
    window.navigator.platform === "MacIntel" && (window.navigator.maxTouchPoints || 0) > 1;
  return isIosUa || isIpadOs;
}

function isDismissedRecently() {
  if (typeof window === "undefined") return false;
  try {
    const raw = window.localStorage.getItem(DISMISS_STORAGE_KEY);
    if (!raw) return false;
    const until = Number(raw);
    return Number.isFinite(until) && Date.now() < until;
  } catch {
    return false;
  }
}

/**
 * Manages PWA installation prompt state for mobile & tablet browsers.
 * Supports native `beforeinstallprompt` (Android Chrome/Edge/Samsung Internet)
 * and manual Home Screen guidance (iOS/iPadOS Safari & other mobile browsers).
 */
export function usePwaInstall() {
  const [deferredPrompt, setDeferredPrompt] = useState(/** @type {any} */ (null));
  const [isInstalled, setIsInstalled] = useState(detectStandaloneMode);
  const [isDismissed, setIsDismissed] = useState(isDismissedRecently);
  const [isIos] = useState(detectIosDevice);

  useEffect(() => {
    if (typeof window === "undefined") return undefined;

    const handleBeforeInstallPrompt = (event) => {
      event.preventDefault();
      setDeferredPrompt(event);
    };

    const handleAppInstalled = () => {
      setIsInstalled(true);
      setDeferredPrompt(null);
    };

    window.addEventListener("beforeinstallprompt", handleBeforeInstallPrompt);
    window.addEventListener("appinstalled", handleAppInstalled);

    return () => {
      window.removeEventListener("beforeinstallprompt", handleBeforeInstallPrompt);
      window.removeEventListener("appinstalled", handleAppInstalled);
    };
  }, []);

  const promptInstall = useCallback(async () => {
    if (!deferredPrompt || typeof deferredPrompt.prompt !== "function") {
      return { outcome: "manual" };
    }
    try {
      await deferredPrompt.prompt();
      const choice = await deferredPrompt.userChoice;
      setDeferredPrompt(null);
      if (choice?.outcome === "accepted") {
        setIsInstalled(true);
        return { outcome: "accepted" };
      }
      return { outcome: "dismissed" };
    } catch {
      return { outcome: "manual" };
    }
  }, [deferredPrompt]);

  const dismiss = useCallback(() => {
    setIsDismissed(true);
    try {
      window.localStorage.setItem(DISMISS_STORAGE_KEY, String(Date.now() + DISMISS_DURATION_MS));
    } catch {
      // Ignore storage quota / privacy mode errors
    }
  }, []);

  return {
    canNativeInstall: Boolean(deferredPrompt),
    isInstalled,
    isIos,
    shouldShowBanner: !isInstalled && !isDismissed,
    promptInstall,
    dismiss
  };
}
