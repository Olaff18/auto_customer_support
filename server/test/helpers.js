import request from "supertest";
import app from "../src/app.js";
import sequelize from "../src/db.js";
import Message from "../src/models/Message.js";

export { app, sequelize, Message };
export const api = () => request(app);

export async function resetDb() {
  await Message.destroy({ where: {}, truncate: true, restartIdentity: true });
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
