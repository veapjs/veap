import { ApplicationBuilder } from "@veap/kernel";
import {
  type RateLimitServiceOptions,
  RateLimitServiceProvider,
} from "./provider.js";

export interface RateLimitConfig {
  /** Default maximum requests allowed per window. */
  limit?: number;
  /** Default window duration in milliseconds. */
  windowMs?: number;
  /** Key prefix for distributed rate-limit adapters (default: `"veap:rl:"`). */
  prefix?: string;
}

declare module "@veap/kernel" {
  interface ApplicationBuilder {
    /**
     * Registers the rate-limiting service provider (`RATE_LIMITER`).
     */
    withRateLimit(options?: RateLimitServiceOptions): this;
  }

  interface VeapConfig {
    /**
     * Request rate-limiting configuration.
     */
    rateLimit?: RateLimitConfig;
  }
}

ApplicationBuilder.prototype.withRateLimit = function (
  this: ApplicationBuilder,
  options?: RateLimitServiceOptions,
): ApplicationBuilder {
  return this.use((c) => new RateLimitServiceProvider(c, options));
};
