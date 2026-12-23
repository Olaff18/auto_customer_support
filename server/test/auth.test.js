import { describe, it, expect, afterAll, beforeEach } from "vitest";
import jwt from "jsonwebtoken";
import { api, authed, sequelize } from "./helpers.js";
import { resetLockouts } from "../src/routes/auth.js";

afterAll(() => sequelize.close());
beforeEach(() => resetLockouts());

describe("auth", () => {
  it("rejects anonymous and garbage tokens on every protected route", async () => {
    for (const [method, path] of [
      ["get", "/messages"],
      ["get", "/messages/1"],
      ["post", "/messages/1/reply"],
      ["post", "/messages/1/resend"],
      ["post", "/messages/1/ai-reply"],
    ]) {
      expect((await api()[method](path)).status, `${method} ${path}`).toBe(401);
      const bad = await api()[method](path).set("Authorization", "Bearer garbage");
      expect(bad.status, `${method} ${path} with bad token`).toBe(401);
    }
  });

  it("login rejects wrong credentials and accepts the right ones", async () => {
    const bad = await api().post("/auth/login").send({ username: "admin", password: "nope" });
    expect(bad.status).toBe(401);
    const ok = await api()
      .post("/auth/login")
      .send({ username: "admin", password: "correct-horse" });
    expect(ok.status).toBe(200);
    expect(typeof ok.body.token).toBe("string");
    expect(
      (
        await api()
          .get("/messages")
          .set(await authed())
      ).status,
    ).toBe(200);
  });

  it("login validates its body", async () => {
    expect((await api().post("/auth/login").send({})).status).toBe(400);
  });
});

describe("logout and token lifetime", () => {
  it("revokes the token on logout", async () => {
    const headers = await authed();
    expect((await api().get("/messages").set(headers)).status).toBe(200);
    expect((await api().post("/auth/logout").set(headers)).status).toBe(204);
    expect((await api().get("/messages").set(headers)).status).toBe(401);
  });

  it("logout needs a valid token", async () => {
    expect((await api().post("/auth/logout")).status).toBe(401);
  });

  it("issues one-hour tokens with a unique id", async () => {
    const a = jwt.decode((await authed()).Authorization.slice(7));
    const b = jwt.decode((await authed()).Authorization.slice(7));
    expect(a.exp - a.iat).toBe(3600);
    expect(a.jti).toBeTruthy();
    expect(a.jti).not.toBe(b.jti);
  });

  it("rejects old-style tokens without an id", async () => {
    const old = jwt.sign({ sub: "admin", role: "admin" }, "x".repeat(40), { expiresIn: "1h" });
    expect((await api().get("/messages").set("Authorization", `Bearer ${old}`)).status).toBe(401);
  });
});

describe("login lockout", () => {
  it("locks after repeated failures, even for the right password, then recovers", async () => {
    const attempt = (password) => api().post("/auth/login").send({ username: "admin", password });
    for (let i = 0; i < 5; i++) expect((await attempt("wrong")).status).toBe(401);
    const locked = await attempt("correct-horse");
    expect(locked.status).toBe(429);
    expect(Number(locked.headers["retry-after"])).toBeGreaterThan(0);
    resetLockouts();
    expect((await attempt("correct-horse")).status).toBe(200);
  });
});
