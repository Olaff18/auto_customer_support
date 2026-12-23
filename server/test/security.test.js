import { describe, it, expect, afterAll } from "vitest";
import { api, sequelize } from "./helpers.js";

afterAll(() => sequelize.close());

describe("http hardening", () => {
  it("returns 400 for malformed JSON and 413 for oversized bodies", async () => {
    const bad = await api()
      .post("/auth/login")
      .set("Content-Type", "application/json")
      .send("{bad");
    expect(bad.status).toBe(400);
    const big = await api()
      .post("/auth/login")
      .send({ a: "x".repeat(20000) });
    expect(big.status).toBe(413);
  });

  it("only allows the configured CORS origin and sets security headers", async () => {
    const evil = await api().get("/health").set("Origin", "http://evil.example");
    expect(evil.headers["access-control-allow-origin"]).not.toBe("http://evil.example");
    const good = await api().get("/health").set("Origin", "http://localhost:3000");
    expect(good.headers["access-control-allow-origin"]).toBe("http://localhost:3000");
    expect(good.headers["x-content-type-options"]).toBe("nosniff");
    expect(good.headers["x-powered-by"]).toBeUndefined();
  });

  it("unknown routes return JSON 404", async () => {
    const res = await api().get("/nope");
    expect(res.status).toBe(404);
    expect(res.body).toEqual({ error: "Not found" });
  });
});

describe("global rate limit", () => {
  it("counts malformed bodies against the per-IP limit", async () => {
    let last;
    for (let i = 0; i < 305; i++) {
      last = await api().post("/auth/login").set("Content-Type", "application/json").send("{bad");
      if (last.status === 429) break;
    }
    expect(last.status).toBe(429);
  });
});
