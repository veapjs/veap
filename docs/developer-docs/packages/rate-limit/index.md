# Request rate limiting (`@veap/rate-limit`)

`@veap/rate-limit` protects Server Actions and HTTP route handlers against abusive traffic through the `IRateLimiter` port (`RATE_LIMITER`). It includes a zero-dependency `MemoryRateLimiter`, a distributed `RedisRateLimiter`, and the `assertRateLimit()` guard helper.

## Registering `RateLimitServiceProvider`

Configure `@veap/rate-limit` in your `lib/veap.ts` composition root using `.withRateLimit()`:

```ts
// lib/veap.ts
import { Application } from "@veap/kernel";
import "@veap/rate-limit";

export const app = Application.configure()
  .withRateLimit({ limit: 60, windowMs: 60_000 })
  .create();
```

For multi-instance or serverless deployments, pass a Redis-compatible client (`IRedisRateLimitClient`) so counters synchronize across replicas:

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
- [`@veap/rate-limit` API reference](../../reference/packages/rate-limit.md) - Inspect subpath exports, contracts, and provider options.
