import * as m0001 from "./0001_create_queue_tables.js";

export const queueMigrations = [m0001];

export async function runQueueMigrations(): Promise<void> {
  const { runMigrations } = await import("@veap/database");
  await runMigrations("queue", queueMigrations);
}

export default queueMigrations;
