import { describe, it, expect, beforeEach, afterAll, vi } from "vitest";

vi.mock("../src/groq.js", () => ({ generateReply: vi.fn(), triageMessage: vi.fn() }));

const { api, authed, resetDb, makeMessage, Message, AuditEvent, KbArticle, sequelize } =
  await import("./helpers.js");
const { generateReply, triageMessage } = await import("../src/groq.js");
const { mailer } = await import("../src/mailer.js");
vi.spyOn(mailer, "send");

beforeEach(async () => {
  await resetDb();
  vi.clearAllMocks();
  mailer.send.mockReset().mockResolvedValue();
});
afterAll(() => sequelize.close());

describe("search and filters", () => {
  it("matches email, text and reply case-insensitively and treats wildcards literally", async () => {
    await makeMessage({ customerEmail: "alice@example.com", text: "Refund please" });
    await makeMessage({ customerEmail: "bob@example.com", text: "100% sure it broke" });
    await makeMessage({ customerEmail: "carol@example.com", text: "hi", reply: "Sent a REFUND" });
    const h = await authed();
    const ids = async (q) =>
      (await api().get("/messages").query({ q }).set(h)).body.data.map((m) => m.customerEmail);

    expect(await ids("refund")).toEqual(["carol@example.com", "alice@example.com"]);
    expect(await ids("bob@")).toEqual(["bob@example.com"]);
    expect(await ids("100%")).toEqual(["bob@example.com"]);
    expect(await ids("%")).toEqual(["bob@example.com"]); // only the literal % matches
    expect(await ids("_")).toEqual([]); // "_" is not a wildcard
    expect((await api().get("/messages?q=").set(h)).status).toBe(400);
    expect(
      (
        await api()
          .get(`/messages?q=${"x".repeat(101)}`)
          .set(h)
      ).status,
    ).toBe(400);
  });

  it("filters by category and priority and combines with status", async () => {
    await makeMessage({ category: "billing", priority: "urgent" });
    await makeMessage({ category: "billing", priority: "low", status: "resolved", reply: "r" });
    await makeMessage({ category: "shipping", priority: "urgent" });
    const h = await authed();
    const total = async (qs) => (await api().get(`/messages?${qs}`).set(h)).body.total;
    expect(await total("category=billing")).toBe(2);
    expect(await total("priority=urgent")).toBe(2);
    expect(await total("category=billing&priority=urgent&status=unresolved")).toBe(1);
    expect((await api().get("/messages?priority=nope").set(h)).status).toBe(400);
  });
});

describe("audit log", () => {
  it("records who replied, resent and requested AI drafts", async () => {
    generateReply.mockResolvedValue("draft");
    const m = await makeMessage();
    const h = await authed();
    await api().post(`/messages/${m.id}/ai-reply`).set(h);
    mailer.send.mockRejectedValueOnce(new Error("down"));
    const reply = await api().post(`/messages/${m.id}/reply`).set(h).send({ reply: "ok" });
    expect(reply.body.repliedBy).toBe("admin");
    await api().post(`/messages/${m.id}/resend`).set(h);

    const res = await api().get(`/messages/${m.id}/audit`).set(h);
    expect(res.status).toBe(200);
    expect(res.body.data.map((e) => [e.actor, e.action])).toEqual([
      ["admin", "ai_reply"],
      ["admin", "reply"],
      ["admin", "resend"],
    ]);

    const all = await api().get(`/audit?messageId=${m.id}`).set(h);
    expect(all.body.total).toBe(3);
    expect(all.body.data[0].action).toBe("resend"); // newest first
  });

  it("requires auth and validates the id", async () => {
    expect((await api().get("/audit")).status).toBe(401);
    expect((await api().get("/messages/1/audit")).status).toBe(401);
    expect(
      (
        await api()
          .get("/audit?messageId=abc")
          .set(await authed())
      ).status,
    ).toBe(400);
  });
});

describe("triage", () => {
  it("stores the AI suggestion and audits it", async () => {
    triageMessage.mockResolvedValue({ category: "billing", priority: "high" });
    const m = await makeMessage({ text: "I was charged twice" });
    const res = await api()
      .post(`/messages/${m.id}/triage`)
      .set(await authed());
    expect(res.status).toBe(200);
    expect(res.body).toMatchObject({ category: "billing", priority: "high" });
    expect(res.body.triagedAt).toBeTruthy();
    expect(triageMessage).toHaveBeenCalledWith("I was charged twice");
    expect(await AuditEvent.count({ where: { action: "triage" } })).toBe(1);
  });

  it("404s on unknown ids and maps AI failure to 502 without touching the message", async () => {
    const h = await authed();
    expect((await api().post("/messages/9999/triage").set(h)).status).toBe(404);
    triageMessage.mockRejectedValue(new Error("AI generation failed"));
    const m = await makeMessage();
    expect((await api().post(`/messages/${m.id}/triage`).set(h)).status).toBe(502);
    expect((await Message.findByPk(m.id)).category).toBeNull();
  });

  it("PATCH lets a human override, and validates", async () => {
    const m = await makeMessage({ category: "other", priority: "low" });
    const h = await authed();
    const ok = await api().patch(`/messages/${m.id}`).set(h).send({ priority: "urgent" });
    expect(ok.status).toBe(200);
    expect(ok.body).toMatchObject({ category: "other", priority: "urgent" });
    expect((await api().patch(`/messages/${m.id}`).set(h).send({})).status).toBe(400);
    expect((await api().patch(`/messages/${m.id}`).set(h).send({ priority: "x" })).status).toBe(
      400,
    );
    expect((await api().patch("/messages/9999").set(h).send({ priority: "low" })).status).toBe(404);
    expect((await api().patch(`/messages/${m.id}`).send({ priority: "low" })).status).toBe(401);
  });
});

describe("knowledge base", () => {
  it("supports CRUD, validation and auth", async () => {
    const h = await authed();
    expect((await api().get("/kb")).status).toBe(401);
    expect((await api().post("/kb").set(h).send({ title: "", body: "x" })).status).toBe(400);

    const created = await api()
      .post("/kb")
      .set(h)
      .send({ title: "Refunds", body: "Within 30 days." });
    expect(created.status).toBe(201);
    const id = created.body.id;
    const upd = await api()
      .put(`/kb/${id}`)
      .set(h)
      .send({ title: "Refunds", body: "Within 14 days." });
    expect(upd.body.body).toBe("Within 14 days.");
    expect((await api().get(`/kb/${id}`).set(h)).body.title).toBe("Refunds");
    expect((await api().delete(`/kb/${id}`).set(h)).status).toBe(204);
    expect((await api().get(`/kb/${id}`).set(h)).status).toBe(404);
    expect((await api().delete(`/kb/${id}`).set(h)).status).toBe(404);
    expect(await AuditEvent.count({ where: { action: "kb_delete" } })).toBe(1);
  });

  it("searches articles by words and is safe against tsquery syntax", async () => {
    await KbArticle.create({ title: "Refund policy", body: "Refunds are issued within 14 days." });
    await KbArticle.create({ title: "Shipping times", body: "Orders ship in 2 business days." });
    const h = await authed();
    const titles = async (q) =>
      (await api().get("/kb").query({ q }).set(h)).body.data.map((a) => a.title);
    expect(await titles("refund")).toEqual(["Refund policy"]);
    expect(await titles("ship")).toEqual(["Shipping times"]);
    expect(await titles("a")).toEqual([]);
    for (const evil of ['\'; DROP TABLE "KbArticles"; --', "refund & !(", "refund:*"]) {
      expect((await api().get("/kb").query({ q: evil }).set(h)).status).toBe(200);
    }
    expect(await KbArticle.count()).toBe(2);
  });

  it("grounds AI drafts: relevant articles are passed to the model and returned as sources", async () => {
    const a = await KbArticle.create({ title: "Refund policy", body: "Refunds within 14 days." });
    await KbArticle.create({ title: "Shipping times", body: "Orders ship in 2 business days." });
    generateReply.mockResolvedValue("Per our policy...");
    const m = await makeMessage({ text: "Can I get a refund?" });
    const res = await api()
      .post(`/messages/${m.id}/ai-reply`)
      .set(await authed());
    expect(res.status).toBe(200);
    expect(res.body.sources).toEqual([{ id: a.id, title: "Refund policy" }]);
    const [text, articles] = generateReply.mock.calls[0];
    expect(text).toBe("Can I get a refund?");
    expect(articles.map((x) => x.title)).toEqual(["Refund policy"]);
    const ev = await AuditEvent.findOne({ where: { action: "ai_reply" } });
    expect(ev.detail).toEqual({ sources: [a.id] });
  });
});
