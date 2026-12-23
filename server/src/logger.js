import pino from "pino";

// Structured JSON logs. Secrets and customer PII are redacted; tests stay silent.
export const logger = pino({
  level: process.env.LOG_LEVEL || (process.env.NODE_ENV === "test" ? "silent" : "info"),
  redact: {
    paths: [
      "req.headers.authorization",
      "req.headers.cookie",
      "req.body",
      "*.customerEmail",
      "*.text",
      "*.reply",
      "*.password",
    ],
    censor: "[redacted]",
  },
});
