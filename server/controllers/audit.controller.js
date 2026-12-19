/**
 * Audit ingestion & self-inspection controllers.
 * Actor identity is always derived from verified JWT (`req.user`), never client payload.
 * @param {{ auditService: import("../services/audit.service.js").AuditService }} deps
 */
export function createAuditController({ auditService }) {
  /**
   * @param {import("express").Request} req
   * @param {import("express").Response} res
   * @param {import("express").NextFunction} next
   */
  async function ingest(req, res, next) {
    try {
      const { action, resourceType, resourceId, status, metadata } = /** @type {any} */ (req).validated.body;
      const record = await auditService.record({
        action,
        resourceType,
        resourceId,
        status,
        req,
        metadata
      });

      res.status(202).json({
        accepted: true,
        id: /** @type {any} */ (record).id || null,
        requestId: /** @type {any} */ (req).context?.requestId
      });
    } catch (err) {
      next(err);
    }
  }

  /**
   * Lists recent audit records for the currently authenticated user only.
   * @param {import("express").Request} req
   * @param {import("express").Response} res
   * @param {import("express").NextFunction} next
   */
  async function listMine(req, res, next) {
    try {
      const userId = /** @type {any} */ (req).user.id;
      const items = await auditService.listForUser(userId, 50);
      res.json({ items });
    } catch (err) {
      next(err);
    }
  }

  return { ingest, listMine };
}
