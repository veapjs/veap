import { AppError } from "../errors/app-error.js";
import type {
  IRateLimiter,
  RateLimitOptions,
  RateLimitResult,
} from "./contracts.js";

interface Bucket {
  count: number;
  resetAt: number;
}

/**
 * Fixed-window in-memory {@link IRateLimiter}.
 */
export class MemoryRateLimiter implements IRateLimiter {
  private buckets = new Map<string, Bucket>();

  constructor(
    private readonly defaultOptions: RateLimitOptions = {
      limit: 60,
      windowMs: 60_000,
    },
  ) {}

  public async consume(
    key: string,
    options?: RateLimitOptions,
  ): Promise<RateLimitResult> {
    const limit = options?.limit ?? this.defaultOptions.limit;
    const windowMs = options?.windowMs ?? this.defaultOptions.windowMs;
    const now = Date.now();

    const existing = this.buckets.get(key);
    if (!existing || existing.resetAt <= now) {
      const resetAt = now + windowMs;
      this.buckets.set(key, { count: 1, resetAt });
      return {
        allowed: limit >= 1,
        limit,
        remaining: Math.max(0, limit - 1),
        resetAt,
      };
    }

    if (existing.count >= limit) {
      return {
        allowed: false,
        limit,
        remaining: 0,
        resetAt: existing.resetAt,
      };
    }

    existing.count += 1;
    return {
      allowed: true,
      limit,
      remaining: Math.max(0, limit - existing.count),
      resetAt: existing.resetAt,
    };
  }

  public async reset(key: string): Promise<void> {
    this.buckets.delete(key);
  }

  public clear(): void {
    this.buckets.clear();
  }
}

/**
 * Consumes a token from `limiter` for `key` and throws `AppError.RateLimited`
 * when the limit is exceeded.
 */
export async function assertRateLimit(
  limiter: IRateLimiter,
  key: string,
  options?: RateLimitOptions,
): Promise<RateLimitResult> {
  const result = await limiter.consume(key, options);
  if (!result.allowed) {
    throw AppError.RateLimited("Too many requests. Please try again later.", {
      limit: result.limit,
      remaining: result.remaining,
      resetAt: result.resetAt,
    });
  }
  return result;
}
