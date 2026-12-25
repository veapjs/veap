export const name = "0001_create_rate_limits_table";

export async function up(_db: any, schema: any): Promise<void> {
  await schema.createTableIfNotExists("veap_rate_limits", (table: any) => {
    table.varchar("key", 255).primaryKey();
    table.integer("count").notNull().default(0);
    table.bigint("reset_at").notNull();
  });
}

export async function down(_db: any, schema: any): Promise<void> {
  await schema.dropTableIfExists("veap_rate_limits");
}
