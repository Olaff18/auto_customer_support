import { it, expect, afterAll } from "vitest";
import { api, sequelize } from "./helpers.js";

afterAll(() => sequelize.close());

// Own file so the limiter's in-memory counters start fresh.
it("public POST /messages is rate limited", async () => {
  const codes = [];
  for (let i = 0; i < 7; i++) codes.push((await api().post("/messages").send({})).status);
  expect(codes).toContain(429);
});
