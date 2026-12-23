import { defineConfig } from "vitest/config";

export default defineConfig({
  test: {
    include: ["test/**/*.test.js"],
    setupFiles: ["test/setup-env.js"],
    globalSetup: ["test/global-setup.js"],
    // All files share one Postgres database, so run them one at a time.
    fileParallelism: false,
    coverage: {
      provider: "v8",
      include: ["src/**/*.js"],
      exclude: ["src/server.js", "src/migrate.js"], // process entry points, covered by docker/live checks
      reporter: ["text-summary", "text"],
    },
  },
});
