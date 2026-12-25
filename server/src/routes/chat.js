import express from "express";
import { rateLimit } from "express-rate-limit";
import { generateChatReply } from "../groq.js";
import { searchKb } from "../kb.js";
import { validate, chatBody } from "../middleware/validate.js";

const router = express.Router();

// PUBLIC and it spends AI tokens, so it has its own, stricter limit.
const chatLimiter = rateLimit({
  standardHeaders: "draft-8",
  legacyHeaders: false,
  windowMs: 60 * 1000,
  limit: 12,
  message: { error: "Too many chat messages, slow down" },
});

router.post("/", chatLimiter, validate({ body: chatBody }), async (req, res) => {
  const { messages } = req.body;
  // Ground the answer on the latest question plus the one before it (follow-ups are often vague).
  const lastUser = messages.filter((m) => m.role === "user").slice(-2);
  const articles = await searchKb(lastUser.map((m) => m.content).join(" "));
  const { reply, handoff } = await generateChatReply(messages, articles);
  res.json({ reply, handoff, sources: articles.map(({ id, title }) => ({ id, title })) });
});

export default router;
