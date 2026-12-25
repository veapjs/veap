import { DatabaseServiceProvider } from "@veap/database";
import { AppError, Application } from "@veap/kernel";
import knex, { type Knex } from "knex";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import {
  assertRateLimit,
  DatabaseRateLimiter,
  type IRateLimiter,
  RATE_LIMITER,
} from "../src/index.js";

describe("DatabaseRateLimiter (SQLite / Knex)", () => {
  let db: Knex;

  beforeEach(() => {
    db = knex({
      client: "better-sqlite3",
      connection: { filename: ":memory:" },
      useNullAsDefault: true,
    });
  });

  afterEach(async () => {
    await db.destroy();
  });

  it("auto-creates schema, enforces fixed-window limits, and resets cleanly", async () => {
    const limiter = new DatabaseRateLimiter(db, {
      prefix: "test:rl:",
      defaultOptions: { limit: 2, windowMs: 10_000 },
    });

    const first = await assertRateLimit(limiter, "ip:10.0.0.1");
    expect(first.allowed).toBe(true);
    expect(first.remaining).toBe(1);

    const second = await assertRateLimit(limiter, "ip:10.0.0.1");
    expect(second.allowed).toBe(true);
    expect(second.remaining).toBe(0);

    const err = await assertRateLimit(limiter, "ip:10.0.0.1").catch((e) => e);
    expect(err).toBeInstanceOf(AppError);
    expect((err as AppError).code).toBe("RATE_LIMITED");

    await limiter.reset("ip:10.0.0.1");
    const afterReset = await assertRateLimit(limiter, "ip:10.0.0.1");
    expect(afterReset.allowed).toBe(true);
    expect(afterReset.remaining).toBe(1);
  });

  it("resets expired windows automatically and prunes expired rows", async () => {
    const limiter = new DatabaseRateLimiter(db, {
      defaultOptions: { limit: 1, windowMs: 30 },
    });

    const first = await limiter.consume("user:42");
    expect(first.allowed).toBe(true);

    const blocked = await limiter.consume("user:42");
    expect(blocked.allowed).toBe(false);

    await new Promise((resolve) => setTimeout(resolve, 45));

    // Seed another expired entry to verify pruneExpired()
    await db("veap_rate_limits").insert({
      key: "veap:rl:stale-key",
      count: 5,
      reset_at: Date.now() - 1_000,
    });

    const pruned = await limiter.pruneExpired();
    expect(pruned).toBe(2);

    const refreshed = await limiter.consume("user:42", {
      limit: 1,
      windowMs: 10_000,
    });
    expect(refreshed.allowed).toBe(true);
  });

  it("enforces exact counts under concurrent multi-instance contention", async () => {
    const instanceA = new DatabaseRateLimiter(db, {
      defaultOptions: { limit: 3, windowMs: 10_000 },
    });
    const instanceB = new DatabaseRateLimiter(db, {
      defaultOptions: { limit: 3, windowMs: 10_000 },
    });

    await instanceA.ensureSchema();

    const results = await Promise.all([
      instanceA.consume("api:shared"),
      instanceB.consume("api:shared"),
      instanceA.consume("api:shared"),
      instanceB.consume("api:shared"),
      instanceA.consume("api:shared"),
    ]);

    const allowedCount = results.filter((r) => r.allowed).length;
    const deniedCount = results.filter((r) => !r.allowed).length;

    expect(allowedCount).toBe(3);
    expect(deniedCount).toBe(2);
  });

  it("wires automatically with @veap/database via DatabaseServiceProvider and .withRateLimit({ database: true })", async () => {
    const app = Application.configure()
      .isolated()
      .use(
        (c) =>
          new DatabaseServiceProvider(c, {
            config: {
              client: "better-sqlite3",
              connection: { filename: ":memory:" },
              useNullAsDefault: true,
            },
          }),
      )
      .withRateLimit({ limit: 2, windowMs: 10_000, database: true })
      .create();

    await app.bootstrap();

    const limiter = await app.container.resolve<IRateLimiter>(RATE_LIMITER);
    expect(limiter).toBeInstanceOf(DatabaseRateLimiter);

    const r1 = await limiter.consume("login:ada@veap.pl");
    const r2 = await limiter.consume("login:ada@veap.pl");
    const r3 = await limiter.consume("login:ada@veap.pl");

    expect(r1.allowed).toBe(true);
    expect(r2.allowed).toBe(true);
    expect(r3.allowed).toBe(false);

    await app.shutdown();
  });
});
