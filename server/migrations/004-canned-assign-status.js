import { DataTypes } from "sequelize";

// Phase 6C: canned replies, message assignment, and an unguessable token for the customer status view.
export async function up({ context: qi }) {
  const t = await qi.sequelize.transaction();
  try {
    await qi.createTable(
      "CannedReplies",
      {
        id: { type: DataTypes.INTEGER, primaryKey: true, autoIncrement: true },
        title: { type: DataTypes.STRING, allowNull: false },
        body: { type: DataTypes.TEXT, allowNull: false },
        createdAt: { type: DataTypes.DATE, allowNull: false },
        updatedAt: { type: DataTypes.DATE, allowNull: false },
      },
      { transaction: t },
    );
    await qi.addColumn(
      "Messages",
      "assignedTo",
      { type: DataTypes.STRING, allowNull: true },
      { transaction: t },
    );
    await qi.addColumn(
      "Messages",
      "publicToken",
      { type: DataTypes.STRING, allowNull: true },
      { transaction: t },
    );
    // 64 hex chars from the database CSPRNG for rows that already exist.
    await qi.sequelize.query(
      `UPDATE "Messages" SET "publicToken" = replace(gen_random_uuid()::text || gen_random_uuid()::text, '-', '')`,
      { transaction: t },
    );
    await qi.changeColumn(
      "Messages",
      "publicToken",
      { type: DataTypes.STRING, allowNull: false },
      { transaction: t },
    );
    await qi.addIndex("Messages", ["publicToken"], {
      name: "messages_public_token_idx",
      unique: true,
      transaction: t,
    });
    await qi.addIndex("Messages", ["assignedTo"], {
      name: "messages_assigned_to_idx",
      transaction: t,
    });
    await t.commit();
  } catch (err) {
    await t.rollback();
    throw err;
  }
}

export async function down({ context: qi }) {
  await qi.removeColumn("Messages", "publicToken");
  await qi.removeColumn("Messages", "assignedTo");
  await qi.dropTable("CannedReplies");
}
