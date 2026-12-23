import { describe, it, expect } from "vitest";
import { toOrQuery } from "../src/kb.js";

describe("toOrQuery", () => {
  it("OR-joins unique lowercase words, dropping short and stop words", () => {
    expect(toOrQuery("Can I get a REFUND for the refund?")).toBe("can | get | refund");
  });
  it("strips tsquery syntax characters", () => {
    expect(toOrQuery("a & b | !(refund:*) '; --")).toBe("refund");
  });
  it("returns empty when nothing searchable remains", () => {
    expect(toOrQuery("!! ?? a b")).toBe("");
  });
});
