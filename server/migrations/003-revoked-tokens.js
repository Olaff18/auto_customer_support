import { DataTypes } from "sequelize";

// Phase 6B: logout support. A revoked JWT id stays listed until the token would have expired anyway.
export async function up({ context: qi }) {
  await qi.createTable("RevokedTokens", {
    jti: { type: DataTypes.STRING, primaryKey: true },
    expiresAt: { type: DataTypes.DATE, allowNull: false },
  });
  await qi.addIndex("RevokedTokens", ["expiresAt"], { name: "revoked_tokens_expires_idx" });
}

export async function down({ context: qi }) {
  await qi.dropTable("RevokedTokens");
}
