import { Router } from "express";

/**
 * Protected authentication verification routes.
 * Uses `requireAuth` which verifies the Bearer JWT via Supabase Auth (`getUser`).
 * @param {{ requireAuth: import("express").RequestHandler }} deps
 */
export function createAuthRoutes({ requireAuth }) {
  const router = Router();

  router.get("/me", requireAuth, (req, res) => {
    const user = /** @type {any} */ (req).user;
    res.json({
      authenticated: true,
      user: {
        id: user.id,
        email: user.email || null,
        role: user.role || "authenticated"
      },
      requestId: /** @type {any} */ (req).context?.requestId
    });
  });

  return router;
}
