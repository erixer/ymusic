import { ValidationError } from "../utils/errors.js";

/**
 * Express middleware factory that validates `req.query`, `req.body`, and `req.params` with Zod.
 * Stores parsed values on `req.validated`.
 * @param {{ query?: import("zod").ZodTypeAny, body?: import("zod").ZodTypeAny, params?: import("zod").ZodTypeAny }} schemas
 */
export function validate(schemas) {
  /**
   * @param {import("express").Request} req
   * @param {import("express").Response} _res
   * @param {import("express").NextFunction} next
   */
  return function validateMiddleware(req, _res, next) {
    /** @type {Record<string, unknown>} */
    const validated = {};

    for (const part of /** @type {const} */ (["params", "query", "body"])) {
      const schema = schemas[part];
      if (!schema) continue;
      const result = schema.safeParse(req[part]);
      if (!result.success) {
        const firstIssue = result.error.issues[0];
        const details = result.error.issues.map((issue) => ({
          path: issue.path.join("."),
          message: issue.message
        }));
        return next(new ValidationError(firstIssue?.message || "Invalid request input", details));
      }
      validated[part] = result.data;
    }

    /** @type {any} */ (req).validated = validated;
    return next();
  };
}
