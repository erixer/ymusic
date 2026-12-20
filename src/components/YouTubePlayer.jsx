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

export default function YouTubePlayer({
  track,
  playing = true,
  onEnded,
  onReady,
  onError,
  onPlayStateChange
}) {
  const mountRef = useRef(null);
  const playerRef = useRef(null);
  const shouldPlayRef = useRef(playing);
  const transitioningUntilRef = useRef(0);
  const hiddenResumeUntilRef = useRef(0);
  const onEndedRef = useRef(onEnded);
  const onErrorRef = useRef(onError);
  const onPlayStateRef = useRef(onPlayStateChange);

  useEffect(() => {
    shouldPlayRef.current = playing;
  }, [playing]);

  useEffect(() => {
    onEndedRef.current = onEnded;
  }, [onEnded]);

  useEffect(() => {
    onErrorRef.current = onError;
  }, [onError]);

  useEffect(() => {
    onPlayStateRef.current = onPlayStateChange;
  }, [onPlayStateChange]);

  // Keep playback resilient when mobile screen locks or app goes to background
  useEffect(() => {
    if (typeof document === "undefined") return undefined;

    const handleVisibilityChange = () => {
      if (document.visibilityState === "hidden" && shouldPlayRef.current) {
        hiddenResumeUntilRef.current = Date.now() + 2000;
        playerRef.current?.playVideo?.();
      } else if (document.visibilityState === "visible" && shouldPlayRef.current) {
        playerRef.current?.playVideo?.();
      }
    };

    document.addEventListener("visibilitychange", handleVisibilityChange);
    return () => document.removeEventListener("visibilitychange", handleVisibilityChange);
  }, []);

  useEffect(() => {
    let alive = true;
    if (!isValidVideoId(track?.id) || !mountRef.current) return undefined;

    loadYouTubeAPI().then((YT) => {
      if (!alive || !mountRef.current) return;

      if (playerRef.current) {
        // Avoid double-loading if usePlayer already loaded this exact videoId inside the click gesture
        if (playerRef.current.__mfLoadedVideoId !== track.id) {
          playerRef.current.__mfLoadedVideoId = track.id;
          transitioningUntilRef.current = Date.now() + 2000;
          playerRef.current.loadVideoById(track.id);
        }
        if (shouldPlayRef.current) {
          playerRef.current.playVideo?.();
        }
        return;
      }

      transitioningUntilRef.current = Date.now() + 2000;
      const ytPlayer = new YT.Player(mountRef.current, {
        width: "100%",
        height: "100%",
        videoId: track.id,
        playerVars: { autoplay: 1, playsinline: 1, origin: window.location.origin, rel: 0 },
        events: {
          onReady: (e) => {
            const iframe = e.target.getIframe?.();
            if (iframe) {
              iframe.setAttribute("allow", "autoplay; encrypted-media; picture-in-picture; fullscreen");
            }
            e.target.__mfLoadedVideoId = track.id;
            e.target.__mfMarkTransition = (nextVideoId) => {
              e.target.__mfLoadedVideoId = nextVideoId;
              transitioningUntilRef.current = Date.now() + 2000;
            };
            onReady?.(e.target);
            if (shouldPlayRef.current) {
              e.target.playVideo?.();
            }
          },
          onStateChange: (e) => {
            if (e.data === YT.PlayerState.ENDED) {
              onEndedRef.current?.();
            } else if (e.data === YT.PlayerState.PLAYING) {
              transitioningUntilRef.current = 0;
              onPlayStateRef.current?.(true);
            } else if (e.data === YT.PlayerState.CUED) {
              // If YouTube cued the next/previous track instead of auto-starting, force playVideo()
              if (shouldPlayRef.current) {
                e.target.playVideo?.();
              }
            } else if (e.data === YT.PlayerState.PAUSED) {
              // Ignore transient PAUSED events emitted by YouTube while switching videos
              if (Date.now() < transitioningUntilRef.current && shouldPlayRef.current) {
                e.target.playVideo?.();
                return;
              }
              // Attempt automatic resume if mobile browser paused playback right as screen locked / backgrounded
              if (Date.now() < hiddenResumeUntilRef.current && shouldPlayRef.current) {
                hiddenResumeUntilRef.current = 0;
                e.target.playVideo?.();
                return;
              }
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
      ytPlayer.__mfLoadedVideoId = track.id;
      playerRef.current = ytPlayer;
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
