import { describe, it, expect, afterAll } from "vitest";
import { api, authed, sequelize } from "./helpers.js";

afterAll(() => sequelize.close());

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
