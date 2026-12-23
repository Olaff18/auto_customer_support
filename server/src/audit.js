import { logger } from "./logger.js";
import AuditEvent from "./models/AuditEvent.js";

// Best-effort: a failed audit write is logged but never breaks the action it describes.
export async function audit(req, action, messageId = null, detail = null) {
  try {
    await AuditEvent.create({ actor: req.user?.sub ?? "unknown", action, messageId, detail });
  } catch (err) {
    logger.error({ action, err: err.message }, "audit write failed");
  }
}
