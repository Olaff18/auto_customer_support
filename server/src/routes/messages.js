import express from "express";
import { rateLimit } from "express-rate-limit";
import Message from "../models/Message.js";
import { generateReply } from "../groq.js";
import { deliverReply } from "../mailer.js";
import { requireAuth } from "../middleware/auth.js";
import { validate, idParam, newMessageBody, replyBody, listQuery } from "../middleware/validate.js";

const router = express.Router();

const limiterOpts = { standardHeaders: "draft-8", legacyHeaders: false };
const publicLimiter = rateLimit({
  ...limiterOpts,
  windowMs: 60 * 1000,
  limit: 5,
  message: { error: "Too many messages, slow down" },
});
const aiLimiter = rateLimit({
  ...limiterOpts,
  windowMs: 60 * 1000,
  limit: 10,
  message: { error: "Too many AI requests, slow down" },
});

// PUBLIC: customer submits a message
router.post("/", publicLimiter, validate({ body: newMessageBody }), async (req, res) => {
  const { customerEmail, text } = req.body;
  const msg = await Message.create({ customerEmail, text });
  res.status(201).json({ id: msg.id, status: msg.status });
});

// Everything below requires an admin token
router.use(requireAuth);

router.get("/", validate({ query: listQuery }), async (req, res) => {
  const { status, page, limit } = req.query;
  const { rows, count } = await Message.findAndCountAll({
    where: status ? { status } : {},
    order: [["createdAt", "DESC"]],
    limit,
    offset: (page - 1) * limit,
  });
  res.json({ data: rows, page, limit, total: count });
});

router.get("/:id", validate({ params: idParam }), async (req, res) => {
  const message = await Message.findByPk(req.params.id);
  if (!message) return res.status(404).json({ error: "Message not found" });
  res.json(message);
});

router.post("/:id/reply", validate({ params: idParam, body: replyBody }), async (req, res) => {
  const message = await Message.findByPk(req.params.id);
  if (!message) return res.status(404).json({ error: "Message not found" });
  if (message.status === "resolved") {
    return res
      .status(409)
      .json({ error: "Message already replied to; use /resend to retry delivery" });
  }
  message.reply = req.body.reply;
  message.status = "resolved";
  message.repliedAt = new Date();
  message.deliveryStatus = "pending";
  message.deliveryError = null;
  await message.save();
  // The reply stays saved even if email delivery fails; the UI shows deliveryStatus.
  res.json(await deliverReply(message));
});

router.post("/:id/resend", validate({ params: idParam }), async (req, res) => {
  const message = await Message.findByPk(req.params.id);
  if (!message) return res.status(404).json({ error: "Message not found" });
  if (!message.reply || message.deliveryStatus !== "failed") {
    return res.status(409).json({ error: "Only a failed delivery can be resent" });
  }
  res.json(await deliverReply(message));
});

router.post("/:id/ai-reply", aiLimiter, validate({ params: idParam }), async (req, res) => {
  const message = await Message.findByPk(req.params.id);
  if (!message) return res.status(404).json({ error: "Message not found" });
  const reply = await generateReply(message.text);
  res.json({ reply });
});

export default router;
