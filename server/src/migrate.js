import { Umzug, SequelizeStorage } from "umzug";
import { pathToFileURL } from "node:url";
import path from "node:path";
import sequelize from "./db.js";

const dir = path.resolve(import.meta.dirname, "../migrations");

export const umzug = new Umzug({
  migrations: {
    glob: ["*.js", { cwd: dir }],
    resolve: ({ name, path: p, context }) => ({
      name,
      up: async () => (await import(pathToFileURL(p).href)).up({ context }),
      down: async () => (await import(pathToFileURL(p).href)).down({ context }),
    }),
  },
  context: sequelize.getQueryInterface(),
  storage: new SequelizeStorage({ sequelize }),
  logger: console,
});

const cmd = process.argv[2] || "up";
if (!["up", "down"].includes(cmd)) {
  console.error("Usage: node src/migrate.js [up|down]");
  process.exit(2);
}
try {
  await sequelize.authenticate();
  if (cmd === "up") await umzug.up();
  else await umzug.down();
} finally {
  await sequelize.close();
}
