import { test, before, after } from "node:test";
import assert from "node:assert/strict";

process.env.DATABASE_URL = "postgresql://u:p@127.0.0.1:1/x";
process.env.GROQ_API_KEY = "test";
process.env.JWT_SECRET = "x".repeat(40);
process.env.ADMIN_PASSWORD = "correct-horse";
process.env.ADMIN_ORIGIN = "http://localhost:3000";
process.env.RESEND_API_KEY = "re_test";
process.env.MAIL_FROM = "Support <support@example.com>";

const { default: app } = await import("../src/app.js");
const { default: Message } = await import("../src/models/Message.js");
const { mailer } = await import("../src/mailer.js");
let server, base;
before(() => new Promise((r) => { server = app.listen(0, () => { base = `http://127.0.0.1:${server.address().port}`; r(); }); }));
after(() => server.close());

const j = (path, opts = {}) => fetch(base + path, {
  ...opts, headers: { "content-type": "application/json", ...(opts.headers || {}) },
});

test("protected routes reject anonymous and bad tokens", async () => {
  for (const [m, p] of [["GET", "/messages"], ["GET", "/messages/1"], ["POST", "/messages/1/reply"], ["POST", "/messages/1/ai-reply"]]) {
    assert.equal((await j(p, { method: m })).status, 401, `${m} ${p}`);
  }
  const r = await j("/messages", { headers: { authorization: "Bearer garbage" } });
  assert.equal(r.status, 401);
});

test("login rejects wrong creds, accepts right ones, token works for validation", async () => {
  const bad = await j("/auth/login", { method: "POST", body: JSON.stringify({ username: "admin", password: "nope" }) });
  assert.equal(bad.status, 401);
  const ok = await j("/auth/login", { method: "POST", body: JSON.stringify({ username: "admin", password: "correct-horse" }) });
  assert.equal(ok.status, 200);
  const { token } = await ok.json();
  const v = await j("/messages/abc", { headers: { authorization: `Bearer ${token}` } });
  assert.equal(v.status, 400);
});

test("public POST validates input", async () => {
  const r = await j("/messages", { method: "POST", body: JSON.stringify({ customerEmail: "not-an-email", text: "" }) });
  assert.equal(r.status, 400);
});

test("malformed JSON -> 400, oversized body -> 413, CORS locked, helmet on", async () => {
  assert.equal((await j("/auth/login", { method: "POST", body: "{bad" })).status, 400);
  assert.equal((await j("/auth/login", { method: "POST", body: JSON.stringify({ a: "x".repeat(20000) }) })).status, 413);
  const c = await j("/health", { headers: { origin: "http://evil.example" } });
  assert.notEqual(c.headers.get("access-control-allow-origin"), "http://evil.example");
  assert.ok(c.headers.get("x-content-type-options"));
  assert.equal(c.headers.get("x-powered-by"), null);
});

test("public POST is rate limited", async () => {
  const codes = [];
  for (let i = 0; i < 7; i++) codes.push((await j("/messages", { method: "POST", body: "{}" })).status);
  assert.ok(codes.includes(429), codes.join());
});

// --- reply / resend (Message model and mailer stubbed: no DB or network) ---
async function adminToken() {
  const r = await j("/auth/login", { method: "POST", body: JSON.stringify({ username: "admin", password: "correct-horse" }) });
  return (await r.json()).token;
}
const fakeMessage = (over = {}) => ({
  id: 1, customerEmail: "c@example.com", text: "help", reply: null, status: "unresolved",
  repliedAt: null, deliveryStatus: null, deliveryError: null, saves: 0,
  async save() { this.saves++; }, toJSON() { return { ...this }; }, ...over,
});
const post = async (path, body) => j(path, {
  method: "POST", body: JSON.stringify(body ?? {}), headers: { authorization: `Bearer ${await adminToken()}` },
});

test("reply: validation 400, unknown id 404, already resolved 409", async () => {
  const realFind = Message.findByPk;
  try {
    assert.equal((await post("/messages/1/reply", { reply: "" })).status, 400);
    Message.findByPk = async () => null;
    assert.equal((await post("/messages/1/reply", { reply: "hi" })).status, 404);
    Message.findByPk = async () => fakeMessage({ status: "resolved" });
    assert.equal((await post("/messages/1/reply", { reply: "hi" })).status, 409);
  } finally { Message.findByPk = realFind; }
});

test("reply: success sends email and records delivery; failure keeps reply", async () => {
  const realFind = Message.findByPk, realSend = mailer.send;
  try {
    const sent = [];
    const ok = fakeMessage();
    Message.findByPk = async () => ok;
    mailer.send = async (m) => { sent.push(m); };
    const r = await post("/messages/1/reply", { reply: "  thanks  " });
    assert.equal(r.status, 200);
    assert.deepEqual(sent, [{ to: "c@example.com", text: "thanks" }]);
    assert.equal(ok.deliveryStatus, "sent");
    assert.equal(ok.status, "resolved");
    assert.ok(ok.repliedAt instanceof Date);

    const bad = fakeMessage();
    Message.findByPk = async () => bad;
    mailer.send = async () => { throw new Error("provider down"); };
    const r2 = await post("/messages/1/reply", { reply: "thanks" });
    assert.equal(r2.status, 200);
    assert.equal(bad.deliveryStatus, "failed");
    assert.equal(bad.deliveryError, "provider down");
    assert.equal(bad.reply, "thanks");
    assert.equal(bad.status, "resolved");
  } finally { Message.findByPk = realFind; mailer.send = realSend; }
});

test("resend: only for failed deliveries", async () => {
  const realFind = Message.findByPk, realSend = mailer.send;
  try {
    Message.findByPk = async () => fakeMessage({ reply: "x", deliveryStatus: "sent" });
    assert.equal((await post("/messages/1/resend")).status, 409);
    const failed = fakeMessage({ reply: "x", status: "resolved", deliveryStatus: "failed", deliveryError: "e" });
    Message.findByPk = async () => failed;
    mailer.send = async () => {};
    assert.equal((await post("/messages/1/resend")).status, 200);
    assert.equal(failed.deliveryStatus, "sent");
    assert.equal(failed.deliveryError, null);
  } finally { Message.findByPk = realFind; mailer.send = realSend; }
});
