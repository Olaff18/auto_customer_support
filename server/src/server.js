import { config } from "./config.js";
import sequelize from "./db.js";
import "./models/Message.js";
import app from "./app.js";

await sequelize.authenticate();
console.log("Connected to PostgreSQL");
// Schema is owned by migrations (npm run migrate); the server never creates or alters tables.

app.listen(config.port, () => console.log(`Server listening on port ${config.port}`));
