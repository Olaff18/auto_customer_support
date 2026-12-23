import { DataTypes } from "sequelize";

// Phase 5: triage fields + repliedBy on Messages, AuditEvents table, KbArticles table with full-text index.
export async function up({ context: qi }) {
  const t = await qi.sequelize.transaction();
  try {
    const opts = { transaction: t };
    await qi.addColumn("Messages", "repliedBy", { type: DataTypes.STRING, allowNull: true }, opts);
    await qi.addColumn(
      "Messages",
      "category",
      { type: DataTypes.ENUM("billing", "shipping", "product", "account", "technical", "other") },
      opts,
    );
    await qi.addColumn(
      "Messages",
      "priority",
      { type: DataTypes.ENUM("low", "normal", "high", "urgent") },
      opts,
    );
    await qi.addColumn("Messages", "triagedAt", { type: DataTypes.DATE, allowNull: true }, opts);

    await qi.createTable(
      "AuditEvents",
      {
        id: { type: DataTypes.INTEGER, primaryKey: true, autoIncrement: true },
        messageId: { type: DataTypes.INTEGER, allowNull: true },
        actor: { type: DataTypes.STRING, allowNull: false },
        action: { type: DataTypes.STRING, allowNull: false },
        detail: { type: DataTypes.JSONB, allowNull: true },
        createdAt: { type: DataTypes.DATE, allowNull: false },
        updatedAt: { type: DataTypes.DATE, allowNull: false },
      },
      opts,
    );
    await qi.addIndex("AuditEvents", ["messageId"], { name: "audit_message_idx", transaction: t });

    await qi.createTable(
      "KbArticles",
      {
        id: { type: DataTypes.INTEGER, primaryKey: true, autoIncrement: true },
        title: { type: DataTypes.STRING, allowNull: false },
        body: { type: DataTypes.TEXT, allowNull: false },
        createdAt: { type: DataTypes.DATE, allowNull: false },
        updatedAt: { type: DataTypes.DATE, allowNull: false },
      },
      opts,
    );
    await qi.sequelize.query(
      `CREATE INDEX kb_fts_idx ON "KbArticles" USING GIN (to_tsvector('english', "title" || ' ' || "body"))`,
      opts,
    );
    await t.commit();
  } catch (err) {
    await t.rollback();
    throw err;
  }
}

export async function down({ context: qi }) {
  await qi.dropTable("KbArticles");
  await qi.dropTable("AuditEvents");
  await qi.removeColumn("Messages", "triagedAt");
  await qi.removeColumn("Messages", "priority");
  await qi.removeColumn("Messages", "category");
  await qi.removeColumn("Messages", "repliedBy");
  await qi.sequelize.query(`DROP TYPE IF EXISTS "enum_Messages_priority"`);
  await qi.sequelize.query(`DROP TYPE IF EXISTS "enum_Messages_category"`);
}
