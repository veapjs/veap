import * as m0001 from "./0001_create_rate_limits_table.js";

export const rateLimitMigrations = [m0001];

export async function runRateLimitMigrations(): Promise<void> {
  const { runMigrations } = await import("@veap/database");
  await runMigrations("rate-limit", rateLimitMigrations);
}

export default rateLimitMigrations;
