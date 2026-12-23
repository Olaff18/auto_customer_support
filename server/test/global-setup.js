import { execFileSync } from "node:child_process";

// Applies migrations to the test database once, before any test file runs.
export default function setup() {
  const url = process.env.TEST_DATABASE_URL;
  if (!url) return; // setup-env.js reports the missing variable with a clear message
  execFileSync(process.execPath, ["src/migrate.js", "up"], {
    stdio: "inherit",
    env: {
      ...process.env,
      DATABASE_URL: url,
      DB_SSL: "false",
      GROQ_API_KEY: "test",
      JWT_SECRET: "x".repeat(40),
      ADMIN_PASSWORD: "x",
      ADMIN_ORIGIN: "http://localhost:3000",
      RESEND_API_KEY: "re_test",
      MAIL_FROM: "Support <support@example.com>",
    },
  });
}
