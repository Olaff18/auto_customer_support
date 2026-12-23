import express from "express";
import { rateLimit } from "express-rate-limit";
import { config } from "../config.js";
import { safeEqual, signToken } from "../middleware/auth.js";
import { validate, loginBody } from "../middleware/validate.js";

const router = express.Router();

const loginLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 10,
  standardHeaders: "draft-8",
  legacyHeaders: false,
  message: { error: "Too many login attempts, try again later" },
});

router.post("/login", loginLimiter, validate({ body: loginBody }), (req, res) => {
  const { username, password } = req.body;
  const ok = safeEqual(username, config.adminUsername) & safeEqual(password, config.adminPassword);
  if (!ok) return res.status(401).json({ error: "Invalid credentials" });
  res.json({ token: signToken(username) });
});

export default router;
