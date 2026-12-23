import express from "express";
import CannedReply from "../models/CannedReply.js";
import { audit } from "../audit.js";
import { requireAuth } from "../middleware/auth.js";
import { validate, idParam, cannedBody } from "../middleware/validate.js";

const router = express.Router();
router.use(requireAuth);

router.get("/", async (req, res) => {
  res.json({ data: await CannedReply.findAll({ order: [["title", "ASC"]], limit: 200 }) });
});

router.post("/", validate({ body: cannedBody }), async (req, res) => {
  const item = await CannedReply.create(req.body);
  await audit(req, "canned_create", null, { cannedId: item.id });
  res.status(201).json(item);
});

router.put("/:id", validate({ params: idParam, body: cannedBody }), async (req, res) => {
  const item = await CannedReply.findByPk(req.params.id);
  if (!item) return res.status(404).json({ error: "Canned reply not found" });
  await item.update(req.body);
  await audit(req, "canned_update", null, { cannedId: item.id });
  res.json(item);
});

router.delete("/:id", validate({ params: idParam }), async (req, res) => {
  const item = await CannedReply.findByPk(req.params.id);
  if (!item) return res.status(404).json({ error: "Canned reply not found" });
  await item.destroy();
  await audit(req, "canned_delete", null, { cannedId: item.id });
  res.status(204).end();
});

export default router;
