import { DataTypes } from "sequelize";

// Tightens the Messages table: status enum, reply/delivery tracking, NOT NULL email, indexes.
export async function up({ context: qi }) {
  const sequelize = qi.sequelize;
  const tables = (await qi.showAllTables()).map((x) => (typeof x === "string" ? x : x.tableName));
  if (!tables.includes("Messages")) {
    // Fresh database: create the table directly in its final shape.
    await createFresh(qi);
    return;
  }
  const cols = await qi.describeTable("Messages");
  if (cols.deliveryStatus) return; // already in final shape (e.g. created by an older sync())
  const t = await sequelize.transaction();
  try {
    await sequelize.query(
      `UPDATE "Messages" SET "status" = 'unresolved' WHERE "status" IS NULL OR "status" NOT IN ('unresolved','resolved')`,
      { transaction: t },
    );
    await sequelize.query(
      `UPDATE "Messages" SET "customerEmail" = 'unknown@invalid.example' WHERE "customerEmail" IS NULL`,
      { transaction: t },
    );

    await sequelize.query(`CREATE TYPE "enum_Messages_status" AS ENUM ('unresolved','resolved')`, {
      transaction: t,
    });
    await sequelize.query(`ALTER TABLE "Messages" ALTER COLUMN "status" DROP DEFAULT`, {
      transaction: t,
    });
    await sequelize.query(
      `ALTER TABLE "Messages" ALTER COLUMN "status" TYPE "enum_Messages_status" USING "status"::"enum_Messages_status"`,
      { transaction: t },
    );
    await sequelize.query(`ALTER TABLE "Messages" ALTER COLUMN "status" SET DEFAULT 'unresolved'`, {
      transaction: t,
    });
    await sequelize.query(`ALTER TABLE "Messages" ALTER COLUMN "status" SET NOT NULL`, {
      transaction: t,
    });

    await qi.changeColumn(
      "Messages",
      "customerEmail",
      { type: DataTypes.STRING, allowNull: false },
      { transaction: t },
    );

    await qi.addColumn(
      "Messages",
      "repliedAt",
      { type: DataTypes.DATE, allowNull: true },
      { transaction: t },
    );
    await qi.addColumn(
      "Messages",
      "deliveryStatus",
      { type: DataTypes.ENUM("pending", "sent", "failed"), allowNull: true },
      { transaction: t },
    );
    await qi.addColumn(
      "Messages",
      "deliveryError",
      { type: DataTypes.TEXT, allowNull: true },
      { transaction: t },
    );

    await qi.addIndex("Messages", ["status"], { name: "messages_status_idx", transaction: t });
    await qi.addIndex("Messages", ["createdAt"], {
      name: "messages_created_at_idx",
      transaction: t,
    });
    await t.commit();
  } catch (err) {
    await t.rollback();
    throw err;
  }
}

export async function down({ context: qi }) {
  await qi.removeIndex("Messages", "messages_created_at_idx");
  await qi.removeIndex("Messages", "messages_status_idx");
  await qi.removeColumn("Messages", "deliveryError");
  await qi.removeColumn("Messages", "deliveryStatus");
  await qi.sequelize.query(`DROP TYPE IF EXISTS "enum_Messages_deliveryStatus"`);
  await qi.removeColumn("Messages", "repliedAt");
  await qi.changeColumn("Messages", "customerEmail", { type: DataTypes.STRING, allowNull: true });
  await qi.sequelize.query(`ALTER TABLE "Messages" ALTER COLUMN "status" DROP DEFAULT`);
  await qi.sequelize.query(
    `ALTER TABLE "Messages" ALTER COLUMN "status" TYPE VARCHAR(255) USING "status"::text`,
  );
  await qi.sequelize.query(`ALTER TABLE "Messages" ALTER COLUMN "status" SET DEFAULT 'unresolved'`);
  await qi.sequelize.query(`DROP TYPE IF EXISTS "enum_Messages_status"`);
}

async function createFresh(qi) {
  const t = await qi.sequelize.transaction();
  try {
    await qi.createTable(
      "Messages",
      {
        id: { type: DataTypes.INTEGER, primaryKey: true, autoIncrement: true, allowNull: false },
        customerEmail: { type: DataTypes.STRING, allowNull: false },
        text: { type: DataTypes.TEXT, allowNull: false },
        reply: { type: DataTypes.TEXT, allowNull: true },
        status: {
          type: DataTypes.ENUM("unresolved", "resolved"),
          allowNull: false,
          defaultValue: "unresolved",
        },
        repliedAt: { type: DataTypes.DATE, allowNull: true },
        deliveryStatus: { type: DataTypes.ENUM("pending", "sent", "failed"), allowNull: true },
        deliveryError: { type: DataTypes.TEXT, allowNull: true },
        createdAt: { type: DataTypes.DATE, allowNull: false },
        updatedAt: { type: DataTypes.DATE, allowNull: false },
      },
      { transaction: t },
    );
    await qi.addIndex("Messages", ["status"], { name: "messages_status_idx", transaction: t });
    await qi.addIndex("Messages", ["createdAt"], {
      name: "messages_created_at_idx",
      transaction: t,
    });
    await t.commit();
  } catch (err) {
    await t.rollback();
    throw err;
  }
}
