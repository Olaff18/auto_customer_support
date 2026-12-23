import { DataTypes } from "sequelize";
import sequelize from "../db.js";

// Append-only record of who did what. Schema is created by migrations/002-features.js.
const AuditEvent = sequelize.define("AuditEvent", {
  messageId: { type: DataTypes.INTEGER, allowNull: true },
  actor: { type: DataTypes.STRING, allowNull: false },
  action: { type: DataTypes.STRING, allowNull: false },
  detail: { type: DataTypes.JSONB, allowNull: true },
});

export default AuditEvent;
