import { type Container, ServiceProvider } from "@veap/kernel";
import {
  type IRateLimiter,
  RATE_LIMITER,
  type RateLimitOptions,
} from "./contracts.js";
import { MemoryRateLimiter } from "./providers/memory-rate-limiter.js";
import {
  type IRedisRateLimitClient,
  RedisRateLimiter,
} from "./providers/redis-rate-limiter.js";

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
}

export class RateLimitServiceProvider extends ServiceProvider {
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

    if (!this.container.has(RATE_LIMITER)) {
      this.container.register({
        token: RATE_LIMITER,
        useValue: new MemoryRateLimiter(defaultOptions),
        singleton: true,
      });
    }
  }
}
