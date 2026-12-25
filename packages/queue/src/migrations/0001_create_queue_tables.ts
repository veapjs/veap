export const name = "0001_create_queue_tables";

export async function up(_db: any, schema: any): Promise<void> {
  await schema.createTableIfNotExists("veap_queue_jobs", (table: any) => {
    table.varchar("id", 36).primaryKey();
    table.varchar("name", 255).notNull();
    table.text("payload").notNull();
    table.integer("attempts").notNull().default(0);
    table.integer("max_retries").notNull().default(0);
    table.integer("backoff_ms").notNull().default(0);
    table.bigint("available_at").notNull();
    table.bigint("reserved_at");
    table.bigint("created_at").notNull();
  });

  await schema.createTableIfNotExists(
    "veap_queue_dead_letters",
    (table: any) => {
      table.varchar("id", 36).primaryKey();
      table.varchar("job_id", 36).notNull();
      table.varchar("name", 255).notNull();
      table.text("payload").notNull();
      table.integer("attempts").notNull().default(0);
      table.integer("max_retries").notNull().default(0);
      table.integer("backoff_ms").notNull().default(0);
      table.bigint("available_at").notNull();
      table.text("error").notNull();
      table.bigint("failed_at").notNull();
    },
  );
}

export async function down(_db: any, schema: any): Promise<void> {
  await schema.dropTableIfExists("veap_queue_dead_letters");
  await schema.dropTableIfExists("veap_queue_jobs");
}
