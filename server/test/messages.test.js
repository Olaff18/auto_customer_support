import { describe, it, expect, beforeEach, afterAll, vi } from "vitest";

vi.mock("../src/groq.js", () => ({ generateReply: vi.fn() }));

const { api, authed, resetDb, makeMessage, Message, sequelize } = await import("./helpers.js");
const { generateReply } = await import("../src/groq.js");
const { mailer } = await import("../src/mailer.js");
// deliverReply calls mailer.send on the shared object, so spying here intercepts it.
vi.spyOn(mailer, "send");

beforeEach(async () => {
  await resetDb();
  vi.clearAllMocks();
  mailer.send.mockReset();
});
afterAll(() => sequelize.close());

describe("POST /messages (public)", () => {
  it("stores a valid message", async () => {
    const res = await api().post("/messages").send({ customerEmail: "a@b.co", text: "hello" });
    expect(res.status).toBe(201);
    expect(res.body).toMatchObject({ status: "unresolved" });
    expect(await Message.count()).toBe(1);
  });

  it.each([
    [{ customerEmail: "not-an-email", text: "hi" }],
    [{ customerEmail: "a@b.co", text: "" }],
    [{ customerEmail: "a@b.co", text: "x".repeat(5001) }],
    [{ text: "no email" }],
  ])("rejects invalid input %#", async (body) => {
    expect((await api().post("/messages").send(body)).status).toBe(400);
    expect(await Message.count()).toBe(0);
  });
});

describe("GET /messages", () => {
  it("paginates newest first and filters by status", async () => {
    await makeMessage({ text: "one" });
    await makeMessage({ text: "two", status: "resolved", reply: "r" });
    await makeMessage({ text: "three" });
    const h = await authed();

    const all = await api().get("/messages?limit=2").set(h);
    expect(all.status).toBe(200);
    expect(all.body).toMatchObject({ page: 1, limit: 2, total: 3 });
    expect(all.body.data.map((m) => m.text)).toEqual(["three", "two"]);

    const page2 = await api().get("/messages?limit=2&page=2").set(h);
    expect(page2.body.data.map((m) => m.text)).toEqual(["one"]);

    const open = await api().get("/messages?status=unresolved").set(h);
    expect(open.body.total).toBe(2);
    expect((await api().get("/messages?status=bogus").set(h)).status).toBe(400);
  });
});

describe("GET /messages/:id", () => {
  it("returns the message, 404 for unknown, 400 for non-integer", async () => {
    const m = await makeMessage();
    const h = await authed();
    const ok = await api().get(`/messages/${m.id}`).set(h);
    expect(ok.status).toBe(200);
    expect(ok.body.customerEmail).toBe("c@example.com");
    expect((await api().get("/messages/9999").set(h)).status).toBe(404);
    expect((await api().get("/messages/abc").set(h)).status).toBe(400);
  });
});

describe("POST /messages/:id/reply", () => {
  it("validates, 404s, and 409s when already resolved", async () => {
    const h = await authed();
    const m = await makeMessage();
    expect((await api().post(`/messages/${m.id}/reply`).set(h).send({ reply: "" })).status).toBe(
      400,
    );
    expect((await api().post("/messages/9999/reply").set(h).send({ reply: "hi" })).status).toBe(
      404,
    );
    const done = await makeMessage({ status: "resolved", reply: "earlier" });
    expect(
      (await api().post(`/messages/${done.id}/reply`).set(h).send({ reply: "hi" })).status,
    ).toBe(409);
    expect(mailer.send).not.toHaveBeenCalled();
  });

  it("emails the customer and records delivery", async () => {
    mailer.send.mockResolvedValue();
    const m = await makeMessage();
    const res = await api()
      .post(`/messages/${m.id}/reply`)
      .set(await authed())
      .send({ reply: "  thanks  " });
    expect(res.status).toBe(200);
    expect(mailer.send).toHaveBeenCalledWith({ to: "c@example.com", text: "thanks" });
    expect(res.body).toMatchObject({ status: "resolved", deliveryStatus: "sent", reply: "thanks" });
    const row = await Message.findByPk(m.id);
    expect(row.repliedAt).toBeInstanceOf(Date);
  });

  it("keeps the reply when delivery fails, then /resend retries it", async () => {
    mailer.send.mockRejectedValueOnce(new Error("provider down"));
    const m = await makeMessage();
    const h = await authed();
    const res = await api().post(`/messages/${m.id}/reply`).set(h).send({ reply: "thanks" });
    expect(res.status).toBe(200);
    expect(res.body).toMatchObject({
      status: "resolved",
      deliveryStatus: "failed",
      deliveryError: "provider down",
    });

    mailer.send.mockResolvedValueOnce();
    const retry = await api().post(`/messages/${m.id}/resend`).set(h);
    expect(retry.status).toBe(200);
    expect(retry.body).toMatchObject({ deliveryStatus: "sent", deliveryError: null });
  });
});

describe("POST /messages/:id/resend", () => {
  it("only works for failed deliveries and known ids", async () => {
    const h = await authed();
    const sent = await makeMessage({ status: "resolved", reply: "x", deliveryStatus: "sent" });
    expect((await api().post(`/messages/${sent.id}/resend`).set(h)).status).toBe(409);
    expect((await api().post("/messages/9999/resend").set(h)).status).toBe(404);
  });
});

describe("POST /messages/:id/ai-reply", () => {
  it("returns a draft without changing the message", async () => {
    generateReply.mockResolvedValue("Draft answer");
    const m = await makeMessage({ text: "Where is my order?" });
    const res = await api()
      .post(`/messages/${m.id}/ai-reply`)
      .set(await authed());
    expect(res.status).toBe(200);
    expect(res.body).toEqual({ reply: "Draft answer", sources: [] });
    expect(generateReply).toHaveBeenCalledWith("Where is my order?", []);
    expect((await Message.findByPk(m.id)).reply).toBeNull();
  });

  it("404s for unknown ids and maps AI failures to 502", async () => {
    const h = await authed();
    expect((await api().post("/messages/9999/ai-reply").set(h)).status).toBe(404);
    generateReply.mockRejectedValue(new Error("AI generation failed"));
    const m = await makeMessage();
    const res = await api().post(`/messages/${m.id}/ai-reply`).set(h);
    expect(res.status).toBe(502);
    expect(res.body.error).toBe("AI service unavailable");
  });
});
