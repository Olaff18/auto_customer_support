import { config } from "./config.js";
import sequelize from "./db.js";
import "./models/Message.js";
import { purgeExpiredTokens } from "./models/RevokedToken.js";
import app from "./app.js";
import { logger } from "./logger.js";

await sequelize.authenticate();
logger.info("Connected to PostgreSQL");
await purgeExpiredTokens();
// Schema is owned by migrations (npm run migrate); the server never creates or alters tables.

const server = app.listen(config.port, () =>
  logger.info(`Server listening on port ${config.port}`),
);

// Graceful shutdown: stop accepting connections, finish in-flight requests, close the pool.
let closing = false;
async function shutdown(signal) {
  if (closing) return;
  closing = true;
  logger.info(`${signal} received, shutting down`);
  const force = setTimeout(() => process.exit(1), 10_000);
  force.unref();
  server.close(async () => {
    await sequelize.close();
    process.exit(0);
  });
}
process.on("SIGTERM", () => shutdown("SIGTERM"));
process.on("SIGINT", () => shutdown("SIGINT"));
