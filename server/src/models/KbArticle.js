import { DataTypes } from "sequelize";
import sequelize from "../db.js";

// Admin-authored knowledge base used to ground AI reply drafts.
const KbArticle = sequelize.define("KbArticle", {
  title: { type: DataTypes.STRING, allowNull: false },
  body: { type: DataTypes.TEXT, allowNull: false },
});

export default KbArticle;
