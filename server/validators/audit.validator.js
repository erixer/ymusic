import { z } from "zod";

export const CLIENT_AUDIT_ACTIONS = [
  "auth.login_success",
  "auth.login_failure",
  "auth.logout",
  "auth.register",
  "auth.password_reset_request",
  "auth.session_expired",
  "music.search",
  "playlist.create",
  "playlist.delete",
  "playlist.track_add",
  "playlist.track_remove",
  "favorite.add",
  "favorite.remove",
  "queue.modify",
  "system.exception"
];

export const auditEventBodySchema = z.object({
  action: z.enum(/** @type {[string, ...string[]]} */ (CLIENT_AUDIT_ACTIONS)),
  resourceType: z
    .string()
    .trim()
    .min(1)
    .max(50)
    .regex(/^[a-z0-9_.-]+$/i, "Invalid resourceType"),
  resourceId: z.string().trim().max(128).nullable().optional().default(null),
  status: z.enum(["success", "failure", "error"]).default("success"),
  metadata: z.record(z.string(), z.unknown()).optional().default({})
});
