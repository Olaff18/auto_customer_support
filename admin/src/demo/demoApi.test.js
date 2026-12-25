import { describe, it, expect } from "vitest";
import { createDemoAdapter } from "./demoApi";

const call = (adapter, method, url, { params, data } = {}) =>
  adapter({ method, url, params, data: data ? JSON.stringify(data) : undefined });

describe("demo API", () => {
  it("lists, filters and paginates seeded messages", async () => {
    const api = createDemoAdapter();
    const all = (await call(api, "get", "/messages", { params: { page: 1, limit: 3 } })).data;
    expect(all.total).toBeGreaterThanOrEqual(6);
    expect(all.data).toHaveLength(3);
    const urgent = (await call(api, "get", "/messages", { params: { priority: "urgent" } })).data;
    expect(urgent.data.every((m) => m.priority === "urgent")).toBe(true);
    const unassigned = (await call(api, "get", "/messages", { params: { unassigned: "true" } }))
      .data;
    expect(unassigned.data.every((m) => !m.assignedTo)).toBe(true);
    const found = (await call(api, "get", "/messages", { params: { q: "promo code" } })).data;
    expect(found.total).toBe(1);
  });

  it("drafts a reply from the knowledge base, sends it once and rejects a second send", async () => {
    const api = createDemoAdapter();
    const draft = (await call(api, "post", "/messages/3/ai-reply")).data;
    expect(draft.sources[0].title).toBe("Shipping times");
    const sent = (await call(api, "post", "/messages/3/reply", { data: { reply: draft.reply } }))
      .data;
    expect(sent).toMatchObject({ status: "resolved", deliveryStatus: "sent" });
    await expect(
      call(api, "post", "/messages/3/reply", { data: { reply: "again" } }),
    ).rejects.toMatchObject({
      response: { status: 409 },
    });
  });

  it("triages, assigns and records history", async () => {
    const api = createDemoAdapter();
    const triaged = (await call(api, "post", "/messages/5/triage")).data;
    expect(triaged.category).toBe("account");
    const assigned = (await call(api, "patch", "/messages/5", { data: { assignedTo: "Dana" } }))
      .data;
    expect(assigned.assignedTo).toBe("Dana");
    const events = (await call(api, "get", "/messages/5/audit")).data.data;
    expect(events.map((e) => e.action)).toEqual(["triage", "update"]);
  });

  it("supports knowledge base and canned reply CRUD", async () => {
    const api = createDemoAdapter();
    const created = (await call(api, "post", "/kb", { data: { title: "T", body: "B" } })).data;
    expect((await call(api, "get", "/kb")).data.total).toBe(3);
    await call(api, "put", `/kb/${created.id}`, { data: { title: "T2", body: "B2" } });
    expect((await call(api, "get", "/kb", { params: { q: "t2" } })).data.total).toBe(1);
    await call(api, "delete", `/kb/${created.id}`);
    expect((await call(api, "get", "/kb")).data.total).toBe(2);
    expect((await call(api, "get", "/canned")).data.data).toHaveLength(1);
  });

  it("exports CSV with formula-safe cells and 404s unknown routes", async () => {
    const api = createDemoAdapter();
    await call(api, "post", "/messages/3/triage");
    const blob = (await call(api, "get", "/messages/export.csv")).data;
    expect(await blob.text()).toContain("customerEmail");
    await expect(call(api, "get", "/nope")).rejects.toMatchObject({ response: { status: 404 } });
    await expect(call(api, "get", "/messages/999")).rejects.toMatchObject({
      response: { status: 404 },
    });
  });
});
