import { defineConfig } from "vitest/config";
import react from "@vitejs/plugin-react";

// Port 3000 must match ADMIN_ORIGIN in server/.env.
export default defineConfig({
  plugins: [react()],
  server: { port: 3000, strictPort: true },
  test: {
    environment: "jsdom",
    setupFiles: ["src/test-setup.js"],
    include: ["src/**/*.test.{js,jsx}"],
    restoreMocks: true,
  },
});
