import { describe, it, expect, beforeEach, afterAll } from "vitest";
import { toOrQuery, keepStrongMatches, searchKb } from "../src/kb.js";
import { sequelize, KbArticle, resetDb } from "./helpers.js";

afterAll(() => sequelize.close());

describe("toOrQuery", () => {
  it("OR-joins unique lowercase words, dropping short and stop words", () => {
    expect(toOrQuery("Can I get a REFUND for the refund?")).toBe("refund");
  });
  it("strips tsquery syntax characters", () => {
    expect(toOrQuery("a & b | !(refund:*) '; --")).toBe("refund");
  });
  it("returns empty when nothing searchable remains", () => {
    expect(toOrQuery("!! ?? a b")).toBe("");
  });
});

describe("keepStrongMatches", () => {
  it("drops single-term matches when an article matches two or more terms", () => {
    const rows = [{ hits: "3" }, { hits: "2" }, { hits: "1" }];
    expect(keepStrongMatches(rows).map((r) => r.hits)).toEqual(["3", "2"]);
  });
  it("keeps everything when no article matches two terms", () => {
    const rows = [{ hits: "1" }, { hits: "1" }];
    expect(keepStrongMatches(rows)).toHaveLength(2);
    expect(keepStrongMatches([])).toEqual([]);
  });
});

describe("searchKb relevance", () => {
  beforeEach(async () => {
    await resetDb();
    await KbArticle.bulkCreate([
      {
        title: "Refund policy",
        body: "Refunds are issued within 14 days of purchase for any order.",
      },
      {
        title: "Orders and shipping",
        body: "Your order ships within 2 business days. Track your order online.",
      },
      { title: "Account security", body: "Reset your password from the login page." },
    ]);
  });

  it("does not pull in an article that only shares one generic word", async () => {
    const hits = await searchKb("Where is my refund for the order I placed?");
    expect(hits.map((h) => h.title)).toEqual(["Refund policy"]);
  });

  it("still returns several articles when the question covers both topics", async () => {
    const hits = await searchKb("My order never shipped, track my order, and also refund my order");
    expect(hits.map((h) => h.title).sort()).toEqual(["Orders and shipping", "Refund policy"]);
  });

  it("returns nothing when no article matches", async () => {
    expect(await searchKb("Can I get my money back please")).toEqual([]);
  });
});
