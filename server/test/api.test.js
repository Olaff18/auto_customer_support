import { test, before, after } from "node:test";
import assert from "node:assert/strict";

process.env.DATABASE_URL = "postgresql://u:p@127.0.0.1:1/x";
process.env.GROQ_API_KEY = "test";
process.env.JWT_SECRET = "x".repeat(40);
process.env.ADMIN_PASSWORD = "correct-horse";
process.env.ADMIN_ORIGIN = "http://localhost:3000";

const { default: app } = await import("../src/app.js");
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
