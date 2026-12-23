import dotenv from "dotenv";

dotenv.config();

const required = ["DATABASE_URL", "GROQ_API_KEY", "JWT_SECRET", "ADMIN_PASSWORD", "ADMIN_ORIGIN"];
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
  dbSslRejectUnauthorized: process.env.DB_SSL_REJECT_UNAUTHORIZED !== "false",
  dbSslCa: process.env.DB_SSL_CA || undefined,
  groqApiKey: process.env.GROQ_API_KEY,
  jwtSecret: process.env.JWT_SECRET,
  adminUsername: process.env.ADMIN_USERNAME || "admin",
  adminPassword: process.env.ADMIN_PASSWORD,
  adminOrigin: process.env.ADMIN_ORIGIN,
};
