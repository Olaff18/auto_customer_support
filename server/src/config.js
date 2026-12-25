import dotenv from "dotenv";

dotenv.config();

const required = [
  "DATABASE_URL",
  "GROQ_API_KEY",
  "JWT_SECRET",
  "ADMIN_PASSWORD",
  "ADMIN_ORIGIN",
  "RESEND_API_KEY",
  "MAIL_FROM",
];
const missing = required.filter((k) => !process.env[k]);
if (missing.length) {
  throw new Error(`Missing required environment variables: ${missing.join(", ")}`);
}
if (process.env.JWT_SECRET.length < 32) {
  throw new Error("JWT_SECRET must be at least 32 characters");
}

export const config = {
  port: Number(process.env.PORT) || 4000,
  databaseUrl: process.env.DATABASE_URL,
  // Strict TLS verification by default. Set DB_SSL_REJECT_UNAUTHORIZED=false only if
  // your provider uses a self-signed cert and you cannot supply DB_SSL_CA.
  // Set DB_SSL=false only for a local development database without TLS.
  dbSsl: process.env.DB_SSL !== "false",
  dbSslRejectUnauthorized: process.env.DB_SSL_REJECT_UNAUTHORIZED !== "false",
  dbSslCa: process.env.DB_SSL_CA || undefined,
  groqApiKey: process.env.GROQ_API_KEY,
  // Groq retires models from time to time; override without a code change if this one disappears.
  groqModel: process.env.GROQ_MODEL || "openai/gpt-oss-120b",
  jwtSecret: process.env.JWT_SECRET,
  adminUsername: process.env.ADMIN_USERNAME || "admin",
  adminPassword: process.env.ADMIN_PASSWORD,
  adminOrigin: process.env.ADMIN_ORIGIN,
  resendApiKey: process.env.RESEND_API_KEY,
  mailFrom: process.env.MAIL_FROM,
};
