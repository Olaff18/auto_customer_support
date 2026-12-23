import express from "express";
import cors from "cors";
import helmet from "helmet";
import { config } from "./config.js";
import authRoutes from "./routes/auth.js";
import messageRoutes from "./routes/messages.js";
import kbRoutes from "./routes/kb.js";
import auditRoutes from "./routes/audit.js";

const app = express();

app.disable("x-powered-by");
app.set("trust proxy", 1); // behind one reverse proxy (Render/Railway); fixes rate-limit IPs
app.use(helmet());
app.use(cors({ origin: config.adminOrigin, methods: ["GET", "POST", "PUT", "PATCH", "DELETE"] }));
app.use(express.json({ limit: "10kb" }));

app.get("/health", (req, res) => res.json({ ok: true }));
app.use("/auth", authRoutes);
app.use("/messages", messageRoutes);
app.use("/kb", kbRoutes);
app.use("/audit", auditRoutes);

app.use((req, res) => res.status(404).json({ error: "Not found" }));

// Error handler: never leak internals. Express 5 forwards async rejections here.
// eslint-disable-next-line no-unused-vars
app.use((err, req, res, next) => {
  if (err.type === "entity.parse.failed") return res.status(400).json({ error: "Malformed JSON" });
  if (err.type === "entity.too.large") return res.status(413).json({ error: "Payload too large" });
  console.error(`${req.method} ${req.path}:`, err.message);
  res.status(err.message === "AI generation failed" ? 502 : 500).json({
    error:
      err.message === "AI generation failed" ? "AI service unavailable" : "Internal server error",
  });
});

export default app;
