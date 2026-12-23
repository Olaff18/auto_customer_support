import { describe, it, expect, beforeEach, afterAll, vi } from "vitest";

const { api, authed, resetDb, makeMessage, sequelize } = await import("./helpers.js");
const { csvCell } = await import("../src/routes/messages.js");
const { mailer } = await import("../src/mailer.js");
vi.spyOn(mailer, "send");

beforeEach(async () => {
  await resetDb();
  mailer.send.mockReset();
  mailer.send.mockResolvedValue(undefined);
});
afterAll(() => sequelize.close());

describe("canned replies", () => {
  it("requires auth", async () => {
    expect((await api().get("/canned")).status).toBe(401);
  });

  it("creates, lists, updates and deletes", async () => {
    const h = await authed();
    const created = await api()
      .post("/canned")
      .set(h)
      .send({ title: "Refund", body: "We refunded." });
    expect(created.status).toBe(201);
    const list = await api().get("/canned").set(h);
    expect(list.body.data.map((c) => c.title)).toEqual(["Refund"]);
    const upd = await api()
      .put(`/canned/${created.body.id}`)
      .set(h)
      .send({ title: "Refund", body: "Done." });
    expect(upd.body.body).toBe("Done.");
    expect((await api().delete(`/canned/${created.body.id}`).set(h)).status).toBe(204);
    expect((await api().delete(`/canned/${created.body.id}`).set(h)).status).toBe(404);
  });

  it("validates input", async () => {
    const h = await authed();
    expect((await api().post("/canned").set(h).send({ title: "", body: "x" })).status).toBe(400);
    expect((await api().put("/canned/abc").set(h).send({ title: "a", body: "b" })).status).toBe(
      400,
    );
  });
});

describe("assignment", () => {
  it("assigns, filters, unassigns and audits", async () => {
    const a = await makeMessage({ text: "a" });
    await makeMessage({ text: "b" });
    const h = await authed();
    const res = await api().patch(`/messages/${a.id}`).set(h).send({ assignedTo: "Dana" });
    expect(res.status).toBe(200);
    expect(res.body.assignedTo).toBe("Dana");
    const mine = await api().get("/messages?assignedTo=Dana").set(h);
    expect(mine.body.total).toBe(1);
    const open = await api().get("/messages?unassigned=true").set(h);
    expect(open.body.total).toBe(1);
    const cleared = await api().patch(`/messages/${a.id}`).set(h).send({ assignedTo: null });
    expect(cleared.body.assignedTo).toBeNull();
    const events = await api().get(`/messages/${a.id}/audit`).set(h);
    expect(events.body.data.map((e) => e.action)).toEqual(["update", "update"]);
  });

  it("rejects an empty patch and over-long names", async () => {
    const m = await makeMessage();
    const h = await authed();
    expect((await api().patch(`/messages/${m.id}`).set(h).send({})).status).toBe(400);
    const long = "x".repeat(101);
    expect((await api().patch(`/messages/${m.id}`).set(h).send({ assignedTo: long })).status).toBe(
      400,
    );
  });
});

describe("CSV export", () => {
  it("escapes formulas and quotes, honours filters, and requires auth", async () => {
    await makeMessage({ text: '=HYPERLINK("http://evil")', customerEmail: "a@b.co" });
    await makeMessage({
      text: 'He said "hi", ok',
      customerEmail: "c@d.co",
      status: "resolved",
      reply: "r",
    });
    expect((await api().get("/messages/export.csv")).status).toBe(401);
    const h = await authed();
    const res = await api().get("/messages/export.csv").set(h);
    expect(res.status).toBe(200);
    expect(res.headers["content-type"]).toMatch(/text\/csv/);
    expect(res.headers["content-disposition"]).toContain("attachment");
    expect(res.text).toContain(`"'=HYPERLINK(""http://evil"")"`);
    expect(res.text).toContain(`"He said ""hi"", ok"`);
    expect(res.text.split("\r\n")[0]).toMatch(/^id,createdAt,customerEmail/);
    const only = await api().get("/messages/export.csv?status=resolved").set(h);
    expect(only.text.trim().split("\r\n")).toHaveLength(2);
  });

  it("csvCell neutralises every formula prefix", () => {
    for (const bad of ["=1+1", "+1", "-1", "@SUM(A1)", "\tx", "\rx"]) {
      expect(csvCell(bad).startsWith(`"'`)).toBe(true);
    }
    expect(csvCell(null)).toBe("");
  });
});

describe("customer status link", () => {
  it("returns a token on submit and exposes only status data", async () => {
    const created = await api().post("/messages").send({ customerEmail: "z@z.co", text: "help" });
    expect(created.body.statusToken).toMatch(/^[a-f0-9]{64}$/);
    const open = await api().get(`/messages/status/${created.body.statusToken}`);
    expect(open.status).toBe(200);
    expect(open.body).toMatchObject({ status: "unresolved", reply: null, repliedAt: null });
    expect(Object.keys(open.body).sort()).toEqual(["createdAt", "repliedAt", "reply", "status"]);

    const h = await authed();
    await api().post(`/messages/${created.body.id}/reply`).set(h).send({ reply: "Fixed" });
    const done = await api().get(`/messages/status/${created.body.statusToken}`);
    expect(done.body).toMatchObject({ status: "resolved", reply: "Fixed" });
  });

  it("404s on unknown tokens, 400s on malformed ones, and never leaks the token to admins", async () => {
    expect((await api().get(`/messages/status/${"a".repeat(64)}`)).status).toBe(404);
    expect((await api().get("/messages/status/short")).status).toBe(400);
    const m = await makeMessage();
    const h = await authed();
    const one = await api().get(`/messages/${m.id}`).set(h);
    expect(one.body.publicToken).toBeUndefined();
    const list = await api().get("/messages").set(h);
    expect(JSON.stringify(list.body)).not.toContain("publicToken");
  });
});
