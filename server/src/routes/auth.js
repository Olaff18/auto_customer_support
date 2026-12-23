import express from "express";
import { rateLimit } from "express-rate-limit";
import { config } from "../config.js";
import { requireAuth, safeEqual, signToken } from "../middleware/auth.js";
import { validate, loginBody } from "../middleware/validate.js";
import RevokedToken, { purgeExpiredTokens } from "../models/RevokedToken.js";

const router = express.Router();

const loginLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: Number(process.env.LOGIN_RATE_LIMIT) || 10, // per IP; raised only in tests
  standardHeaders: "draft-8",
  legacyHeaders: false,
  message: { error: "Too many login attempts, try again later" },
});

// Lockout per client IP + username: 5 failures lock that pair for 15 minutes. Keyed on the IP too,
// so a stranger spamming the admin username cannot lock the real admin out.
const MAX_FAILURES = 5;
const LOCK_MS = 15 * 60 * 1000;
const failures = new Map(); // key -> { count, until }

function lockKey(req, username) {
  return `${req.ip}|${String(username).toLowerCase()}`;
}
function lockedFor(key) {
  const entry = failures.get(key);
  if (!entry) return 0;
  if (entry.until && entry.until <= Date.now()) {
    failures.delete(key);
    return 0;
  }
  return entry.until ? entry.until - Date.now() : 0;
}
function recordFailure(key) {
  const entry = failures.get(key) ?? { count: 0, until: 0 };
  entry.count += 1;
  if (entry.count >= MAX_FAILURES) entry.until = Date.now() + LOCK_MS;
  failures.set(key, entry);
  if (failures.size > 10_000) failures.delete(failures.keys().next().value); // bound memory
}
// Exported for tests.
export const resetLockouts = () => failures.clear();

router.post("/login", loginLimiter, validate({ body: loginBody }), (req, res) => {
  const { username, password } = req.body;
  const key = lockKey(req, username);
  const wait = lockedFor(key);
  if (wait) {
    res.set("Retry-After", String(Math.ceil(wait / 1000)));
    return res.status(429).json({ error: "Too many failed logins, try again later" });
  }
  const ok = safeEqual(username, config.adminUsername) & safeEqual(password, config.adminPassword);
  if (!ok) {
    recordFailure(key);
    return res.status(401).json({ error: "Invalid credentials" });
  }
  failures.delete(key);
  res.json({ token: signToken(username) });
});

// Revokes the presented token until its natural expiry.
router.post("/logout", requireAuth, async (req, res) => {
  await RevokedToken.upsert({ jti: req.user.jti, expiresAt: new Date(req.user.exp * 1000) });
  await purgeExpiredTokens();
  res.status(204).end();
});

export default router;
