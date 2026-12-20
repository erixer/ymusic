import helmet from "helmet";
import cors from "cors";
import { AuthorizationError } from "../utils/errors.js";

/**
 * Builds Helmet security headers middleware including Content Security Policy
 * compatible with YouTube IFrame Player API and Supabase Auth/DB.
 * @param {{ supabaseUrl?: string }} config
 */
export function createHelmetMiddleware(config) {
  const connectSrc = [
    "'self'",
    "https://www.googleapis.com",
    "https://accounts.google.com/gsi/"
  ];
  if (config.supabaseUrl) {
    try {
      const origin = new URL(config.supabaseUrl).origin;
      connectSrc.push(origin, origin.replace(/^http/, "ws"));
    } catch {
      // Ignore malformed URL; validated elsewhere
    }
  }

  return helmet({
    contentSecurityPolicy: {
      useDefaults: true,
      directives: {
        defaultSrc: ["'self'"],
        scriptSrc: [
          "'self'",
          "https://www.youtube.com",
          "https://s.ytimg.com",
          "https://accounts.google.com/gsi/client"
        ],
        frameSrc: [
          "'self'",
          "https://www.youtube.com",
          "https://www.youtube-nocookie.com",
          "https://accounts.google.com/gsi/"
        ],
        imgSrc: [
          "'self'",
          "data:",
          "https://i.ytimg.com",
          "https://yt3.ggpht.com",
          "https://*.ytimg.com",
          "https://*.googleusercontent.com"
        ],
        connectSrc,
        styleSrc: ["'self'", "'unsafe-inline'", "https://accounts.google.com/gsi/style"],
        objectSrc: ["'none'"],
        baseUri: ["'self'"],
        formAction: ["'self'"],
        frameAncestors: ["'self'"]
      }
    },
    crossOriginEmbedderPolicy: false,
    crossOriginOpenerPolicy: { policy: "same-origin-allow-popups" },
    referrerPolicy: { policy: "strict-origin-when-cross-origin" }
  });
}

/**
 * Builds strict CORS allowlist middleware.
 * Rejects unlisted browser origins while permitting same-origin / non-browser requests.
 * @param {string[]} allowedOrigins
 */
export function createCorsMiddleware(allowedOrigins) {
  const originSet = new Set(allowedOrigins);
  return cors({
    origin(origin, callback) {
      if (!origin || originSet.has(origin)) {
        return callback(null, true);
      }
      return callback(new AuthorizationError("CORS origin not allowed"));
    },
    methods: ["GET", "POST", "OPTIONS"],
    allowedHeaders: ["Content-Type", "Authorization", "X-Request-Id"],
    exposedHeaders: ["X-Request-Id"],
    maxAge: 600
  });
}
