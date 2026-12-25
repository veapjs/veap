# `@veap/rate-limit` API reference

`@veap/rate-limit` provides the `IRateLimiter` port (`RATE_LIMITER`), `RateLimitServiceProvider`, `.withRateLimit()` fluent `ApplicationBuilder` registration, `assertRateLimit()`, an in-memory fixed-window driver (`MemoryRateLimiter`), a SQL database driver (`DatabaseRateLimiter`), and a distributed Redis driver (`RedisRateLimiter`).

## Subpath exports

`@veap/rate-limit` exposes six entry points in `package.json`:

| Subpath | Description |
| :--- | :--- |
| `@veap/rate-limit` | `RATE_LIMITER`, `IRateLimiter`, `assertRateLimit`, `RateLimitServiceProvider`, `MemoryRateLimiter`, `DatabaseRateLimiter`, `RedisRateLimiter`, and `.withRateLimit()` augmentation. |
| `@veap/rate-limit/contracts` | `RATE_LIMITER`, `IRateLimiter`, `RateLimitOptions`, and `RateLimitResult`. |
| `@veap/rate-limit/providers/memory` | `MemoryRateLimiter` fixed-window in-memory adapter. |
| `@veap/rate-limit/providers/database` | `DatabaseRateLimiter`, `IDatabaseRateLimitClient`, and `DatabaseRateLimiterOptions` for SQLite, PostgreSQL, and MySQL. |
| `@veap/rate-limit/providers/redis` | `RedisRateLimiter`, `IRedisRateLimitClient`, and `RedisRateLimiterOptions`. |
| `@veap/rate-limit/migrations` | `rateLimitMigrations` and `runRateLimitMigrations()` for explicit `@veap/database` schema management. |

## Primary classes and functions

| Symbol | Signature / Members | Description |
| :--- | :--- | :--- |
| `RATE_LIMITER` | `Token<IRateLimiter>` | Container token resolving the active `IRateLimiter` driver. |
| `RateLimitServiceProvider` | `new RateLimitServiceProvider(container, options?)` | Binds `RATE_LIMITER` to `MemoryRateLimiter` by default, `DatabaseRateLimiter` when `options.database` is set, `RedisRateLimiter` when `options.redis` is set, or `options.driver` when supplied. |
| `assertRateLimit` | `assertRateLimit(limiter, key, options?): Promise<RateLimitResult>` | Consumes a token and throws `AppError.RateLimited` (`RATE_LIMITED`, HTTP `429`) when the window limit is exceeded. |
| `MemoryRateLimiter` | `new MemoryRateLimiter(defaultOptions?)`, `consume(key, options?)`, `reset(key)`, `clear()` | In-memory fixed-window rate limiter. |
| `DatabaseRateLimiter` | `new DatabaseRateLimiter(clientOrResolver, options?)`, `ensureSchema()`, `pruneExpired()`, `clearAsync()` | Shared SQL fixed-window rate limiter using portable Compare-And-Swap updates across SQLite, PostgreSQL, and MySQL. |
| `RedisRateLimiter` | `new RedisRateLimiter(client, options?)`, `consume(key, options?)`, `reset(key)` | Distributed fixed-window rate limiter backed by `INCR` and `PEXPIRE`. |
