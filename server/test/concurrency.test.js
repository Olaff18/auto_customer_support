import { describe, it, expect, beforeEach, afterAll, vi } from "vitest";

const { api, authed, resetDb, makeMessage, Message, sequelize } = await import("./helpers.js");
const { mailer } = await import("../src/mailer.js");
vi.spyOn(mailer, "send");

beforeEach(async () => {
  await resetDb();
  mailer.send.mockReset();
});
afterAll(() => sequelize.close());

describe("concurrent replies", () => {
  it("lets exactly one of two simultaneous replies win and sends one email", async () => {
    mailer.send.mockResolvedValue(undefined);
    const msg = await makeMessage();
    const headers = await authed();
    const send = (reply) => api().post(`/messages/${msg.id}/reply`).set(headers).send({ reply });
    const results = await Promise.all([send("first"), send("second"), send("third")]);
    const codes = results.map((r) => r.status).sort();
    expect(codes).toEqual([200, 409, 409]);
    expect(mailer.send).toHaveBeenCalledTimes(1);
    const saved = await Message.findByPk(msg.id);
    expect(saved.status).toBe("resolved");
  });

  it("lets only one of two simultaneous resends retry delivery", async () => {
    mailer.send.mockResolvedValue(undefined);
    const msg = await makeMessage({
      status: "resolved",
      reply: "r",
      deliveryStatus: "failed",
      deliveryError: "boom",
    });
    const headers = await authed();
    const resend = () => api().post(`/messages/${msg.id}/resend`).set(headers);
    const results = await Promise.all([resend(), resend()]);
    expect(results.map((r) => r.status).sort()).toEqual([200, 409]);
    expect(mailer.send).toHaveBeenCalledTimes(1);
  });
});

describe("health", () => {
  it("returns ok while the database is reachable", async () => {
    const res = await api().get("/health");
    expect(res.status).toBe(200);
    expect(res.body).toEqual({ ok: true });
  });

  it("returns 503 when the database is unreachable", async () => {
    const spy = vi.spyOn(sequelize, "authenticate").mockRejectedValueOnce(new Error("down"));
    const res = await api().get("/health");
    expect(res.status).toBe(503);
    expect(res.body).toEqual({ ok: false });
    spy.mockRestore();
  });
});
