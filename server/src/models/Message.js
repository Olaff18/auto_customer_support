import crypto from "node:crypto";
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
    assignedTo: { type: DataTypes.STRING, allowNull: true },
    // Unguessable capability for the customer-facing status endpoint; never sent to the admin UI.
    publicToken: {
      type: DataTypes.STRING,
      allowNull: false,
      defaultValue: () => crypto.randomBytes(32).toString("hex"),
    },
  },
  {
    indexes: [
      { name: "messages_status_idx", fields: ["status"] },
      { name: "messages_created_at_idx", fields: ["createdAt"] },
      { name: "messages_assigned_to_idx", fields: ["assignedTo"] },
    ],
  },
);

Message.prototype.toJSON = function toJSON() {
  const { publicToken, ...rest } = this.get({ plain: true }); // eslint-disable-line no-unused-vars
  return rest;
};

export default Message;
