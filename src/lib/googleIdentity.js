const GIS_SCRIPT_SRC = "https://accounts.google.com/gsi/client";

export const googleClientId = String(import.meta.env.VITE_GOOGLE_CLIENT_ID || "").trim();
export const hasGoogleClientId = Boolean(googleClientId);

/** @type {Promise<any> | null} */
let gisScriptPromise = null;

/**
 * Converts a byte array to a lowercase hexadecimal string.
 * @param {Uint8Array} bytes
 */
function bytesToHex(bytes) {
  return Array.from(bytes, (b) => b.toString(16).padStart(2, "0")).join("");
}

/**
 * Generates a cryptographic raw nonce and its SHA-256 hex digest.
 * Pass `hashedNonce` to Google Identity Services `initialize({ nonce })`,
 * and pass `rawNonce` to `supabase.auth.signInWithIdToken({ token, nonce })`.
 * @returns {Promise<{ rawNonce: string, hashedNonce: string }>}
 */
export async function generateGoogleNoncePair() {
  const randomBytes = new Uint8Array(32);
  globalThis.crypto.getRandomValues(randomBytes);
  const rawNonce = bytesToHex(randomBytes);

  const encoded = new TextEncoder().encode(rawNonce);
  const hashBuffer = await globalThis.crypto.subtle.digest("SHA-256", encoded);
  const hashedNonce = bytesToHex(new Uint8Array(hashBuffer));

  return { rawNonce, hashedNonce };
}

/**
 * Lazily loads the official Google Identity Services (GIS) client script once.
 * Resolves with `window.google.accounts.id`.
 * @returns {Promise<any>}
 */
export function loadGoogleIdentityScript() {
  if (typeof window === "undefined" || typeof document === "undefined") {
    return Promise.reject(new Error("Google Identity Services requires a browser environment."));
  }

  /** @type {any} */
  const win = window;
  if (win.google?.accounts?.id) {
    return Promise.resolve(win.google.accounts.id);
  }

  if (gisScriptPromise) {
    return gisScriptPromise;
  }

  gisScriptPromise = new Promise((resolve, reject) => {
    const existing = document.querySelector(`script[src="${GIS_SCRIPT_SRC}"]`);
    const script = existing || document.createElement("script");

    const onLoad = () => {
      if (win.google?.accounts?.id) {
        resolve(win.google.accounts.id);
      } else {
        gisScriptPromise = null;
        reject(new Error("Google Identity Services did not initialize."));
      }
    };

    const onError = () => {
      gisScriptPromise = null;
      reject(new Error("Failed to load Google Identity Services script."));
    };

    script.addEventListener("load", onLoad, { once: true });
    script.addEventListener("error", onError, { once: true });

    if (!existing) {
      script.setAttribute("src", GIS_SCRIPT_SRC);
      script.setAttribute("async", "true");
      script.setAttribute("defer", "true");
      document.head.appendChild(script);
    }
  });

  return gisScriptPromise;
}
