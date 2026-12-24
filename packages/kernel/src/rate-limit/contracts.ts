import type { Token } from "../ioc/tokens.js";

export interface RateLimitOptions {
  /** Maximum number of requests allowed per window. */
  limit: number;
  /** Window duration in milliseconds. */
  windowMs: number;
}

export interface RateLimitResult {
  allowed: boolean;
  limit: number;
  remaining: number;
  resetAt: number;
}

export interface IRateLimiter {
  consume(key: string, options?: RateLimitOptions): Promise<RateLimitResult>;
  reset(key: string): Promise<void>;
}

export const RATE_LIMITER: Token<IRateLimiter> = Symbol.for(
  "veap:kernel:rate-limiter",
);
