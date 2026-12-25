import {
  AppError,
  type Container,
  ServiceProvider,
  type Token,
} from "@veap/kernel";
import {
  type IRateLimiter,
  RATE_LIMITER,
  type RateLimitOptions,
} from "./contracts.js";
import {
  DatabaseRateLimiter,
  type DatabaseRateLimiterOptions,
  type IDatabaseRateLimitClient,
} from "./providers/database-rate-limiter.js";
import { MemoryRateLimiter } from "./providers/memory-rate-limiter.js";
import {
  type IRedisRateLimitClient,
  RedisRateLimiter,
} from "./providers/redis-rate-limiter.js";

/** Shared container token used by `@veap/database` for the primary Knex instance. */
const DATABASE_TOKEN: Token<IDatabaseRateLimitClient> = Symbol.for(
  "veap:kernel:database",
);

export interface RateLimitServiceOptions {
  /** Default maximum requests allowed per window (default: `60`). */
  limit?: number;
  /** Default window duration in milliseconds (default: `60000`). */
  windowMs?: number;
  /** Custom {@link IRateLimiter} adapter instance. */
  driver?: IRateLimiter;
  /** Redis client and optional prefix for {@link RedisRateLimiter}. */
  redis?: {
    client: IRedisRateLimitClient;
    prefix?: string;
  };
  /**
   * SQL database driver configuration for {@link DatabaseRateLimiter}.
   * Pass `true` (or options without `client`) to automatically use the
   * primary `DATABASE` connection registered by `@veap/database`.
   */
  database?:
    | boolean
    | (Omit<DatabaseRateLimiterOptions, "defaultOptions"> & {
        client?: IDatabaseRateLimitClient;
      });
}

export class RateLimitServiceProvider extends ServiceProvider {
  private dbLimiter: DatabaseRateLimiter | null = null;
  private autoCreateDbTable = true;

  constructor(
    container: Container,
    private readonly options: RateLimitServiceOptions = {},
  ) {
    super(container);
  }

  override register(): void {
    if (this.options.driver) {
      this.container.register({
        token: RATE_LIMITER,
        useValue: this.options.driver,
        singleton: true,
      });
      return;
    }

    const defaultOptions: RateLimitOptions = {
      limit: this.options.limit ?? 60,
      windowMs: this.options.windowMs ?? 60_000,
    };

    if (this.options.redis) {
      const { client, prefix } = this.options.redis;
      this.container.register({
        token: RATE_LIMITER,
        useValue: new RedisRateLimiter(client, {
          prefix,
          defaultOptions,
        }),
        singleton: true,
      });
      return;
    }

    if (this.options.database) {
      const dbOpts =
        typeof this.options.database === "object" ? this.options.database : {};
      this.autoCreateDbTable = dbOpts.autoCreateTable ?? true;

      const clientSource =
        dbOpts.client ??
        (async () => {
          if (this.container.has(DATABASE_TOKEN)) {
            return await this.container.resolve(DATABASE_TOKEN);
          }
          if (this.container.has("Knex")) {
            return await this.container.resolve<IDatabaseRateLimitClient>(
              "Knex",
            );
          }
          throw AppError.Internal(
            "[RateLimit] DatabaseRateLimiter requires @veap/database (DatabaseServiceProvider) or an explicit `database.client`.",
          );
        });

      const limiter = new DatabaseRateLimiter(clientSource, {
        ...dbOpts,
        defaultOptions,
      });
      this.dbLimiter = limiter;

      this.container.register({
        token: RATE_LIMITER,
        useValue: limiter,
        singleton: true,
      });
      return;
    }

    if (!this.container.has(RATE_LIMITER)) {
      this.container.register({
        token: RATE_LIMITER,
        useValue: new MemoryRateLimiter(defaultOptions),
        singleton: true,
      });
    }
  }

  override async boot(): Promise<void> {
    if (
      this.dbLimiter &&
      this.autoCreateDbTable &&
      process.env.VEAP_CLI !== "1"
    ) {
      const hasExplicitClient =
        typeof this.options.database === "object" &&
        Boolean(this.options.database.client);
      if (
        hasExplicitClient ||
        this.container.has(DATABASE_TOKEN) ||
        this.container.has("Knex")
      ) {
        await this.dbLimiter.ensureSchema();
      }
    }
  }
}
