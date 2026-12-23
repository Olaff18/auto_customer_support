import { config } from "./config.js";
import sequelize from "./db.js";
import "./models/Message.js";
import app from "./app.js";

await sequelize.authenticate();
console.log("Connected to PostgreSQL");
// Creates missing tables only; never alters existing ones. Use migrations for schema changes.
await sequelize.sync();

app.listen(config.port, () => console.log(`Server listening on port ${config.port}`));
