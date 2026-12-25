import { AppError } from "@veap/kernel";
import type {
  IRateLimiter,
  RateLimitOptions,
  RateLimitResult,
} from "./contracts.js";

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
