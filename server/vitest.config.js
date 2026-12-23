import { defineConfig } from "vitest/config";

export default defineConfig({
  test: {
    include: ["test/**/*.test.js"],
    setupFiles: ["test/setup-env.js"],
    globalSetup: ["test/global-setup.js"],
    // All files share one Postgres database, so run them one at a time.
    fileParallelism: false,
  },
});
