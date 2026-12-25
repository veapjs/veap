import type {
  IRateLimiter,
  RateLimitOptions,
  RateLimitResult,
} from "../contracts.js";

/**
 * Minimal Knex-compatible query builder interface required by {@link DatabaseRateLimiter}.
 */
export interface IDatabaseRateLimitQueryBuilder {
  insert(
    data: Record<string, unknown> | Array<Record<string, unknown>>,
  ): Promise<unknown>;
  select(...columns: string[]): IDatabaseRateLimitQueryBuilder;
  where(
    column: string | Record<string, unknown>,
    operatorOrValue?: unknown,
    value?: unknown,
  ): IDatabaseRateLimitQueryBuilder;
  andWhere(
    column: string | Record<string, unknown>,
    operatorOrValue?: unknown,
    value?: unknown,
  ): IDatabaseRateLimitQueryBuilder;
  first<TRow = Record<string, unknown>>(): Promise<TRow | undefined>;
  update(data: Record<string, unknown>): Promise<number>;
  del(): Promise<number>;
}

/**
 * Minimal Knex-compatible client interface for {@link DatabaseRateLimiter}.
 * Works directly with the `DATABASE` (`Knex`) connection from `@veap/database`
 * across SQLite, PostgreSQL, and MySQL.
 */
export interface IDatabaseRateLimitClient {
  (tableName: string): IDatabaseRateLimitQueryBuilder;
  schema: {
    hasTable(tableName: string): Promise<boolean>;
    createTable(
      tableName: string,
      callback: (table: any) => void,
    ): Promise<unknown>;
  };
}

export type DatabaseRateLimitClientSource =
  | IDatabaseRateLimitClient
  | (() => Promise<IDatabaseRateLimitClient> | IDatabaseRateLimitClient);

export interface DatabaseRateLimiterOptions {
  /** SQL table storing rate-limit counters (default: `"veap_rate_limits"`). */
  tableName?: string;
  /** Key prefix applied to rate-limit counters (default: `"veap:rl:"`). */
  prefix?: string;
  /** Default rate-limit window configuration. */
  defaultOptions?: RateLimitOptions;
  /**
   * Automatically create the rate-limits table if it does not exist yet (default: `true`).
   * Set to `false` if you manage schema strictly through explicit migrations.
   */
  autoCreateTable?: boolean;
}

interface RawRateLimitRow {
  key: string;
  count: number | string;
  reset_at: number | string;
}

function isDatabaseRateLimitClient(
  source: DatabaseRateLimitClientSource,
): source is IDatabaseRateLimitClient {
  return (
    typeof source === "function" &&
    "schema" in source &&
    Boolean((source as IDatabaseRateLimitClient).schema)
  );
}

/**
 * SQL database-backed fixed-window {@link IRateLimiter} supporting SQLite,
 * PostgreSQL, and MySQL via any Knex-compatible connection (including `@veap/database`).
 *
 * Uses portable optimistic Compare-And-Swap (`WHERE key = ? AND count = ? AND reset_at = ?`)
 * updates so concurrent requests across multiple processes remain accurate without
 * dialect-specific upsert syntax, and avoids write amplification once a bucket is saturated.
 */
export class DatabaseRateLimiter implements IRateLimiter {
  private readonly tableName: string;
  private readonly prefix: string;
  private readonly defaultOptions: RateLimitOptions;
  private readonly autoCreateTable: boolean;
  private schemaPromise: Promise<void> | null = null;

  constructor(
    private readonly clientSource: DatabaseRateLimitClientSource,
    options: DatabaseRateLimiterOptions = {},
  ) {
    this.tableName = options.tableName ?? "veap_rate_limits";
    this.prefix = options.prefix ?? "veap:rl:";
    this.defaultOptions = options.defaultOptions ?? {
      limit: 60,
      windowMs: 60_000,
    };
    this.autoCreateTable = options.autoCreateTable ?? true;
  }

  private prefixKey(key: string): string {
    return `${this.prefix}${key}`;
  }

  private async resolveClient(): Promise<IDatabaseRateLimitClient> {
    if (isDatabaseRateLimitClient(this.clientSource)) {
      return this.clientSource;
    }
    return await this.clientSource();
  }

  private async getReadyClient(): Promise<IDatabaseRateLimitClient> {
    if (this.autoCreateTable) {
      await this.ensureSchema();
    }
    return await this.resolveClient();
  }

  /**
   * Idempotently creates the rate-limits table if it does not exist.
   */
  public async ensureSchema(): Promise<void> {
    if (!this.schemaPromise) {
      this.schemaPromise = (async () => {
        const db = await this.resolveClient();
        const exists = await db.schema.hasTable(this.tableName);
        if (!exists) {
          await db.schema.createTable(this.tableName, (table: any) => {
            table.string("key", 255).primary();
            table.integer("count").notNullable().defaultTo(0);
            table.bigInteger("reset_at").notNullable().index();
          });
        }
      })().catch((err) => {
        this.schemaPromise = null;
        throw err;
      });
    }

    await this.schemaPromise;
  }

  public async consume(
    key: string,
    options?: RateLimitOptions,
  ): Promise<RateLimitResult> {
    const db = await this.getReadyClient();
    const limit = options?.limit ?? this.defaultOptions.limit;
    const windowMs = options?.windowMs ?? this.defaultOptions.windowMs;
    const fullKey = this.prefixKey(key);

    const maxAttempts = 12;

    for (let attempt = 0; attempt < maxAttempts; attempt++) {
      const now = Date.now();
      const existing = await db(this.tableName)
        .select("key", "count", "reset_at")
        .where("key", fullKey)
        .first<RawRateLimitRow>();

      if (!existing) {
        const resetAt = now + windowMs;
        try {
          await db(this.tableName).insert({
            key: fullKey,
            count: 1,
            reset_at: resetAt,
          });
          return {
            allowed: limit >= 1,
            limit,
            remaining: Math.max(0, limit - 1),
            resetAt,
          };
        } catch {
          // Concurrent insert won the race; retry against the newly inserted row.
          continue;
        }
      }

      const currentCount = Number(existing.count);
      const currentResetAt = Number(existing.reset_at);

      if (currentResetAt <= now) {
        const resetAt = now + windowMs;
        const updated = await db(this.tableName)
          .where("key", fullKey)
          .andWhere("reset_at", currentResetAt)
          .update({
            count: 1,
            reset_at: resetAt,
          });

        if (updated === 1) {
          return {
            allowed: limit >= 1,
            limit,
            remaining: Math.max(0, limit - 1),
            resetAt,
          };
        }
        continue;
      }

      if (currentCount >= limit) {
        return {
          allowed: false,
          limit,
          remaining: 0,
          resetAt: currentResetAt,
        };
      }

      const nextCount = currentCount + 1;
      const updated = await db(this.tableName)
        .where("key", fullKey)
        .andWhere("count", currentCount)
        .andWhere("reset_at", currentResetAt)
        .update({
          count: nextCount,
        });

      if (updated === 1) {
        return {
          allowed: nextCount <= limit,
          limit,
          remaining: Math.max(0, limit - nextCount),
          resetAt: currentResetAt,
        };
      }
    }

    // Fallback under extreme contention on a single key: deny safely rather than bypassing the limit.
    return {
      allowed: false,
      limit,
      remaining: 0,
      resetAt: Date.now() + windowMs,
    };
  }

  public async reset(key: string): Promise<void> {
    const db = await this.getReadyClient();
    await db(this.tableName).where("key", this.prefixKey(key)).del();
  }

  /**
   * Deletes expired rate-limit rows (`reset_at <= now`) and returns the number of removed rows.
   */
  public async pruneExpired(now = Date.now()): Promise<number> {
    const db = await this.getReadyClient();
    return await db(this.tableName).where("reset_at", "<=", now).del();
  }

  /**
   * Clears all rate-limit counters stored under this limiter's table.
   */
  public async clearAsync(): Promise<void> {
    const db = await this.getReadyClient();
    await db(this.tableName).del();
  }
}
