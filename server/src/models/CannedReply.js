import { DataTypes } from "sequelize";
import sequelize from "../db.js";

// Reusable reply snippets. Schema is created by migrations/004-canned-assign-status.js.
const CannedReply = sequelize.define("CannedReply", {
  title: { type: DataTypes.STRING, allowNull: false },
  body: { type: DataTypes.TEXT, allowNull: false },
});

export default CannedReply;
