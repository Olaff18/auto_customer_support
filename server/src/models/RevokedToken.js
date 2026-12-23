import { DataTypes, Op } from "sequelize";
import sequelize from "../db.js";

// Schema is created by migrations/003-revoked-tokens.js.
const RevokedToken = sequelize.define(
  "RevokedToken",
  {
    jti: { type: DataTypes.STRING, primaryKey: true },
    expiresAt: { type: DataTypes.DATE, allowNull: false },
  },
  { timestamps: false },
);

// Rows only matter until the token would have expired by itself.
export const purgeExpiredTokens = () =>
  RevokedToken.destroy({ where: { expiresAt: { [Op.lt]: new Date() } } });

export default RevokedToken;
