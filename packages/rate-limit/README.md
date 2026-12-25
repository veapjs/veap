# @veap/rate-limit

Request rate limiting port (`IRateLimiter`), in-memory fixed-window driver (`MemoryRateLimiter`), distributed Redis adapter (`RedisRateLimiter`), and `assertRateLimit()` guard helper for the Veap framework.

## Installation

```bash
bun add @veap/rate-limit
```

## Usage

Register `RateLimitServiceProvider` via `.withRateLimit()` in your application composition root:

```ts
import { Application } from "@veap/kernel";
import "@veap/rate-limit";

export const app = Application.configure()
  .withRateLimit({ limit: 60, windowMs: 60_000 })
  .create();
```

Protect Server Actions or HTTP handlers with `assertRateLimit()`:

```ts
import { app, handleActionError, ok } from "@veap/kernel";
import { assertRateLimit, RATE_LIMITER } from "@veap/rate-limit";

export async function requestPasswordReset(email: string) {
  try {
    const limiter = await app(RATE_LIMITER);
    await assertRateLimit(limiter, `reset:${email.toLowerCase()}`, {
      limit: 5,
      windowMs: 15 * 60_000,
    });
    return ok({ sent: true });
  } catch (error) {
    return handleActionError(error, "Auth:PasswordReset");
  }
}
```

## License

MIT
