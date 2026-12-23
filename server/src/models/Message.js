import { DataTypes } from "sequelize";
import sequelize from "../db.js";

// Schema changes go through migrations/ (npm run migrate); sync() only creates missing tables.
const Message = sequelize.define(
  "Message",
  {
    customerEmail: {
      type: DataTypes.STRING,
      allowNull: false,
      validate: { isEmail: true },
    },
    text: {
      type: DataTypes.TEXT,
      allowNull: false,
    },
    reply: {
      type: DataTypes.TEXT,
      allowNull: true,
    },
    status: {
      type: DataTypes.ENUM("unresolved", "resolved"),
      allowNull: false,
      defaultValue: "unresolved",
    },
    repliedAt: { type: DataTypes.DATE, allowNull: true },
    deliveryStatus: { type: DataTypes.ENUM("pending", "sent", "failed"), allowNull: true },
    deliveryError: { type: DataTypes.TEXT, allowNull: true },
    repliedBy: { type: DataTypes.STRING, allowNull: true },
    category: {
      type: DataTypes.ENUM("billing", "shipping", "product", "account", "technical", "other"),
      allowNull: true,
    },
    priority: { type: DataTypes.ENUM("low", "normal", "high", "urgent"), allowNull: true },
    triagedAt: { type: DataTypes.DATE, allowNull: true },
  },
  {
    indexes: [
      { name: "messages_status_idx", fields: ["status"] },
      { name: "messages_created_at_idx", fields: ["createdAt"] },
    ],
  },
);

export default Message;
