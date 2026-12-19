import { useEffect, useRef } from "react";
import { isValidVideoId } from "../utils/sanitize.js";

/** @type {Promise<any> | undefined} */
let apiPromise;

function loadYouTubeAPI() {
  const win = /** @type {any} */ (window);
  if (win.YT?.Player) return Promise.resolve(win.YT);
  if (!apiPromise) {
    apiPromise = new Promise((resolve) => {
      const previous = win.onYouTubeIframeAPIReady;
      win.onYouTubeIframeAPIReady = () => {
        previous?.();
        resolve(win.YT);
      };
      if (!document.querySelector('script[src="https://www.youtube.com/iframe_api"]')) {
        const script = document.createElement("script");
        script.src = "https://www.youtube.com/iframe_api";
        script.async = true;
        document.head.appendChild(script);
      }
    });
  }
  return apiPromise;
}

export default function YouTubePlayer({ track, onEnded, onReady, onError, onPlayStateChange }) {
  const mountRef = useRef(null);
  const playerRef = useRef(null);
  const onEndedRef = useRef(onEnded);
  const onErrorRef = useRef(onError);
  const onPlayStateRef = useRef(onPlayStateChange);

  useEffect(() => {
    onEndedRef.current = onEnded;
  }, [onEnded]);

  useEffect(() => {
    onErrorRef.current = onError;
  }, [onError]);

  useEffect(() => {
    onPlayStateRef.current = onPlayStateChange;
  }, [onPlayStateChange]);

  useEffect(() => {
    let alive = true;
    if (!isValidVideoId(track?.id) || !mountRef.current) return undefined;

    loadYouTubeAPI().then((YT) => {
      if (!alive || !mountRef.current) return;
      if (playerRef.current) {
        playerRef.current.loadVideoById(track.id);
        return;
      }
      playerRef.current = new YT.Player(mountRef.current, {
        width: "100%",
        height: "100%",
        videoId: track.id,
        playerVars: { playsinline: 1, origin: window.location.origin, rel: 0 },
        events: {
          onReady: (e) => onReady?.(e.target),
          onStateChange: (e) => {
            if (e.data === YT.PlayerState.ENDED) {
              onEndedRef.current?.();
            } else if (e.data === YT.PlayerState.PLAYING) {
              onPlayStateRef.current?.(true);
            } else if (e.data === YT.PlayerState.PAUSED) {
              onPlayStateRef.current?.(false);
            }
          },
          onError: (e) => {
            onErrorRef.current?.(
              `This YouTube video cannot be played right now (code ${e?.data ?? "unknown"}).`
            );
          }
        }
      });
    });

    return () => {
      alive = false;
    };
  }, [track?.id, onReady]);

  return (
    <div className="yt-frame">
      <div ref={mountRef} />
    </div>
  );
}
