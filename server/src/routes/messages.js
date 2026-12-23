import express from "express";
import { Op } from "sequelize";
import { rateLimit } from "express-rate-limit";
import sequelize from "../db.js";
import Message from "../models/Message.js";
import { generateReply, triageMessage } from "../groq.js";
import { searchKb } from "../kb.js";
import { audit } from "../audit.js";
import AuditEvent from "../models/AuditEvent.js";
import { deliverReply } from "../mailer.js";
import { requireAuth } from "../middleware/auth.js";
import {
  validate,
  idParam,
  newMessageBody,
  replyBody,
  listQuery,
  triageBody,
} from "../middleware/validate.js";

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
  const { status, category, priority, q, page, limit } = req.query;
  const where = {};
  if (status) where.status = status;
  if (category) where.category = category;
  if (priority) where.priority = priority;
  if (q) {
    // Escape LIKE wildcards so the search term is always treated literally.
    const pattern = `%${q.replace(/[\\%_]/g, "\\$&")}%`;
    where[Op.or] = ["customerEmail", "text", "reply"].map((f) => ({
      [f]: { [Op.iLike]: pattern },
    }));
  }
  const { rows, count } = await Message.findAndCountAll({
    where,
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

// The row is locked for the check-and-update, so two admins replying at once cannot both win.
router.post("/:id/reply", validate({ params: idParam, body: replyBody }), async (req, res) => {
  const result = await sequelize.transaction(async (transaction) => {
    const message = await Message.findByPk(req.params.id, {
      transaction,
      lock: transaction.LOCK.UPDATE,
    });
    if (!message) return { status: 404, error: "Message not found" };
    if (message.status === "resolved") {
      return { status: 409, error: "Message already replied to; use /resend to retry delivery" };
    }
    Object.assign(message, {
      reply: req.body.reply,
      status: "resolved",
      repliedAt: new Date(),
      repliedBy: req.user.sub,
      deliveryStatus: "pending",
      deliveryError: null,
    });
    await message.save({ transaction });
    return { message };
  });
  if (!result.message) return res.status(result.status).json({ error: result.error });
  await audit(req, "reply", result.message.id);
  // The reply stays saved even if email delivery fails; the UI shows deliveryStatus.
  res.json(await deliverReply(result.message));
});

router.post("/:id/resend", validate({ params: idParam }), async (req, res) => {
  const result = await sequelize.transaction(async (transaction) => {
    const message = await Message.findByPk(req.params.id, {
      transaction,
      lock: transaction.LOCK.UPDATE,
    });
    if (!message) return { status: 404, error: "Message not found" };
    if (!message.reply || message.deliveryStatus !== "failed") {
      return { status: 409, error: "Only a failed delivery can be resent" };
    }
    // Claim the retry so a concurrent resend sees "pending" and gets 409.
    message.deliveryStatus = "pending";
    await message.save({ transaction });
    return { message };
  });
  if (!result.message) return res.status(result.status).json({ error: result.error });
  await audit(req, "resend", result.message.id);
  res.json(await deliverReply(result.message));
});

router.post("/:id/ai-reply", aiLimiter, validate({ params: idParam }), async (req, res) => {
  const message = await Message.findByPk(req.params.id);
  if (!message) return res.status(404).json({ error: "Message not found" });
  const articles = await searchKb(message.text);
  const reply = await generateReply(message.text, articles);
  await audit(req, "ai_reply", message.id, { sources: articles.map((a) => a.id) });
  res.json({ reply, sources: articles.map(({ id, title }) => ({ id, title })) });
});

// AI suggests category + priority; a human can override with PATCH.
router.post("/:id/triage", aiLimiter, validate({ params: idParam }), async (req, res) => {
  const message = await Message.findByPk(req.params.id);
  if (!message) return res.status(404).json({ error: "Message not found" });
  const { category, priority } = await triageMessage(message.text);
  Object.assign(message, { category, priority, triagedAt: new Date() });
  await message.save();
  await audit(req, "triage", message.id, { category, priority });
  res.json(message);
});

router.patch("/:id", validate({ params: idParam, body: triageBody }), async (req, res) => {
  const message = await Message.findByPk(req.params.id);
  if (!message) return res.status(404).json({ error: "Message not found" });
  const { category, priority } = req.body;
  if (category) message.category = category;
  if (priority) message.priority = priority;
  await message.save();
  await audit(req, "update", message.id, { category, priority });
  res.json(message);
});

router.get("/:id/audit", validate({ params: idParam }), async (req, res) => {
  const events = await AuditEvent.findAll({
    where: { messageId: req.params.id },
    order: [
      ["createdAt", "ASC"],
      ["id", "ASC"],
    ],
  });
  res.json({ data: events });
});

export default router;
