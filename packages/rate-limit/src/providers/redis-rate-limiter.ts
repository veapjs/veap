import type {
  IRateLimiter,
  RateLimitOptions,
  RateLimitResult,
} from "../contracts.js";

/**
 * Minimal Redis-compatible client interface for {@link RedisRateLimiter}
 * (compatible with `ioredis` and standard Redis clients).
 */
export interface IRedisRateLimitClient {
  incr(key: string): Promise<number>;
  pexpire(key: string, milliseconds: number): Promise<number>;
  pttl(key: string): Promise<number>;
  del(...keys: string[]): Promise<number>;
}

export interface RedisRateLimiterOptions {
  /** Key prefix applied to rate-limit counters (default: `"veap:rl:"`). */
  prefix?: string;
  /** Default rate-limit window configuration. */
  defaultOptions?: RateLimitOptions;
}

/**
 * Distributed fixed-window {@link IRateLimiter} backed by Redis.
 */
export class RedisRateLimiter implements IRateLimiter {
  private readonly prefix: string;
  private readonly defaultOptions: RateLimitOptions;

  constructor(
    private readonly client: IRedisRateLimitClient,
    options: RedisRateLimiterOptions = {},
  ) {
    this.prefix = options.prefix ?? "veap:rl:";
    this.defaultOptions = options.defaultOptions ?? {
      limit: 60,
      windowMs: 60_000,
    };
  }

  private prefixKey(key: string): string {
    return `${this.prefix}${key}`;
  }

  public async consume(
    key: string,
    options?: RateLimitOptions,
  ): Promise<RateLimitResult> {
    const limit = options?.limit ?? this.defaultOptions.limit;
    const windowMs = options?.windowMs ?? this.defaultOptions.windowMs;
    const fullKey = this.prefixKey(key);

    const count = await this.client.incr(fullKey);
    if (count === 1) {
      await this.client.pexpire(fullKey, windowMs);
    }

    const ttl = await this.client.pttl(fullKey);
    const resetAt = Date.now() + (ttl > 0 ? ttl : windowMs);

    return {
      allowed: count <= limit,
      limit,
      remaining: Math.max(0, limit - count),
      resetAt,
    };
  }

  public async reset(key: string): Promise<void> {
    await this.client.del(this.prefixKey(key));
  }
}
