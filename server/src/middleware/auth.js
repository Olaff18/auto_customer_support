import crypto from "node:crypto";
import jwt from "jsonwebtoken";
import { config } from "../config.js";

// Constant-time string comparison (hash first so lengths always match).
export function safeEqual(a, b) {
  const ha = crypto.createHash("sha256").update(String(a)).digest();
  const hb = crypto.createHash("sha256").update(String(b)).digest();
  return crypto.timingSafeEqual(ha, hb);
}

export function signToken(username) {
  return jwt.sign({ sub: username, role: "admin" }, config.jwtSecret, {
    algorithm: "HS256",
    expiresIn: "8h",
  });
}

export function requireAuth(req, res, next) {
  const header = req.get("authorization") || "";
  const [scheme, token] = header.split(" ");
  if (scheme !== "Bearer" || !token) {
    return res.status(401).json({ error: "Authentication required" });
  }
  try {
    req.user = jwt.verify(token, config.jwtSecret, { algorithms: ["HS256"] });
    next();
  } catch {
    res.status(401).json({ error: "Invalid or expired token" });
  }
}
