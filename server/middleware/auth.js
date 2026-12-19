import { createClient } from "@supabase/supabase-js";
import { AuthenticationError } from "../utils/errors.js";

/**
 * Creates a default Supabase JWT verifier using the configured Supabase project.
 * @param {{ supabaseUrl?: string, supabaseAnonKey?: string }} config
 */
export function createSupabaseTokenVerifier(config) {
  if (!config.supabaseUrl || !config.supabaseAnonKey || config.supabaseUrl.includes("YOUR_PROJECT")) {
    return null;
  }

  const client = createClient(config.supabaseUrl, config.supabaseAnonKey, {
    auth: { persistSession: false, autoRefreshToken: false }
  });

  /**
   * @param {string} token
   * @returns {Promise<{ id: string, email?: string | null, role?: string | null } | null>}
   */
  return async function verifyToken(token) {
    const { data, error } = await client.auth.getUser(token);
    if (error || !data?.user) return null;
    return {
      id: data.user.id,
      email: data.user.email || null,
      role: data.user.role || "authenticated"
    };
  };
}

/**
 * Extracts Bearer token from Authorization header.
 * @param {import("express").Request} req
 * @returns {string | null}
 */
function extractBearerToken(req) {
  const header = req.header("authorization") || "";
  const match = /^Bearer\s+([^\s]+)$/i.exec(header.trim());
  return match ? match[1] : null;
}

/**
 * Creates authentication middlewares (`optionalAuth` and `requireAuth`).
 * Never trusts client-supplied user IDs in request bodies or custom headers.
 * @param {{ verifyToken?: ((token: string) => Promise<{ id: string, email?: string | null, role?: string | null } | null>) | null, auditService?: { record: Function } }} options
 */
export function createAuthMiddleware({ verifyToken, auditService }) {
  /**
   * Resolves authenticated user if a valid Bearer token is provided.
   * Rejects malformed/invalid tokens rather than silently ignoring them.
   * @param {import("express").Request} req
   * @param {import("express").Response} _res
   * @param {import("express").NextFunction} next
   */
  async function optionalAuth(req, _res, next) {
    const token = extractBearerToken(req);
    if (!token) {
      /** @type {any} */ (req).user = null;
      return next();
    }

    if (!verifyToken) {
      return next(new AuthenticationError("Authentication provider is not configured on server"));
    }

    try {
      const user = await verifyToken(token);
      if (!user) {
        auditService?.record({
          action: "auth.token_invalid",
          resourceType: "session",
          status: "failure",
          req,
          metadata: { reason: "invalid_or_expired_token" }
        });
        return next(new AuthenticationError("Invalid or expired authentication token"));
      }
      /** @type {any} */ (req).user = user;
      return next();
    } catch {
      auditService?.record({
        action: "auth.verification_error",
        resourceType: "session",
        status: "error",
        req
      });
      return next(new AuthenticationError("Failed to verify authentication token"));
    }
  }

  /**
   * Enforces that the request has a verified authenticated user.
   * @param {import("express").Request} req
   * @param {import("express").Response} res
   * @param {import("express").NextFunction} next
   */
  async function requireAuth(req, res, next) {
    await optionalAuth(req, res, (err) => {
      if (err) return next(err);
      if (!/** @type {any} */ (req).user) {
        auditService?.record({
          action: "auth.unauthorized_access",
          resourceType: "api",
          resourceId: req.path,
          status: "failure",
          req
        });
        return next(new AuthenticationError("Authentication required"));
      }
      return next();
    });
  }

  return { optionalAuth, requireAuth };
}
