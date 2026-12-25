import client, { setToken } from "../api/client";
import { createDemoAdapter } from "./demoApi";

export const isDemoHash = (hash) => hash === "#/demo";

// Swaps the HTTP layer for the in-browser fake API and signs in with a dummy token.
export function enableDemo() {
  client.defaults.adapter = createDemoAdapter();
  setToken("demo");
}
