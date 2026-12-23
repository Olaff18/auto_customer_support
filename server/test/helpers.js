import request from "supertest";
import app from "../src/app.js";
import sequelize from "../src/db.js";
import Message from "../src/models/Message.js";
import AuditEvent from "../src/models/AuditEvent.js";
import KbArticle from "../src/models/KbArticle.js";
import CannedReply from "../src/models/CannedReply.js";

export { app, sequelize, Message, AuditEvent, KbArticle, CannedReply };
export const api = () => request(app);

export async function resetDb() {
  for (const model of [Message, AuditEvent, KbArticle, CannedReply]) {
    await model.destroy({ where: {}, truncate: true, restartIdentity: true });
  }
}

export async function adminToken() {
  const res = await api()
    .post("/auth/login")
    .send({ username: "admin", password: "correct-horse" });
  return res.body.token;
}

export async function authed() {
  const token = await adminToken();
  return { Authorization: `Bearer ${token}` };
}

export const makeMessage = (over = {}) =>
  Message.create({ customerEmail: "c@example.com", text: "Where is my order?", ...over });
