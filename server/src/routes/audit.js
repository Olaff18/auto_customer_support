import express from "express";
import AuditEvent from "../models/AuditEvent.js";
import { requireAuth } from "../middleware/auth.js";
import { validate, auditQuery } from "../middleware/validate.js";

const router = express.Router();
router.use(requireAuth);

// Full audit trail, newest first. ?messageId= narrows it to one message.
router.get("/", validate({ query: auditQuery }), async (req, res) => {
  const { messageId, page, limit } = req.query;
  const { rows, count } = await AuditEvent.findAndCountAll({
    where: messageId ? { messageId } : {},
    order: [
      ["createdAt", "DESC"],
      ["id", "DESC"],
    ],
    limit,
    offset: (page - 1) * limit,
  });
  res.json({ data: rows, page, limit, total: count });
});

export default router;
