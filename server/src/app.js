import express from "express";
import cors from "cors";
import helmet from "helmet";
import { rateLimit } from "express-rate-limit";
import { pinoHttp } from "pino-http";
import { logger } from "./logger.js";
import sequelize from "./db.js";
import { config } from "./config.js";
import authRoutes from "./routes/auth.js";
import messageRoutes from "./routes/messages.js";
import chatRoutes from "./routes/chat.js";
import kbRoutes from "./routes/kb.js";
import cannedRoutes from "./routes/canned.js";
import auditRoutes from "./routes/audit.js";

const app = express();

app.disable("x-powered-by");
app.set("trust proxy", 1); // behind one reverse proxy (Render/Railway); fixes rate-limit IPs
app.use(
  pinoHttp({
    logger,
    autoLogging: { ignore: (req) => req.url === "/health" },
    // Keep log lines small: no headers, no query strings (they can carry search terms).
    serializers: {
      req: (req) => ({ id: req.id, method: req.method, url: req.url.split("?")[0] }),
      res: (res) => ({ statusCode: res.statusCode }),
    },
  }),
);
app.use(helmet());
app.use(cors({ origin: config.adminOrigin, methods: ["GET", "POST", "PUT", "PATCH", "DELETE"] }));
// Global per-IP cap, before body parsing, so malformed/oversized bodies count too.
app.use(
  rateLimit({
    windowMs: 60 * 1000,
    limit: 300,
    standardHeaders: "draft-8",
    legacyHeaders: false,
    message: { error: "Too many requests" },
  }),
);
app.use(express.json({ limit: "10kb" }));

app.get("/health", async (req, res) => {
  try {
    await sequelize.authenticate();
    res.json({ ok: true });
  } catch (err) {
    req.log.error({ err: err.message }, "health check: database unreachable");
    res.status(503).json({ ok: false });
  }
});
app.use("/auth", authRoutes);
app.use("/messages", messageRoutes);
app.use("/chat", chatRoutes);
app.use("/kb", kbRoutes);
app.use("/canned", cannedRoutes);
app.use("/audit", auditRoutes);

app.use((req, res) => res.status(404).json({ error: "Not found" }));

// Error handler: never leak internals. Express 5 forwards async rejections here.
// eslint-disable-next-line no-unused-vars
app.use((err, req, res, next) => {
  if (err.type === "entity.parse.failed") return res.status(400).json({ error: "Malformed JSON" });
  if (err.type === "entity.too.large") return res.status(413).json({ error: "Payload too large" });
  req.log.error({ err: err.message }, "request failed");
  res.status(err.message === "AI generation failed" ? 502 : 500).json({
    error:
      err.message === "AI generation failed" ? "AI service unavailable" : "Internal server error",
  });
});

export default app;
