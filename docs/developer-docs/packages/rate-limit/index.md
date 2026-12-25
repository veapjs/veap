# Request rate limiting (`@veap/rate-limit`)

`@veap/rate-limit` protects Server Actions and HTTP route handlers against abusive traffic through the `IRateLimiter` port (`RATE_LIMITER`). Out of the box, `RateLimitServiceProvider` includes three drivers plus the `assertRateLimit()` guard helper:

- **`MemoryRateLimiter`** (default) - zero-dependency in-process fixed-window counter for development and single-instance runtimes.
- **`DatabaseRateLimiter`** - shared SQL fixed-window counter reusing your `@veap/database` connection (SQLite, PostgreSQL, or MySQL) via portable Compare-And-Swap updates with zero Redis dependency.
- **`RedisRateLimiter`** - distributed high-throughput counter backed by Redis `INCR` and `PEXPIRE`.

## Registering `RateLimitServiceProvider`

Configure `@veap/rate-limit` in your `lib/veap.ts` composition root using `.withRateLimit()`:

```ts
// lib/veap.ts (in-memory default)
import { Application } from "@veap/kernel";
import "@veap/rate-limit";

export const app = Application.configure()
  .withRateLimit({ limit: 60, windowMs: 60_000 })
  .create();
```

### Shared SQL rate limiting without Redis (`DatabaseRateLimiter`)

When your application already uses `@veap/database`, pass `{ database: true }` (or custom `tableName` and `prefix` options) to `.withRateLimit()`. `RateLimitServiceProvider` automatically resolves the `DATABASE` connection from the container and creates `veap_rate_limits` on boot:

```ts
// lib/veap.ts
import { DatabaseServiceProvider } from "@veap/database";
import { Application } from "@veap/kernel";
import "@veap/rate-limit";

export const app = Application.configure()
  .use(DatabaseServiceProvider)
  .withRateLimit({
    limit: 60,
    windowMs: 60_000,
    database: true,
  })
  .create();
```

<!-- prettier-ignore -->
> [!NOTE]
> `@veap/database` is an optional peer dependency of `@veap/rate-limit`. Applications using `MemoryRateLimiter` or `RedisRateLimiter` do not install Knex or SQLite drivers.

### Distributed Redis rate limiting (`RedisRateLimiter`)

For high-volume multi-instance or serverless deployments backed by Redis, pass a Redis-compatible client (`IRedisRateLimitClient`):

```ts
export const app = Application.configure()
  .withRateLimit({
    limit: 60,
    windowMs: 60_000,
    redis: {
      client: redisClient,
      prefix: "app:rl:",
    },
  })
  .create();
```

## Guarding Server Actions and endpoints

Resolve `RATE_LIMITER` and call `assertRateLimit()`, which throws `AppError.RateLimited` (`RATE_LIMITED`, HTTP `429`) when a caller exceeds the configured window:

```ts
import { app, handleActionError, ok, type Result } from "@veap/kernel";
import { assertRateLimit, RATE_LIMITER } from "@veap/rate-limit";

export async function requestPasswordReset(
  email: string,
): Promise<Result<{ sent: true }>> {
  try {
    const limiter = await app(RATE_LIMITER);
    await assertRateLimit(limiter, `reset:${email.toLowerCase()}`, {
      limit: 5,
      windowMs: 15 * 60_000,
    });

    await sendResetEmail(email);
    return ok({ sent: true });
  } catch (error) {
    return handleActionError(error, "Auth:PasswordReset");
  }
}
```

## Next steps

- [Input validation and rate limiting](../../guides/validation-and-rate-limiting.md) - Combine payload validation (`@veap/kernel/validation`) with `@veap/rate-limit`.
- [`@veap/rate-limit` API reference](../../reference/packages/rate-limit.md) - Inspect subpath exports, contracts, migrations, and provider options.
