import { Sequelize } from "sequelize";
import { config } from "./config.js";

const sequelize = new Sequelize(config.databaseUrl, {
  dialect: "postgres",
  logging: false,
  dialectOptions: {
    ssl: {
      require: true,
      rejectUnauthorized: config.dbSslRejectUnauthorized,
      ...(config.dbSslCa ? { ca: config.dbSslCa } : {}),
    },
  },
});

export default sequelize;
