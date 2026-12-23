// Runs before each test file: dummy config so src/config.js passes its fail-fast checks.
const url = process.env.TEST_DATABASE_URL;
if (!url) {
  throw new Error(
    "TEST_DATABASE_URL is required, e.g. postgres://postgres:pw@localhost:5432/support_test",
  );
}
if (!/test/i.test(new URL(url).pathname)) {
  throw new Error("TEST_DATABASE_URL must point at a database whose name contains 'test'");
}
process.env.DATABASE_URL = url;
process.env.DB_SSL = "false";
process.env.GROQ_API_KEY = "test";
process.env.JWT_SECRET = "x".repeat(40);
process.env.ADMIN_USERNAME = "admin";
process.env.ADMIN_PASSWORD = "correct-horse";
process.env.ADMIN_ORIGIN = "http://localhost:3000";
process.env.RESEND_API_KEY = "re_test";
process.env.MAIL_FROM = "Support <support@example.com>";
process.env.LOGIN_RATE_LIMIT = "1000"; // the lockout test makes many logins from one IP
