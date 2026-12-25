# `@veap/rate-limit` API reference

`@veap/rate-limit` provides the `IRateLimiter` port (`RATE_LIMITER`), `RateLimitServiceProvider`, `.withRateLimit()` fluent `ApplicationBuilder` registration, `assertRateLimit()`, an in-memory fixed-window driver (`MemoryRateLimiter`), and a distributed Redis driver (`RedisRateLimiter`).

## Subpath exports

`@veap/rate-limit` exposes four entry points in `package.json`:

| Subpath | Description |
| :--- | :--- |
| `@veap/rate-limit` | `RATE_LIMITER`, `IRateLimiter`, `assertRateLimit`, `RateLimitServiceProvider`, `MemoryRateLimiter`, `RedisRateLimiter`, and `.withRateLimit()` augmentation. |
| `@veap/rate-limit/contracts` | `RATE_LIMITER`, `IRateLimiter`, `RateLimitOptions`, and `RateLimitResult`. |
| `@veap/rate-limit/providers/memory` | `MemoryRateLimiter` fixed-window in-memory adapter. |
| `@veap/rate-limit/providers/redis` | `RedisRateLimiter`, `IRedisRateLimitClient`, and `RedisRateLimiterOptions`. |

## Primary classes and functions

| Symbol | Signature / Members | Description |
| :--- | :--- | :--- |
| `RATE_LIMITER` | `Token<IRateLimiter>` | Container token resolving the active `IRateLimiter` driver. |
| `RateLimitServiceProvider` | `new RateLimitServiceProvider(container, options?)` | Binds `RATE_LIMITER` to `MemoryRateLimiter` by default, `RedisRateLimiter` when `options.redis` is set, or `options.driver` when supplied. |
| `assertRateLimit` | `assertRateLimit(limiter, key, options?): Promise<RateLimitResult>` | Consumes a token and throws `AppError.RateLimited` (`RATE_LIMITED`, HTTP `429`) when the window limit is exceeded. |
| `MemoryRateLimiter` | `new MemoryRateLimiter(defaultOptions?)`, `consume(key, options?)`, `reset(key)`, `clear()` | In-memory fixed-window rate limiter. |
| `RedisRateLimiter` | `new RedisRateLimiter(client, options?)`, `consume(key, options?)`, `reset(key)` | Distributed fixed-window rate limiter backed by `INCR` and `PEXPIRE`. |
